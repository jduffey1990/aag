// @ts-check
// The Sick Child Flowchart, transcribed box by box from the rendered PDF
// (reference/assets/pdfs/Sick Child Flowchart.pdf). This file is the one
// copy of the tree: the click-through, the text version and the path list
// (scripts/flowchart-paths.mjs) are all generated from it, and
// scripts/check-flowchart.mjs walks the built page against it.
//
// Clinical guidance: every string is the PDF's text, word for word. Change
// it only to match the PDF. Plain .mjs (typed with JSDoc) so the Node check
// scripts can import it without a build step.

/** @type {import('./types').Flowchart} */
export const FLOWCHART = {
  starts: ['cough', 'fever', 'vomiting', 'runny-nose'],
  nodes: {
    // ----- Cough? -----
    // The two arrows out of "Cough?" have no labels; they lead to the boxes
    // "Productive w/ mucus..." and "Dry cough", which act as the answers.
    cough: {
      kind: 'question',
      text: 'Cough?',
      answers: [
        { label: 'Productive w/ mucus i.e. “wet cough”', next: 'cough-productive-rs' },
        { label: 'Dry cough', next: 'coughing-fits' },
      ],
    },
    'cough-productive-rs': { kind: 'outcome', tone: 'reschedule', text: 'R/S ≥ 2 weeks' },
    'coughing-fits': {
      kind: 'question',
      text: 'Is pt having coughing fits? *',
      footnote: '*coughing frequently or experiencing shortness of breath',
      answers: [
        { label: 'Yes', next: 'coughing-fits-yes-rs' },
        { label: 'No', next: 'coughing-fits-no-keep' },
      ],
    },
    'coughing-fits-yes-rs': { kind: 'outcome', tone: 'reschedule', text: 'R/S ≥ 2 weeks' },
    'coughing-fits-no-keep': { kind: 'outcome', tone: 'keep', text: 'Keep appt. evaluate in person' },

    // ----- Fever ≥ 101° F? -----
    fever: {
      kind: 'question',
      text: 'Fever ≥ 101° F?',
      answers: [
        { label: 'Yes', next: 'fever-yes-rs' },
        { label: 'No', next: 'other-symptoms' },
      ],
    },
    'fever-yes-rs': { kind: 'outcome', tone: 'reschedule', text: 'R/S ≥ 2 weeks' },
    'other-symptoms': {
      kind: 'question',
      text: 'Does child have other symptoms? (e.g. decreased energy levels)',
      answers: [
        { label: 'Yes', next: 'other-symptoms-yes-rs' },
        { label: 'No', next: 'other-symptoms-no-keep' },
      ],
    },
    'other-symptoms-yes-rs': { kind: 'outcome', tone: 'reschedule', text: 'R/S ≥ 2 weeks' },
    'other-symptoms-no-keep': { kind: 'outcome', tone: 'keep', text: 'Keep appt. evaluate in person' },

    // ----- Vomiting / diarrhea in last 4 days? -----
    vomiting: {
      kind: 'question',
      text: 'Vomiting / diarrhea in last 4 days?',
      answers: [
        { label: 'Yes', next: 'isolated-incident' },
        { label: 'No', next: 'vomiting-no-keep' },
      ],
    },
    'vomiting-no-keep': { kind: 'outcome', tone: 'keep', text: 'Keep appt. evaluate in person' },
    'isolated-incident': {
      kind: 'question',
      text: 'Isolated incident? (e.g. food poisoning)',
      answers: [
        { label: 'Yes', next: 'isolated-yes-keep' },
        { label: 'No', next: 'isolated-no-rs' },
      ],
    },
    // The footnote is printed directly under this box; the box itself has no
    // asterisk.
    'isolated-yes-keep': {
      kind: 'outcome',
      tone: 'keep',
      text: 'Keep appt. evaluate in person',
      footnote: '*If symptoms not occurring day of appointment',
    },
    'isolated-no-rs': { kind: 'outcome', tone: 'reschedule', text: 'R/S ≥ 2 weeks' },

    // ----- Runny Nose? -----
    // The two arrows out of "Runny Nose?" have no labels; they lead to two
    // question boxes side by side. The PDF does not say whether to ask one
    // or both.
    'runny-nose': {
      kind: 'question',
      text: 'Runny Nose?',
      answers: [
        { label: null, next: 'runny-nose-fever' },
        { label: null, next: 'runny-nose-cough' },
      ],
    },
    'runny-nose-fever': {
      kind: 'question',
      text: 'Runny nose with fever ≥ 101° F?',
      answers: [
        { label: 'Yes', next: 'runny-nose-fever-yes-rs' },
        { label: 'No', next: 'runny-nose-fever-no-keep' },
      ],
    },
    'runny-nose-fever-yes-rs': { kind: 'outcome', tone: 'reschedule', text: 'R/S ≥ 2 weeks' },
    'runny-nose-fever-no-keep': { kind: 'outcome', tone: 'keep', text: 'Keep appt. evaluate in person' },
    'runny-nose-cough': {
      kind: 'question',
      text: 'Runny nose with cough?',
      answers: [
        { label: 'Yes', next: 'see-cough' },
        { label: 'No', next: 'runny-nose-cough-no-keep' },
      ],
    },
    'see-cough': { kind: 'reference', text: 'See ‘Cough’', next: 'cough' },
    'runny-nose-cough-no-keep': { kind: 'outcome', tone: 'keep', text: 'Keep appt. evaluate in person' },
  },
};
