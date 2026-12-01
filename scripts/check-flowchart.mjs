#!/usr/bin/env node
// Walks the BUILT Sick Child Flowchart pages (English and Spanish routes)
// by following their links, and checks them against the flowchart data in
// src/data/sick-child-flowchart/flowchart.mjs.
//
// Run after `npm run build`:  node scripts/check-flowchart.mjs
//
// From the start step it follows every answer link to the end, and fails if:
//   - a link points at a step that does not exist (dead link)
//   - a step that is not an outcome has no answers (dead end)
//   - an outcome step has answers
//   - a step's box text, kind, colour (tone) or footnote differs from the data
//   - a step's Back link does not lead to the step it was reached from, or
//     its Start over link does not lead to the start
//   - a step is never reached (unreachable)
//   - the walked root-to-outcome paths differ from the paths in the data
// It reads only the HTML, so it also catches a template that renders the
// data wrongly. Whether CSS shows the right step is checked in a browser.

import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as parseHtml } from 'parse5';
import { FLOWCHART } from '../src/data/sick-child-flowchart/flowchart.mjs';
import { START_ID, pathLine, paths, unroll } from '../src/data/sick-child-flowchart/tree.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PAGES = ['for-professionals/sick-child-flowchart', 'es/for-professionals/sick-child-flowchart'];

const attr = (node, name) => node.attrs?.find((a) => a.name === name)?.value;
const hasClass = (node, cls) => (attr(node, 'class') ?? '').split(/\s+/).includes(cls);

function* walkDom(node) {
  yield node;
  for (const child of node.childNodes ?? []) yield* walkDom(child);
}

const text = (node) =>
  [...walkDom(node)]
    .filter((n) => n.nodeName === '#text')
    .map((n) => n.value)
    .join('')
    .replace(/\s+/g, ' ')
    .trim();

/** Reads every [data-step] section of one built page. */
function readSteps(file) {
  const doc = parseHtml(readFileSync(file, 'utf8'));
  const steps = new Map();
  for (const node of walkDom(doc)) {
    if (node.nodeName !== 'section' || attr(node, 'data-step') === undefined) continue;
    const id = attr(node, 'id');
    const all = [...walkDom(node)];
    const heading = all.find((n) => n.nodeName === 'h3');
    const links = all.filter((n) => n.nodeName === 'a');
    const one = (name) => links.filter((a) => attr(a, name) !== undefined).map((a) => attr(a, 'href'));
    const footnote = all.find((n) => hasClass(n, 'fc-footnote'));
    const toneClass = heading && ['reschedule', 'keep'].find((t) => hasClass(heading, `fc-box--${t}`));
    steps.set(id, {
      id,
      kind: attr(node, 'data-kind'),
      heading: heading ? text(heading) : null,
      tone: toneClass ?? null,
      footnote: footnote ? text(footnote) : null,
      answers: links
        .filter((a) => attr(a, 'data-answer') !== undefined)
        .map((a) => ({ text: text(a), href: attr(a, 'href') })),
      back: one('data-back'),
      restart: one('data-restart'),
    });
  }
  return steps;
}

function checkPage(page) {
  const file = join(ROOT, 'dist', page, 'index.html');
  if (!existsSync(file)) return { problems: [`${file} not found. Run \`npm run build\` first.`], walked: [] };
  const steps = readSteps(file);
  const expected = new Map(unroll(FLOWCHART).map((s) => [s.id, s]));
  const problems = [];
  const visited = new Set();
  const walked = [];

  const target = (href, from) => {
    const id = href?.startsWith('#') ? href.slice(1) : null;
    if (!id || !steps.has(id)) problems.push(`${from}: link "${href}" leads to no step (dead link)`);
    return id && steps.has(id) ? id : null;
  };

  /** @param {string} id @param {string|null} parent @param {{question:string,answer:string}[]} trail */
  const visit = (id, parent, trail) => {
    visited.add(id);
    const step = steps.get(id);
    const want = expected.get(id);
    if (!want) {
      problems.push(`${id}: step is not in the data`);
      return;
    }
    if (id !== START_ID) {
      const node = want.node;
      if (step.kind !== node.kind) problems.push(`${id}: kind "${step.kind}", data says "${node.kind}"`);
      if (step.heading !== node.text) problems.push(`${id}: box reads "${step.heading}", data says "${node.text}"`);
      const tone = node.kind === 'outcome' ? node.tone : null;
      if (step.tone !== tone) problems.push(`${id}: tone ${step.tone}, data says ${tone}`);
      const note = node.kind === 'reference' ? null : (node.footnote ?? null);
      if (step.footnote !== note) problems.push(`${id}: footnote "${step.footnote}", data says "${note}"`);
      if (step.back.length !== 1 || step.back[0] !== `#${parent}`) {
        problems.push(`${id}: Back goes to ${JSON.stringify(step.back)}, expected "#${parent}"`);
      }
      if (step.restart.length !== 1 || step.restart[0] !== `#${START_ID}`) {
        problems.push(`${id}: Start over goes to ${JSON.stringify(step.restart)}`);
      }
    }
    if (step.kind === 'outcome') {
      if (step.answers.length) problems.push(`${id}: outcome step has answer links`);
      walked.push(pathLine(trail, step.heading));
      return;
    }
    if (!step.answers.length) {
      problems.push(`${id}: no answers and not an outcome (dead end)`);
      return;
    }
    for (const answer of step.answers) {
      const next = target(answer.href, id);
      if (!next) continue;
      if (trail.length > 50) {
        problems.push(`${id}: path longer than 50 steps, links loop`);
        return;
      }
      // The start step lists the top boxes; its links are not answers.
      const nextTrail = id === START_ID ? trail : [...trail, { question: step.heading, answer: answer.text }];
      visit(next, id, nextTrail);
    }
  };

  if (!steps.has(START_ID)) problems.push(`no #${START_ID} step`);
  else visit(START_ID, null, []);

  for (const id of steps.keys()) if (!visited.has(id)) problems.push(`${id}: unreachable step`);

  const want = paths(FLOWCHART);
  const missing = want.filter((p) => !walked.includes(p));
  const extra = walked.filter((p) => !want.includes(p));
  missing.forEach((p) => problems.push(`path in the data but not on the page: ${p}`));
  extra.forEach((p) => problems.push(`path on the page but not in the data: ${p}`));
  if (walked.length !== want.length) problems.push(`walked ${walked.length} paths, data has ${want.length}`);

  return { problems, walked, steps: steps.size };
}

let failed = false;
for (const page of PAGES) {
  const { problems, walked, steps } = checkPage(page);
  console.log(`\n/${page}/`);
  console.log(`  steps: ${steps ?? 0}, paths walked: ${walked.length}`);
  walked.forEach((p, i) => console.log(`  ${String(i + 1).padStart(2)}. ${p}`));
  if (problems.length) {
    failed = true;
    console.log(`  FAIL (${problems.length})`);
    problems.forEach((p) => console.log(`    - ${p}`));
  } else {
    console.log('  PASS: every path reaches the outcome in the data; no dead ends, dead links or unreachable steps.');
  }
}
process.exit(failed ? 1 : 0);
