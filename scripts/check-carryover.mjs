#!/usr/bin/env node
// Carry-over check: does each built page say exactly what its source says?
//
// Run after `npm run build`:  node scripts/check-carryover.mjs
//
// For every built page in dist/, takes the text inside its [data-carryover]
// element (the rendered Markdown body, nothing else) and compares its word
// sequence with the word sequence of the `source` declared in the page's
// Markdown frontmatter. Site chrome, notices and buttons sit outside that
// element, so they are excluded by structure, not by an exception list.
// The one exception: UI text that has to sit between source passages (the
// request forms' part headings) carries data-carryover-skip. It is left out
// of the comparison and every skipped string is printed in the report, so
// nothing is excluded silently. A `verbatim: true` page may not use it.
//
// Normalization, applied to both sides:
//   - invisible bidi and zero-width controls become a space
//     (U+200B-U+200F, U+202A-U+202E, U+2060, U+2066-U+2069, U+FEFF).
//     In these PDFs the marks sit between text runs where the PDF shows a
//     space, so stripping them would glue words together. A mark inside a
//     word or just before punctuation splits it instead; those few cases
//     are rejoined with a sourceFix.
//   - list markers become whitespace: the PDF bullet glyphs U+25CF and U+2022,
//     and a lone hyphen that is a whole token at the start of a source line
//     (a PDF list dash). Pages render real lists, so the marker is not text.
//     A hyphen inside a word or mid-line prose is kept, and so is the
//     checkbox glyph U+2345, which is meaningful in the consent forms.
//   - curly single quotes to ', curly double quotes to "
//   - any run of whitespace (including no-break space and form feed) is one space
// Comparison is case-sensitive. Punctuation stays attached to its word.
// Markdown sources (reference/pages/*/content.md) lose image syntax and link
// URLs (link text stays) before comparing.
//
// `sourceFixes` in frontmatter are applied to the normalized source before
// comparing and are printed on every run. A set of fixes may only move or
// rejoin text: if it changes the multiset of non-space characters, the check
// fails.
//
// Exit code 1 if a page marked `verbatim: true` differs from its source, or
// if anything is structurally wrong (missing region, unbuilt source page,
// bad fix). Pages with `verbatim: false` are reported but do not fail.

import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as parseHtml } from 'parse5';
import { parse as parseYaml } from 'yaml';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const CONTENT = join(ROOT, 'src', 'content', 'pages');
const CONTEXT_WORDS = 6;

// ---------- normalization ----------

const INVISIBLE = /[​-‏‪-‮⁠⁦-⁩﻿]/g;

const BULLET_GLYPHS = /[\u25CF\u2022]/g;

// A PDF list dash: a lone hyphen that is a whole token at the start of a line.
// "well-known", "a - b" mid-line and "-5" are not touched. Must run before
// whitespace is collapsed, while line starts still exist.
const LIST_DASH = /^[ \t]*-(?=[ \t]|$)/gm;

export function normalize(text) {
  return text
    .replace(INVISIBLE, ' ')
    .replace(LIST_DASH, ' ')
    .replace(BULLET_GLYPHS, ' ') // PDF list markers: the page renders them as <li>, not as text
    .replace(/[‘’‚‛]/g, "'")
    .replace(/[“”„‟]/g, '"')
    .replace(/\s+/gu, ' ')
    .trim();
}

const words = (normalized) => (normalized === '' ? [] : normalized.split(' '));

// ---------- source text ----------

function markdownToText(md) {
  return md
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ') // images
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1') // links: keep the text
    .replace(/^\s{0,3}#{1,6}\s+/gm, '') // heading markers
    .replace(/\*\*|__/g, ''); // bold markers
}

function sourceText(sourcePath) {
  const raw = readFileSync(join(ROOT, sourcePath), 'utf8');
  return sourcePath.endsWith('.md') ? markdownToText(raw) : raw;
}

function charMultiset(s) {
  const counts = new Map();
  for (const ch of s.replace(/\s/g, '')) counts.set(ch, (counts.get(ch) ?? 0) + 1);
  return counts;
}

function sameMultiset(a, b) {
  if (a.size !== b.size) return false;
  for (const [ch, n] of a) if (b.get(ch) !== n) return false;
  return true;
}

/** Returns { text, errors }. */
function applyFixes(normalizedSource, fixes) {
  const errors = [];
  let text = normalizedSource;
  for (const fix of fixes) {
    const find = normalize(fix.find);
    const replace = normalize(fix.replace);
    const first = text.indexOf(find);
    if (first === -1) {
      errors.push(`sourceFix not found in source: "${fix.find}"`);
      continue;
    }
    if (text.indexOf(find, first + 1) !== -1) {
      errors.push(`sourceFix matches more than once, make it longer: "${fix.find}"`);
      continue;
    }
    text = text.slice(0, first) + replace + text.slice(first + find.length);
  }
  if (!sameMultiset(charMultiset(normalizedSource), charMultiset(text))) {
    errors.push('sourceFixes changed the characters of the source; fixes may only move or rejoin text');
  }
  return { text: normalize(text), errors };
}

// ---------- built page text ----------

const BLOCK = new Set([
  'address', 'article', 'aside', 'blockquote', 'br', 'dd', 'div', 'dl', 'dt', 'figcaption',
  'figure', 'footer', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'hr', 'li', 'main', 'nav',
  'ol', 'p', 'pre', 'section', 'table', 'tbody', 'td', 'tfoot', 'th', 'thead', 'tr', 'ul',
]);

function attr(node, name) {
  return node.attrs?.find((a) => a.name === name)?.value;
}

function findRegions(node, out = []) {
  if (node.attrs && attr(node, 'data-carryover') !== undefined) out.push(node);
  for (const child of node.childNodes ?? []) findRegions(child, out);
  if (node.content) findRegions(node.content, out); // <template>
  return out;
}

/** @param {string[]} [skipped] collects the text of [data-carryover-skip] elements */
function textOf(node, skipped = []) {
  if (node.nodeName === '#text') return node.value;
  if (node.nodeName === '#comment') return '';
  if (attr(node, 'data-carryover-skip') !== undefined) {
    skipped.push(normalize((node.childNodes ?? []).map((child) => textOf(child)).join('')));
    return ' ';
  }
  const inner = (node.childNodes ?? []).map((child) => textOf(child, skipped)).join('');
  return BLOCK.has(node.nodeName) ? ` ${inner} ` : inner;
}

function htmlFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return htmlFiles(full);
    return name.endsWith('.html') ? [full] : [];
  });
}

// ---------- frontmatter ----------

function frontmatter(file) {
  const raw = readFileSync(file, 'utf8');
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  return m ? (parseYaml(m[1]) ?? {}) : {};
}

function contentFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return contentFiles(full);
    return name.endsWith('.md') ? [full] : [];
  });
}

// ---------- diff ----------

/** Longest-common-subsequence diff of two word arrays. */
function diffWords(a, b) {
  const n = a.length;
  const m = b.length;
  const lcs = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }
  const ops = [];
  let i = 0;
  let j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) {
      ops.push({ op: '=', word: a[i] });
      i++;
      j++;
    } else if (j < m && (i === n || lcs[i][j + 1] >= lcs[i + 1][j])) {
      ops.push({ op: '+', word: b[j] });
      j++;
    } else {
      ops.push({ op: '-', word: a[i] });
      i++;
    }
  }
  return ops;
}

/** Group a diff into hunks with a little leading context. */
function hunks(ops) {
  const out = [];
  let k = 0;
  while (k < ops.length) {
    if (ops[k].op === '=') {
      k++;
      continue;
    }
    const before = [];
    for (let c = k - 1; c >= 0 && ops[c].op === '=' && before.length < CONTEXT_WORDS; c--) {
      before.unshift(ops[c].word);
    }
    const missing = [];
    const added = [];
    while (k < ops.length && ops[k].op !== '=') {
      (ops[k].op === '-' ? missing : added).push(ops[k].word);
      k++;
    }
    out.push({ after: before.join(' '), missing: missing.join(' '), added: added.join(' ') });
  }
  return out;
}

// ---------- main ----------

function main() {
  const problems = [];
  if (!existsSync(DIST)) {
    console.error('dist/ not found. Run `npm run build` first.');
    process.exit(1);
  }

  const entries = new Map(
    contentFiles(CONTENT).map((f) => [relative(ROOT, f).split(sep).join('/'), frontmatter(f)]),
  );
  const builtEntries = new Set();
  const reports = [];

  const pages = htmlFiles(DIST).sort();
  for (const file of pages) {
    const url = '/' + relative(DIST, file).split(sep).join('/').replace(/index\.html$/, '');
    const regions = findRegions(parseHtml(readFileSync(file, 'utf8')));
    if (regions.length !== 1) {
      problems.push(`${url}: expected exactly one [data-carryover] element, found ${regions.length}`);
      continue;
    }
    const entryPath = attr(regions[0], 'data-entry');
    const data = entries.get(entryPath);
    if (!data) {
      problems.push(`${url}: data-entry "${entryPath}" is not a file under src/content/pages/`);
      continue;
    }
    builtEntries.add(entryPath);
    if (!data.source) {
      reports.push({ url, entryPath, skipped: 'no source declared' });
      continue;
    }

    const { text: src, errors } = applyFixes(normalize(sourceText(data.source)), data.sourceFixes ?? []);
    errors.forEach((e) => problems.push(`${url} (${entryPath}): ${e}`));
    const skipped = [];
    const page = normalize(textOf(regions[0], skipped));
    if (data.verbatim === true && skipped.length) {
      problems.push(`${url}: a verbatim page may not exclude text with data-carryover-skip`);
    }
    const h = hunks(diffWords(words(src), words(page)));
    reports.push({
      url,
      entryPath,
      source: data.source,
      verbatim: data.verbatim === true,
      fixes: data.sourceFixes ?? [],
      excluded: skipped,
      sourceWords: words(src).length,
      pageWords: words(page).length,
      hunks: h,
    });
    if (data.verbatim === true && h.length) {
      problems.push(`${url}: verbatim page differs from ${data.source} in ${h.length} place(s)`);
    }
  }

  for (const [entryPath, data] of entries) {
    if (data.source && !builtEntries.has(entryPath)) {
      problems.push(`${entryPath} declares a source but no built page renders it`);
    }
  }

  for (const r of reports) {
    console.log(`\n${r.url}`);
    console.log(`  entry:  ${r.entryPath}`);
    if (r.skipped) {
      console.log(`  skipped: ${r.skipped}`);
      continue;
    }
    console.log(`  source: ${r.source}`);
    console.log(`  mode:   ${r.verbatim ? 'verbatim (differences fail)' : 'report only'}`);
    console.log(`  words:  source ${r.sourceWords}, page ${r.pageWords}`);
    for (const text of r.excluded) {
      console.log(`  excluded UI text (data-carryover-skip): "${text}"`);
    }
    for (const f of r.fixes) {
      console.log(`  source fix: "${f.find}" -> "${f.replace}" (${f.reason})`);
    }
    if (!r.hunks.length) {
      console.log('  result: identical');
      continue;
    }
    console.log(`  result: ${r.hunks.length} difference(s)`);
    for (const hk of r.hunks) {
      console.log(`    after:   "${hk.after}"`);
      if (hk.missing) console.log(`    missing: "${hk.missing}"`);
      if (hk.added) console.log(`    added:   "${hk.added}"`);
    }
  }

  console.log('');
  if (problems.length) {
    console.log(`FAIL (${problems.length})`);
    for (const p of problems) console.log(`  - ${p}`);
    process.exit(1);
  }
  console.log(`PASS: ${reports.length} page(s) checked, every verbatim page matches its source.`);
}

main();
