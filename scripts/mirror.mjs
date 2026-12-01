#!/usr/bin/env node
// Mirror the public Google Sites site into reference/.
// Zero dependencies (Node 20 built-in fetch). Sequential, ~1s between requests.
// Downloaded content is untrusted data: it is parsed as text and saved, never executed.
//
// Usage: node scripts/mirror.mjs [--out <dir>]   (default: <repo>/reference)

import { createHash } from 'node:crypto';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HOST = 'https://sites.google.com';
const SITE_PREFIX = '/altitudeanesthesia.com/home';
const ROOT_URL = HOST + SITE_PREFIX;
const UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
const DELAY_MS = 1000;
const MAX_ATTEMPTS = 3;

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outArgIdx = process.argv.indexOf('--out');
const OUT = outArgIdx > -1 ? path.resolve(process.argv[outArgIdx + 1]) : path.join(repoRoot, 'reference');
const FETCHED_AT = new Date().toISOString();

// Spanish pages are identified by slug (the site has no lang attribute per page).
const SPANISH_SLUGS = new Set([
  'for-patients__instrucciones-pre-anestesia',
  'for-patients__instrucciones-post-anestesia',
  'for-patients__consentimiento-informado-de-anestesia',
  'for-patients__preguntas-frecuentes',
]);

// Site map from CLAUDE.md, as predicates over slugs, to cross-check the crawl.
const SITE_MAP = [
  ['Home', (s) => s === 'home'],
  ['Meet the Team', (s) => s === 'meet-the-team'],
  ['Profile: Dr. Ryen Birkinbine', (s) => s === 'meet-the-team__dr-ryen-birkinbine'],
  ['Profile: Dr. Taylor Gordon', (s) => s === 'meet-the-team__dr-taylor-gordon'],
  ['Profile: Dr. Shaheen Moezzi', (s) => s === 'meet-the-team__dr-shaheen-moezzi'],
  ['Profile: Dr. James Villalon', (s) => s === 'meet-the-team__dr-james-villalon'],
  ['Profile: Dr. Sujin Yi', (s) => s === 'meet-the-team__dr-sujin-yi'],
  ['Profile: Serina King', (s) => s === 'meet-the-team__serina-king'],
  ['Profile: Claudia Merjil', (s) => s === 'meet-the-team__claudia-merjil'],
  ['For Professionals', (s) => s === 'for-professionals'],
  ['Anesthesia Request Form', (s) => /^for-professionals__.*request-form/.test(s)],
  ['Adult Patient Selection', (s) => s === 'for-professionals__adult-patient-selection'],
  ['Pediatric Patient Selection', (s) => s === 'for-professionals__pediatric-patient-selection'],
  ['For Patients', (s) => s === 'for-patients'],
  ['Payments', (s) => s === 'for-patients__payments'],
  ['Before Anesthesia Instructions', (s) => s === 'for-patients__before-anesthesia-instructions'],
  ['After Anesthesia Instructions', (s) => s === 'for-patients__after-anesthesia-instructions'],
  ['Informed Consent', (s) => s === 'for-patients__informed-consent'],
  ['FAQ', (s) => s === 'for-patients__faq'],
  ['Patient Privacy Policy', (s) => s === 'for-patients__patient-privacy-policy'],
  ['Instrucciones Pre Anestesia', (s) => s === 'for-patients__instrucciones-pre-anestesia'],
  ['Instrucciones Post Anestesia', (s) => s === 'for-patients__instrucciones-post-anestesia'],
  ['Consentimiento Informado De Anestesia', (s) => s === 'for-patients__consentimiento-informado-de-anestesia'],
  ['Preguntas Frecuentes', (s) => s === 'for-patients__preguntas-frecuentes'],
  ['Contact Us', (s) => s === 'contact-us'],
];

// ---------------------------------------------------------------- http

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let lastRequestAt = 0;

async function politeFetch(url) {
  let lastErr;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const wait = lastRequestAt + DELAY_MS * (attempt === 1 ? 1 : attempt * 2) - Date.now();
    if (wait > 0) await sleep(wait);
    lastRequestAt = Date.now();
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: '*/*' }, redirect: 'follow' });
      if (res.status === 429 || res.status >= 500) {
        lastErr = new Error('HTTP ' + res.status);
        continue;
      }
      const body = Buffer.from(await res.arrayBuffer());
      return {
        status: res.status,
        ok: res.ok,
        finalUrl: res.url,
        contentType: res.headers.get('content-type') || '',
        disposition: res.headers.get('content-disposition') || '',
        body,
      };
    } catch (e) {
      lastErr = e;
    }
  }
  return { status: 0, ok: false, error: String(lastErr), body: Buffer.alloc(0), contentType: '', disposition: '' };
}

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

// ---------------------------------------------------------------- html parsing

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function decodeEntities(s) {
  return s.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z][a-zA-Z0-9]*);/g, (m, g) => {
    if (g[0] === '#') {
      const cp = g[1] === 'x' || g[1] === 'X' ? parseInt(g.slice(2), 16) : parseInt(g.slice(1), 10);
      try {
        return String.fromCodePoint(cp);
      } catch {
        return m;
      }
    }
    return g in NAMED ? NAMED[g] : m;
  });
}

function parseAttrs(src) {
  const attrs = {};
  const re = /([^\s=\/"'<>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
  let m;
  while ((m = re.exec(src))) attrs[m[1].toLowerCase()] = decodeEntities(m[2] ?? m[3] ?? m[4] ?? '');
  return attrs;
}

function parseHtml(html) {
  const root = { type: 'el', name: '#root', attrs: {}, children: [], parent: null };
  let cur = root;
  const re = /<!--[\s\S]*?-->|<!doctype[^>]*>|<(\/?)([a-zA-Z][a-zA-Z0-9:-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>|([^<]+|<)/gi;
  let m;
  while ((m = re.exec(html))) {
    if (m[4] !== undefined) {
      cur.children.push({ type: 'text', text: m[4], parent: cur });
      continue;
    }
    if (!m[2]) continue; // comment / doctype
    const name = m[2].toLowerCase();
    if (m[1]) {
      let n = cur;
      while (n && n.name !== name) n = n.parent;
      if (n && n !== root) cur = n.parent;
      continue;
    }
    const el = { type: 'el', name, attrs: parseAttrs(m[3]), children: [], parent: cur };
    cur.children.push(el);
    if (name === 'script' || name === 'style') {
      const end = html.toLowerCase().indexOf('</' + name, re.lastIndex);
      const stop = end === -1 ? html.length : end;
      el.children.push({ type: 'text', text: html.slice(re.lastIndex, stop), parent: el });
      const close = html.indexOf('>', stop);
      re.lastIndex = close === -1 ? html.length : close + 1;
      continue;
    }
    if (!VOID.has(name) && !/\/\s*$/.test(m[3])) cur = el;
  }
  return root;
}

function* walk(node) {
  yield node;
  if (node.children) for (const c of node.children) yield* walk(c);
}

// ---------------------------------------------------------------- url helpers

function absUrl(href, base = ROOT_URL) {
  try {
    return new URL(href, base.startsWith('http') ? base : HOST + base).href;
  } catch {
    return href;
  }
}

// Returns the internal page path (normalised) or null.
function internalPagePath(href) {
  if (!href) return null;
  let u;
  try {
    u = new URL(href, ROOT_URL + '/');
  } catch {
    return null;
  }
  let p;
  if (u.host === 'sites.google.com') p = u.pathname;
  else return null;
  p = p.replace(/\/+$/, '');
  if (p !== SITE_PREFIX && !p.startsWith(SITE_PREFIX + '/')) return null;
  return p;
}

function slugForPath(p) {
  const rest = p.slice(SITE_PREFIX.length).replace(/^\//, '');
  if (rest === '') return 'home';
  if (rest === 'home') return 'home__home'; // site also serves /home/home, distinct from the root page
  return rest.split('/').join('__');
}

function driveId(url) {
  let m = /drive\.google\.com\/file\/d\/([A-Za-z0-9_-]+)/.exec(url);
  if (m) return m[1];
  m = /drive\.google\.com\/(?:open|uc)\?(?:[^#]*&)?id=([A-Za-z0-9_-]+)/.exec(url);
  return m ? m[1] : null;
}

// Embed URLs can carry a per-render signed token (YouTube embed_config); drop it so extracts are stable between runs.
// The served value is still in raw.html.
function stableEmbedUrl(u) {
  try {
    const x = new URL(u);
    if (!x.searchParams.has('embed_config')) return u;
    x.searchParams.delete('embed_config');
    return x.href;
  } catch {
    return u;
  }
}

const safeName = (n) => n.replace(/[\/\\:*?"<>|\u0000-\u001f]/g, '_').trim();

// ---------------------------------------------------------------- page analysis

function textOf(node) {
  if (node.type === 'text') return decodeEntities(node.text);
  if (node.name === 'script' || node.name === 'style' || node.name === 'svg') return '';
  return node.children.map(textOf).join('');
}

function findContentSections(root) {
  // Outermost <section> elements outside <header>, in document order.
  const out = [];
  (function rec(n, inHeader) {
    if (n.type !== 'el') return;
    if (n.name === 'header') inHeader = true;
    if (n.name === 'section' && !inHeader) {
      out.push(n);
      return;
    }
    for (const c of n.children) rec(c, inHeader);
  })(root, false);
  return out;
}

const IMG_RE = /https:\/\/sites\.google\.com\/sitesv-images-rt\/[A-Za-z0-9_-]+(?:=[A-Za-z0-9-]+)?/g;
const imgBase = (u) => u.replace(/=[A-Za-z0-9-]+$/, '');

function analyse(html) {
  const root = parseHtml(html);
  const titleEl = [...walk(root)].find((n) => n.name === 'title');
  const title = titleEl ? textOf(titleEl).trim() : '';
  const sections = findContentSections(root);

  // internal links for crawl: anywhere in the document
  const internal = new Set();
  for (const n of walk(root)) {
    if (n.name === 'a' && n.attrs.href) {
      const p = internalPagePath(n.attrs.href);
      if (p) internal.add(p);
    }
  }

  // images: everything referenced in the raw page, flagged by whether the content sections reference it
  const allImgs = new Map(); // base -> served url (first seen)
  for (const m of html.matchAll(IMG_RE)) if (!allImgs.has(imgBase(m[0]))) allImgs.set(imgBase(m[0]), m[0]);
  const contentBases = new Set();
  const embeds = [];
  const outbound = [];
  for (const sec of sections) {
    for (const n of walk(sec)) {
      if (n.type !== 'el') continue;
      for (const v of Object.values(n.attrs)) for (const m of v.matchAll(IMG_RE)) contentBases.add(imgBase(m[0]));
      if (n.attrs['data-embed-doc-id']) {
        const id = n.attrs['data-embed-doc-id'];
        const ifr = [...walk(n)].find((x) => x.name === 'iframe');
        const label = (ifr && ifr.attrs['aria-label']) || '';
        embeds.push({
          kind: 'drive-file',
          id,
          label: label.replace(/^Drive,\s*/, ''),
          open_url: n.attrs['data-embed-open-url'] || '',
          download_url: n.attrs['data-embed-download-url'] || '',
          preview_url: (ifr && (ifr.attrs['data-src'] || ifr.attrs.src)) || '',
        });
      } else if (n.name === 'iframe' && !(n.parent && n.parent.attrs['data-embed-doc-id'])) {
        embeds.push({
          kind: 'iframe',
          url: stableEmbedUrl(n.attrs['data-src'] || n.attrs.src || ''),
          label: n.attrs['aria-label'] || n.attrs.title || '',
        });
      }
      if (n.name === 'a' && n.attrs.href && n.attrs['aria-label'] !== 'Copy heading link') {
        const href = n.attrs.href;
        if (href.startsWith('#')) continue;
        if (internalPagePath(href)) continue;
        const h = absUrl(href);
        const kind = /^mailto:/i.test(h) ? 'mailto' : /^tel:/i.test(h) ? 'tel' : /drive\.google\.com|docs\.google\.com/.test(h) ? 'google-drive' : /forms\.(gle|google)|forms\.gle/.test(h) ? 'google-form' : 'other';
        const entry = { href: h, text: textOf(n).replace(/\s+/g, ' ').trim(), kind };
        // google.com/url?q=... is Google's redirect wrapper; record where it really points
        if (/^https:\/\/www\.google\.com\/url\?/.test(h)) {
          const q = new URL(h).searchParams.get('q');
          if (q) entry.resolved_href = q;
        }
        outbound.push(entry);
      }
    }
  }
  // Drive links anywhere in the content (embeds + anchors) that may point at downloadable files
  const driveFiles = new Map(); // id -> {name}
  for (const e of embeds) if (e.kind === 'drive-file') driveFiles.set(e.id, { name: e.label });
  for (const o of outbound) {
    const id = driveId(o.href);
    if (id && !driveFiles.has(id)) driveFiles.set(id, { name: '' });
  }
  return { root, title, sections, internal, allImgs, contentBases, embeds, outbound, driveFiles };
}

// ---------------------------------------------------------------- markdown extraction

const BLOCK = new Set(['p', 'div', 'section', 'article', 'header', 'footer', 'ul', 'ol', 'li', 'table', 'tr', 'blockquote', 'pre', 'figure', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'hr']);

function extractMarkdown(sections, imgMap, pdfMap) {
  const blocks = [];
  let buf = '';
  const flush = (prefix = '') => {
    const t = buf.replace(/[ \t\r\n]+$/g, '').replace(/^[ \t\r\n]+/g, '');
    buf = '';
    if (t) blocks.push(prefix + t);
  };
  const imgRef = (src) => imgMap.get(imgBase(src)) || src;

  function inlineText(n) {
    // flatten a subtree to inline markdown (used inside links)
    if (n.type === 'text') return decodeEntities(n.text).replace(/[\r\n\t]+/g, ' ');
    if (['script', 'style', 'svg'].includes(n.name)) return '';
    if (n.name === 'img') return imgMd(n);
    if (n.name === 'br') return ' ';
    return n.children.map(inlineText).join('') + (BLOCK.has(n.name) ? ' ' : '');
  }
  function imgMd(n) {
    const src = n.attrs.src || '';
    if (!src || /gstatic\.com/.test(src)) return '';
    return `![${n.attrs.alt || n.attrs['aria-label'] || ''}](${imgRef(absUrl(src))})`;
  }

  function rec(n, ctx) {
    if (n.type === 'text') {
      buf += decodeEntities(n.text).replace(/[\r\n\t]+/g, ' ');
      return;
    }
    const name = n.name;
    if (['script', 'style', 'svg', 'noscript'].includes(name)) return;
    if (n.attrs['data-embed-doc-id']) {
      flush();
      const id = n.attrs['data-embed-doc-id'];
      const ifr = [...walk(n)].find((x) => x.name === 'iframe');
      const label = ((ifr && ifr.attrs['aria-label']) || '').replace(/^Drive,\s*/, '');
      const local = pdfMap.get(id);
      blocks.push(`[Embedded Drive file: ${label || id}](${n.attrs['data-embed-open-url'] || 'https://drive.google.com/open?id=' + id})` + (local ? ` (saved copy: ${local})` : ''));
      return;
    }
    if (name === 'iframe') {
      flush();
      blocks.push(`[Embedded iframe: ${n.attrs['aria-label'] || n.attrs.title || ''}](${stableEmbedUrl(n.attrs['data-src'] || n.attrs.src || '')})`);
      return;
    }
    if (name === 'img') {
      buf += imgMd(n);
      return;
    }
    if (name === 'br') {
      if (buf.trim()) buf += '  \n';
      return;
    }
    if (name === 'a') {
      if (n.attrs['aria-label'] === 'Copy heading link') return;
      const href = n.attrs.href;
      const inner = n.children.map(inlineText).join('').replace(/\s+/g, ' ').trim();
      if (href && !href.startsWith('#')) buf += `[${inner}](${absUrl(href)})`;
      else buf += inner;
      return;
    }
    if (/^h[1-6]$/.test(name)) {
      flush();
      for (const c of n.children) rec(c, ctx);
      flush('#'.repeat(Number(name[1])) + ' ');
      return;
    }
    if (name === 'ul' || name === 'ol') {
      flush();
      const next = { ...ctx, depth: ctx.depth + 1, ordered: name === 'ol', counter: 0 };
      for (const c of n.children) rec(c, next);
      flush();
      return;
    }
    if (name === 'li') {
      flush();
      ctx.counter = (ctx.counter || 0) + 1;
      const marker = ctx.ordered ? `${ctx.counter}. ` : '- ';
      // nested lists inside li flush the leading text first, so emit the marker on the first text chunk only
      const startLen = blocks.length;
      for (const c of n.children) rec(c, ctx);
      flush();
      if (blocks.length > startLen) {
        const indent = '  '.repeat(Math.max(0, ctx.depth - 1));
        blocks[startLen] = indent + marker + blocks[startLen];
      }
      return;
    }
    if (name === 'td' || name === 'th') {
      for (const c of n.children) rec(c, ctx);
      buf += ' | ';
      return;
    }
    const isBlock = BLOCK.has(name);
    if (isBlock) flush();
    for (const c of n.children) rec(c, ctx);
    if (isBlock) flush();
  }

  for (const s of sections) {
    rec(s, { depth: 0 });
    flush();
  }
  // collapse list items into tight lists, everything else separated by a blank line
  let out = '';
  for (let i = 0; i < blocks.length; i++) {
    const isLi = /^\s*(- |\d+\. )/.test(blocks[i]);
    const prevLi = i > 0 && /^\s*(- |\d+\. )/.test(blocks[i - 1]);
    out += i === 0 ? '' : isLi && prevLi ? '\n' : '\n\n';
    out += blocks[i];
  }
  return out.replace(/ \| (\n|$)/g, '$1') + '\n';
}

function wordCount(md) {
  const plain = md
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s*(#{1,6} |- |\d+\. )/gm, '');
  return (plain.match(/\S+/g) || []).length;
}

// ---------------------------------------------------------------- main

async function main() {
  const manifestFiles = [];
  const pages = new Map(); // slug -> {url, path, res, info}
  const missing = [];

  await rm(OUT, { recursive: true, force: true });
  await mkdir(path.join(OUT, 'pages'), { recursive: true });
  await mkdir(path.join(OUT, 'assets', 'images'), { recursive: true });
  await mkdir(path.join(OUT, 'assets', 'pdfs'), { recursive: true });

  // 1. crawl
  const queue = [SITE_PREFIX];
  const seen = new Set(queue);
  while (queue.length) {
    const p = queue.shift();
    const url = HOST + p;
    const slug = slugForPath(p);
    console.log('page', url);
    const res = await politeFetch(url);
    if (!res.ok || !/html/i.test(res.contentType)) {
      missing.push({ kind: 'page', url, status: res.status, error: res.error || res.contentType });
      console.log('  FAILED', res.status, res.error || '');
      continue;
    }
    const html = new TextDecoder('utf-8').decode(res.body);
    const info = analyse(html);
    pages.set(slug, { url, path: p, res, html, info });
    for (const ip of [...info.internal].sort()) {
      if (!seen.has(ip)) {
        seen.add(ip);
        queue.push(ip);
      }
    }
  }
  const slugs = [...pages.keys()].sort();

  // 2. images
  const imgMap = new Map(); // base -> local relative path (from assets/images)
  const imageEntries = new Map(); // base -> {servedUrl, name sources}
  const nameFor = new Map();
  for (const slug of slugs) {
    let n = 0;
    for (const base of pages.get(slug).info.allImgs.keys()) {
      if (pages.get(slug).info.contentBases.has(base) && !nameFor.has(base)) nameFor.set(base, `${slug}--${++n}`);
    }
  }
  let chromeN = 0;
  for (const slug of slugs) {
    for (const base of pages.get(slug).info.allImgs.keys()) if (!nameFor.has(base)) nameFor.set(base, `site-chrome--${++chromeN}`);
  }
  const imgSource = new Map();
  for (const slug of slugs) for (const [base, served] of pages.get(slug).info.allImgs) if (!imgSource.has(base)) imgSource.set(base, served);

  const extOf = (ct) => ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/svg+xml': 'svg', 'image/avif': 'avif' })[ct.split(';')[0].trim().toLowerCase()] || null;
  const imageResults = new Map(); // base -> manifest entry
  const bySha = new Map(); // sha256 -> first saved entry (image tokens differ per fetch, so dedupe by bytes)
  // Image URLs carry per-render tokens and occasionally fail; on failure re-fetch the owning page once for a fresh URL.
  async function freshImageUrl(base) {
    for (const slug of slugs) {
      const keys = [...pages.get(slug).info.allImgs.keys()];
      const idx = keys.indexOf(base);
      if (idx === -1) continue;
      const res = await politeFetch(pages.get(slug).url);
      if (!res.ok) return null;
      const again = [...analyse(new TextDecoder('utf-8').decode(res.body)).allImgs.values()];
      return again[idx] || null;
    }
    return null;
  }
  async function tryImage(base, served) {
    const candidates = [base + '=s0'];
    if (served !== base + '=s0') candidates.push(served);
    let last = null;
    for (const url of candidates) {
      console.log('image', url.slice(0, 90) + '...');
      const res = await politeFetch(url);
      const ext = res.ok ? extOf(res.contentType) : null;
      if (ext && res.body.length > 0) return { url, res, ext };
      last = `HTTP ${res.status} ${res.contentType}`;
    }
    return { error: last };
  }
  for (const base of [...imgSource.keys()].sort((a, b) => nameFor.get(a).localeCompare(nameFor.get(b)))) {
    const served = imgSource.get(base);
    let got = await tryImage(base, served);
    if (got.error) {
      const fresh = await freshImageUrl(base);
      if (fresh) got = await tryImage(imgBase(fresh), fresh);
    }
    if (got.error) {
      missing.push({ kind: 'image', url: served, status: got.error });
      const entry = { path: null, source_url: served, status: 'missing', kind: 'image' };
      imageResults.set(base, entry);
      manifestFiles.push(entry);
      continue;
    }
    const { url, res, ext } = got;
    const digest = sha256(res.body);
    if (bySha.has(digest)) {
      const first = bySha.get(digest);
      imgMap.set(base, path.posix.join('..', '..', first.path));
      imageResults.set(base, first);
      continue;
    }
    const rel = `${nameFor.get(base)}.${ext}`;
    await writeFile(path.join(OUT, 'assets', 'images', rel), res.body);
    imgMap.set(base, path.posix.join('..', '..', 'assets', 'images', rel));
    const entry = { path: `assets/images/${rel}`, source_url: url, content_type: res.contentType, bytes: res.body.length, sha256: digest, fetched_at: FETCHED_AT, status: 'ok', kind: 'image', served_suffix: served.slice(base.length) };
    bySha.set(digest, entry);
    imageResults.set(base, entry);
    manifestFiles.push(entry);
  }

  // 3. pdfs
  const driveIds = new Map(); // id -> {names:Set}
  for (const slug of slugs) for (const [id, v] of pages.get(slug).info.driveFiles) {
    if (!driveIds.has(id)) driveIds.set(id, new Set());
    if (v.name) driveIds.get(id).add(v.name);
  }
  const pdfMap = new Map(); // id -> relative path from a page dir
  const pdfResults = new Map(); // id -> manifest entry
  const usedNames = new Set();
  for (const id of [...driveIds.keys()].sort()) {
    const url = `https://drive.google.com/uc?export=download&id=${id}`;
    console.log('pdf', url);
    const res = await politeFetch(url);
    const isPdf = res.ok && res.body.subarray(0, 4).toString('latin1') === '%PDF';
    if (!isPdf) {
      const entry = { path: null, source_url: url, status: 'missing', kind: 'pdf', drive_id: id, note: `not a PDF (HTTP ${res.status}, final URL host ${res.finalUrl ? new URL(res.finalUrl).host : 'unknown'}, ${res.contentType}, first bytes ${JSON.stringify(res.body.subarray(0, 12).toString('latin1'))})` };
      missing.push({ kind: 'pdf', url, status: res.status, error: entry.note });
      pdfResults.set(id, entry);
      manifestFiles.push(entry);
      continue;
    }
    let name = '';
    const mStar = /filename\*\s*=\s*UTF-8''([^;]+)/i.exec(res.disposition);
    const mPlain = /filename\s*=\s*"([^"]+)"/i.exec(res.disposition);
    if (mStar) {
      try {
        name = decodeURIComponent(mStar[1]);
      } catch {}
    }
    if (!name && mPlain) name = mPlain[1];
    if (!name) name = [...driveIds.get(id)].sort()[0] || '';
    name = safeName(name) || `${id}.pdf`;
    if (!/\.pdf$/i.test(name)) name += '.pdf';
    if (usedNames.has(name.toLowerCase())) name = name.replace(/\.pdf$/i, `-${id.slice(0, 6)}.pdf`);
    usedNames.add(name.toLowerCase());
    await writeFile(path.join(OUT, 'assets', 'pdfs', name), res.body);
    pdfMap.set(id, path.posix.join('..', '..', 'assets', 'pdfs', name));
    const entry = { path: `assets/pdfs/${name}`, source_url: url, content_type: res.contentType, bytes: res.body.length, sha256: sha256(res.body), fetched_at: FETCHED_AT, status: 'ok', kind: 'pdf', drive_id: id, original_names: [...driveIds.get(id)].sort(), content_disposition: res.disposition };
    pdfResults.set(id, entry);
    manifestFiles.push(entry);
  }

  // 4. write pages
  const pageSummaries = [];
  for (const slug of slugs) {
    const pg = pages.get(slug);
    const dir = path.join(OUT, 'pages', slug);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, 'raw.html'), pg.res.body);
    const md = extractMarkdown(pg.info.sections, imgMap, pdfMap);
    await writeFile(path.join(dir, 'content.md'), md);
    const lang = SPANISH_SLUGS.has(slug) ? 'es' : 'en';
    const rawEntry = { path: `pages/${slug}/raw.html`, source_url: pg.url, content_type: pg.res.contentType, bytes: pg.res.body.length, sha256: sha256(pg.res.body), fetched_at: FETCHED_AT, status: 'ok', kind: 'page-raw', slug, title: pg.info.title, language: lang };
    const mdBuf = Buffer.from(md, 'utf8');
    const contentEntry = {
      path: `pages/${slug}/content.md`, source_url: pg.url, content_type: 'text/markdown; charset=utf-8', bytes: mdBuf.length, sha256: sha256(mdBuf), fetched_at: FETCHED_AT, status: 'ok', kind: 'page-content', slug,
      title: pg.info.title,
      language: lang,
      word_count: wordCount(md),
      content_source: pg.info.embeds.some((e) => e.kind === 'drive-file') && wordCount(md.replace(/\[Embedded[^\n]*/g, '')) <= 5 ? 'pdf-embed-only' : 'html-text',
      images: [...pg.info.allImgs.keys()].sort().map((b) => ({ source_url: pg.info.allImgs.get(b), local: imageResults.get(b)?.path ?? null, in_content: pg.info.contentBases.has(b) })),
      pdfs: [...pg.info.driveFiles.keys()].sort().map((id) => ({ drive_id: id, local: pdfResults.get(id)?.path ?? null, status: pdfResults.get(id)?.status })),
      embeds: pg.info.embeds,
      outbound_links: pg.info.outbound,
    };
    manifestFiles.push(rawEntry, contentEntry);
    pageSummaries.push({ slug, url: pg.url, title: pg.info.title, language: lang, word_count: contentEntry.word_count, content_source: contentEntry.content_source });
  }

  // 5. site map cross-check
  const siteMapMissing = SITE_MAP.filter(([, pred]) => !slugs.some(pred)).map(([n]) => n);
  const siteMapExtra = slugs.filter((s) => !SITE_MAP.some(([, pred]) => pred(s)));
  const aliasNote = pages.has('home__home') && pages.has('home') ? { 'home__home': 'served at /home/home; compare content.md to home' } : {};

  manifestFiles.sort((a, b) => (a.path ?? a.source_url).localeCompare(b.path ?? b.source_url) || a.kind.localeCompare(b.kind));
  const manifest = {
    generated_at: FETCHED_AT,
    root_url: ROOT_URL,
    script: 'scripts/mirror.mjs',
    pages: pageSummaries,
    site_map_check: { missing_from_site: siteMapMissing, found_not_in_site_map: siteMapExtra, notes: aliasNote },
    failures: missing.sort((a, b) => a.url.localeCompare(b.url)),
    files: manifestFiles,
  };
  await writeFile(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');

  const readme = [
    '# Reference mirror',
    '',
    'This folder is a local copy of the public Google Sites site at ' + ROOT_URL + '.',
    'It is reference material for building the replacement site and is never shipped.',
    'Agents read this folder instead of fetching the live site.',
    '',
    '## Contents',
    '',
    '- `pages/<slug>/raw.html` is the HTML exactly as served.',
    '- `pages/<slug>/content.md` is a verbatim text extract of the page body (nav, chrome and scripts removed).',
    '- `assets/images/` holds every image referenced by the site, at the highest resolution available.',
    '- `assets/pdfs/` holds every Google Drive PDF embedded or linked on the site.',
    '- `manifest.json` lists every saved file with source URL, local path, fetch date, sha256, size and content type.',
    '',
    '## Notes',
    '',
    '- Several pages (instructions, consent, FAQ, request forms) contain only an embedded Drive PDF, so their text lives in the PDF under `assets/pdfs/`.',
    '- Slugs are the URL path after `/home/` with `/` replaced by `__`.',
    '- The page is the source of truth; `content.md` is a convenience extract.',
    '',
    '## Re-run',
    '',
    '```',
    'node scripts/mirror.mjs',
    '```',
    '',
    'The script wipes and rebuilds this folder.',
    'It makes sequential requests about one second apart and needs Node 20 or newer with no npm packages.',
    '',
    `Last fetched: ${FETCHED_AT}`,
    '',
  ].join('\n');
  await writeFile(path.join(OUT, 'README.md'), readme);

  console.log(`\nDone. pages=${pages.size} images=${imageResults.size} pdfs=${pdfResults.size} failures=${missing.length}`);
  console.log('site map missing:', siteMapMissing, 'extra:', siteMapExtra);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
