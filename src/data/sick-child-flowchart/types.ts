// Shape of the Sick Child Flowchart (src/data/sick-child-flowchart/flowchart.mjs).
// One node per box in the PDF. Every string is the PDF's own text.

export interface Answer {
  /**
   * The arrow's label in the PDF ("Yes", "No"), or the text of the box the
   * arrow comes from when the PDF draws the choices as boxes ("Dry cough").
   * null = the PDF's arrow has no label; the choice is shown as the text of
   * the box it leads to.
   */
  label: string | null;
  /** Node id the arrow leads to. */
  next: string;
}

export interface QuestionNode {
  kind: 'question';
  text: string;
  /** Small print the PDF prints under this box. */
  footnote?: string;
  answers: Answer[];
}

export interface OutcomeNode {
  kind: 'outcome';
  text: string;
  /** reschedule = red box in the PDF, keep = green box. */
  tone: 'reschedule' | 'keep';
  footnote?: string;
}

/** A box that sends the reader to another part of the chart ("See 'Cough'"). */
export interface ReferenceNode {
  kind: 'reference';
  text: string;
  next: string;
}

export type FlowNode = QuestionNode | OutcomeNode | ReferenceNode;

export interface Flowchart {
  /** The PDF's top-level boxes, left to right. Each starts its own tree. */
  starts: string[];
  nodes: Record<string, FlowNode>;
}
