// Shape of an anesthesia request form screen (src/components/RequestForm.astro).
// Each form is transcribed in order from its PDF; every visible string is
// the PDF's own text. Ids only need to be unique within one form.

export type Lang = 'en' | 'es';

/** A run of text. Formatting mirrors the PDF (bold, italic, underlined headings). */
export type Inline =
  | string
  | { text: string; strong?: true; em?: true; href?: string; lang?: Lang; id?: string };

export interface Field {
  id: string;
  /** Visible label before the input. */
  label?: Inline[];
  /** Visible label after the input, where the PDF prints it after the blank ("___ feet"). */
  labelAfter?: string;
  /** Default text. */
  kind?: 'text' | 'tel' | 'email' | 'textarea';
  /** Lines for a textarea, from the number of blank lines in the PDF. */
  rows?: number;
  /** narrow = a short blank in the PDF (inches, initials, date). */
  width?: 'narrow' | 'full';
  /**
   * Ids of other visible text that names this input together with its own
   * label, e.g. the condition row and column for a NO/YES box, or the
   * section heading for "Initial Here". Builds aria-labelledby; adds no text.
   */
  context?: string[];
}

/** A group of tick boxes (the PDF's "circle" or NO/YES choices). */
export interface Choices {
  type: 'choices';
  id: string;
  legend: Inline[];
  /** A text input inside the same group, before the boxes ("Patient Name / Sex"). */
  field?: Field;
  options: string[];
}

/** One "Heart Diseases / NO / YES" block of the conditions table. */
export interface Conditions {
  type: 'conditions';
  id: string;
  heading: string;
  columns: [string, string];
  rows: { id: string; label: string }[];
  /** The blank the PDF prints beside the group's last row. */
  explanation: { id: string; label?: string; context: string[] };
}

export type Block =
  | { type: 'heading'; level: 2 | 3; id?: string; text: Inline[] }
  | { type: 'paragraph'; text: Inline[] }
  /** Short lines that belong together, one per line (the email/fax note). */
  | { type: 'lines'; lines: Inline[][] }
  /** Numbered list; each item is one or more lines. */
  | { type: 'list'; items: Inline[][][] }
  /** Fee schedule: a term and the price under it. */
  | { type: 'fees'; rows: { term: string; value: string }[] }
  | { type: 'field'; field: Field }
  /** Inputs that sit on one line in the PDF ("Height: ___ feet ___ inches"). */
  | { type: 'row'; label?: { id: string; text: string }; fields: Field[] }
  | Choices
  | Conditions;

/**
 * Who fills in a section. office = page 1 of the PDF, filled in by the
 * referring dental office; patient = pages 2 to 4, addressed to the patient.
 * The form screen shows each part under its own heading.
 */
export type FormPart = 'office' | 'patient';

export interface FormSection {
  id: string;
  part: FormPart;
  /** Set when the section is not in the page's language (the Spanish financial agreement). */
  lang?: Lang;
  blocks: Block[];
}

export interface RequestFormData {
  /** The <form> element's id; the disabled submit button points at it. */
  id: string;
  sections: FormSection[];
}
