#!/usr/bin/env node
// Link check for the built site: every internal href, src and srcset in
// dist/ must carry the deploy base from astro.config.mjs and point at a file
// that exists in dist/.
//
// Run after `npm run build`:  node scripts/check-links.mjs
// While some pages are still unbuilt, links to them are expected to break:
//   node scripts/check-links.mjs --allow-missing-pages
// lists them without failing. Missing assets (images, CSS, PDFs) and links
// without the base always fail.
//
// Language rule: a page under /es/ must not link to an English page that has
// a Spanish counterpart (a translation-pending page shows an English body, and
// its links must still stay in Spanish). The counterpart of each page is read
// from its <link rel="alternate" hreflang="es">. The language switcher, an
// <a> with an hreflang attribute, is the one deliberate exception.

import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as parseHtml } from 'parse5';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const { default: config } = await import('../astro.config.mjs');
const BASE = (config.base ?? '/').replace(/\/+$/, '') + '/';
const allowMissingPages = process.argv.includes('--allow-missing-pages');

function htmlFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return htmlFiles(full);
    return name.endsWith('.html') ? [full] : [];
  });
}

const hasAttr = (node, name) => node.attrs?.some((a) => a.name === name);
const getAttr = (node, name) => node.attrs?.find((a) => a.name === name)?.value;

/** Every <a> element in the tree. */
function* anchors(node) {
  if (node.nodeName === 'a') yield node;
  for (const child of node.childNodes ?? []) yield* anchors(child);
  if (node.content) yield* anchors(node.content); // <template>
}

/** The page's own Spanish URL (alternate hreflang="es"), as a site-root path. */
function spanishAlternate(doc) {
  const stack = [doc];
  while (stack.length) {
    const node = stack.pop();
    if (node.nodeName === 'link' && getAttr(node, 'rel') === 'alternate' && getAttr(node, 'hreflang') === 'es') {
      return new URL(getAttr(node, 'href')).pathname;
    }
    stack.push(...(node.childNodes ?? []));
  }
  return null;
}

function* refs(node) {
  for (const a of node.attrs ?? []) {
    if (a.name === 'href' || a.name === 'src') yield a.value;
    if (a.name === 'srcset') for (const part of a.value.split(',')) yield part.trim().split(/\s+/)[0];
  }
  for (const child of node.childNodes ?? []) yield* refs(child);
}

const isInternal = (ref) => ref.startsWith('/') && !ref.startsWith('//');

/** dist file a site URL resolves to, or null. */
function target(ref) {
  const path = decodeURI(ref.slice(BASE.length).split(/[?#]/)[0]);
  const file = join(DIST, path);
  if (path === '' || path.endsWith('/')) return existsSync(join(file, 'index.html')) ? file : null;
  return existsSync(file) ? file : null;
}

const failures = [];
const docs = new Map();
for (const file of htmlFiles(DIST).sort()) {
  const page = '/' + relative(DIST, file).split(sep).join('/');
  docs.set(page, parseHtml(readFileSync(file, 'utf8')));
}
/** English page path (with base) -> its Spanish path, for every English page that has one. */
const spanishFor = new Map();
for (const [page, doc] of docs) {
  const es = spanishAlternate(doc);
  if (es && !page.startsWith('/es/')) spanishFor.set(BASE.slice(0, -1) + page.replace(/index\.html$/, ''), es);
}
const missingPages = new Map();
let checked = 0;

for (const [page, doc] of docs) {
  if (page.startsWith('/es/')) {
    for (const a of anchors(doc)) {
      const href = getAttr(a, 'href');
      if (href === undefined || hasAttr(a, 'hreflang')) continue;
      const path = href.split(/[?#]/)[0];
      const es = spanishFor.get(path);
      if (es) failures.push(`${page}: links to English page "${path}", which has the Spanish page "${es}"`);
    }
  }
  for (const ref of refs(doc)) {
    if (!isInternal(ref)) continue;
    checked++;
    if (!ref.startsWith(BASE)) {
      failures.push(`${page}: "${ref}" does not start with the base ${BASE}`);
    } else if (!target(ref)) {
      if (ref.endsWith('/')) {
        if (!missingPages.has(ref)) missingPages.set(ref, new Set());
        missingPages.get(ref).add(page);
      } else {
        failures.push(`${page}: asset "${ref}" not found in dist/`);
      }
    }
  }
}

if (missingPages.size) {
  console.log(`Links to pages not built yet (${missingPages.size}):`);
  for (const [ref] of [...missingPages].sort()) console.log(`  ${ref}`);
  if (!allowMissingPages) failures.push(`${missingPages.size} link(s) point at pages that do not exist`);
}

console.log(`Checked ${checked} internal references with base ${BASE}.`);
if (failures.length) {
  console.log(`FAIL (${failures.length})`);
  for (const f of failures) console.log(`  - ${f}`);
  process.exit(1);
}
console.log('PASS');
