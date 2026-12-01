// @ts-check
// Turns the flowchart data into the steps of the click-through and into the
// list of root-to-outcome paths. Used by the page component and by the Node
// scripts, so the page and the checks cannot drift apart.

/**
 * @typedef {import('./types').Flowchart} Flowchart
 * @typedef {import('./types').FlowNode} FlowNode
 * @typedef {{ label: string, targetId: string }} Choice
 * @typedef {{ question: string, answer: string }} TrailItem
 * @typedef {{
 *   id: string,
 *   parentId: string | null,
 *   node: FlowNode | null,
 *   trail: TrailItem[],
 *   choices: Choice[],
 * }} Step
 */

export const START_ID = 'sc-start';

/**
 * Throws unless every arrow leads to a node, every node is reachable from a
 * start, outcomes end the chart and questions have answers.
 * @param {Flowchart} fc
 */
export function validate(fc) {
  const ids = Object.keys(fc.nodes);
  const reached = new Set();
  /** @param {string} id @param {string} from */
  const need = (id, from) => {
    if (!fc.nodes[id]) throw new Error(`Flowchart: ${from} leads to unknown node "${id}"`);
  };
  /** @param {string} id */
  const mark = (id) => {
    if (reached.has(id)) return;
    reached.add(id);
    const node = /** @type {FlowNode} */ (fc.nodes[id]);
    for (const next of outgoing(node)) {
      need(next, id);
      mark(next);
    }
  };
  if (!fc.starts.length) throw new Error('Flowchart: no start nodes');
  for (const s of fc.starts) {
    need(s, 'starts');
    mark(s);
  }
  const unreachable = ids.filter((id) => !reached.has(id));
  if (unreachable.length) throw new Error(`Flowchart: unreachable node(s): ${unreachable.join(', ')}`);
  for (const id of ids) {
    const node = /** @type {FlowNode} */ (fc.nodes[id]);
    if (node.kind === 'question' && node.answers.length < 1) throw new Error(`Flowchart: question "${id}" has no answers`);
  }
}

/** @param {FlowNode} node @returns {string[]} */
function outgoing(node) {
  if (node.kind === 'question') return node.answers.map((a) => a.next);
  if (node.kind === 'reference') return [node.next];
  return [];
}

/**
 * Every position in the click-through is its own step, so a node reached by
 * two routes ("Cough?" from the start and from "See 'Cough'") appears once
 * per route. That gives each step one parent, a fixed "Back" target and the
 * full trail of answers that led to it.
 * @param {Flowchart} fc
 * @returns {Step[]}
 */
export function unroll(fc) {
  validate(fc);
  /** @type {Step} */
  const start = { id: START_ID, parentId: null, node: null, trail: [], choices: [] };
  /** @type {Step[]} */
  const steps = [start];

  /**
   * @param {string} nodeId @param {string} id @param {string} parentId
   * @param {TrailItem[]} trail @param {string[]} seen
   */
  const visit = (nodeId, id, parentId, trail, seen) => {
    if (seen.includes(nodeId)) throw new Error(`Flowchart: loop through "${nodeId}"`);
    const node = /** @type {FlowNode} */ (fc.nodes[nodeId]);
    /** @type {Step} */
    const step = { id, parentId, node, trail, choices: [] };
    steps.push(step);
    const answers =
      node.kind === 'question' ? node.answers : node.kind === 'reference' ? [{ label: null, next: node.next }] : [];
    answers.forEach((a, i) => {
      const childId = `${id}-${i + 1}`;
      const label = a.label ?? /** @type {FlowNode} */ (fc.nodes[a.next]).text;
      step.choices.push({ label, targetId: childId });
      visit(a.next, childId, id, [...trail, { question: node.text, answer: label }], [...seen, nodeId]);
    });
  };

  fc.starts.forEach((s, i) => {
    const id = `sc-${i + 1}`;
    start.choices.push({ label: /** @type {FlowNode} */ (fc.nodes[s]).text, targetId: id });
    visit(s, id, START_ID, [], []);
  });
  return steps;
}

/**
 * One line per root-to-outcome path: the boxes and arrow labels in order,
 * joined by " -> ". A label equal to the box it leads to is written once.
 * @param {TrailItem[]} trail @param {string} outcome
 */
export function pathLine(trail, outcome) {
  const tokens = trail.flatMap((t) => [t.question, t.answer]).concat(outcome);
  return tokens.filter((tok, i) => i === 0 || tok !== tokens[i - 1]).join(' -> ');
}

/** @param {Flowchart} fc @returns {string[]} */
export function paths(fc) {
  return unroll(fc)
    .filter((s) => s.node?.kind === 'outcome')
    .map((s) => pathLine(s.trail, /** @type {FlowNode} */ (s.node).text));
}
