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
const missingPages = new Map();
let checked = 0;

for (const file of htmlFiles(DIST).sort()) {
  const page = '/' + relative(DIST, file).split(sep).join('/');
  for (const ref of refs(parseHtml(readFileSync(file, 'utf8')))) {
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
