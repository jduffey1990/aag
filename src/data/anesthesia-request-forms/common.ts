// Pages 1 and 2 of the anesthesia request form PDFs: the request itself and
// "Patient General Information". These two pages are identical in the 2026
// and 2027 PDFs apart from page 1's title, which lives in each page's
// Markdown h1 (checked by rendering both PDFs and diffing the pixels), so
// they are written once here. Pages 3 and 4, the financial agreement, differ
// by year and are written out in full in each year's file.

import type { Block, Conditions, FormSection, Lang } from './types';

/** Page 1: the case request. */
export const REQUEST_SECTION: FormSection = {
  id: 'request',
  part: 'office',
  blocks: [
    { type: 'field', field: { id: 'office', label: ['Name of Office'] } },
    { type: 'field', field: { id: 'doctor', label: ['Treating Doctor'] } },
    { type: 'field', field: { id: 'treatment-plan', label: ['Treatment Plan'] } },
    { type: 'field', field: { id: 'duration', label: ['Estimated Duration'] } },
    {
      type: 'choices',
      id: 'patient',
      legend: ['Patient Name / Sex'],
      field: { id: 'patient-name', context: ['patient-legend'] },
      options: ['M', 'F'],
    },
    { type: 'field', field: { id: 'dob', label: ['DOB'] } },
    { type: 'field', field: { id: 'patient-phone', kind: 'tel', label: ['Patient Phone Number'] } },
    { type: 'field', field: { id: 'patient-email', kind: 'email', label: ['Patient Email'] } },
    {
      type: 'choices',
      id: 'payer',
      legend: ['Payer Type (circle)'],
      options: ['Self Pay', 'CHP+', 'Medicaid', 'Other (explain below)'],
    },
    { type: 'field', field: { id: 'medicaid-number', label: ['Medicaid # (if applicable)'] } },
    { type: 'field', field: { id: 'other-info', label: ['Other Info (if applicable)'] } },
    {
      type: 'lines',
      lines: [
        ['Email/Fax Requests to:'],
        ['Email - ', { text: 'info@altitudeanesthesia.com', href: 'mailto:info@altitudeanesthesia.com' }],
        ['Fax - 720 548 6729'],
      ],
    },
  ],
};

function conditions(
  id: string,
  heading: string,
  rows: string[],
  explanationLabel?: string,
): Conditions {
  const rowIds = rows.map((label, i) => ({ id: `${id}-${i + 1}`, label }));
  const last = rowIds[rowIds.length - 1]!.id;
  return {
    type: 'conditions',
    id,
    heading,
    columns: ['NO', 'YES'],
    rows: rowIds,
    explanation: explanationLabel
      ? { id: `${id}-explanation`, label: explanationLabel, context: [last] }
      : // Only the first group prints "EXPLANATION / DETAILS"; the other groups'
        // blanks are named by their last row and that heading.
        { id: `${id}-explanation`, context: [last, 'heart-explanation-label'] },
  };
}

/** Page 2: Patient General Information. */
export const GENERAL_INFO_SECTION: FormSection = {
  id: 'general-information',
  part: 'patient',
  blocks: [
    { type: 'heading', level: 2, text: ['Patient General Information'] },
    {
      type: 'row',
      label: { id: 'height-label', text: 'Height:' },
      fields: [
        { id: 'height-feet', labelAfter: 'feet', width: 'narrow', context: ['height-label'] },
        { id: 'height-inches', labelAfter: 'inches', width: 'narrow', context: ['height-label'] },
      ],
    },
    { type: 'row', fields: [{ id: 'weight', label: ['Weight:'], labelAfter: 'lbs.', width: 'narrow' }] },
    {
      type: 'row',
      fields: [
        { id: 'primary-physician', label: ['Primary Physician:'] },
        { id: 'primary-phone', kind: 'tel', label: ['Phone:'], context: ['primary-physician-label'] },
      ],
    },
    { type: 'field', field: { id: 'primary-practice', label: ['Practice Name:'], context: ['primary-physician-label'] } },
    {
      type: 'row',
      fields: [
        { id: 'specialist-physician', label: ['Specialist Physician:'] },
        { id: 'specialty', label: ['Specialty:'], context: ['specialist-physician-label'] },
      ],
    },
    {
      type: 'row',
      fields: [
        { id: 'specialist-practice', label: ['Practice Name:'], context: ['specialist-physician-label'] },
        { id: 'specialist-phone', kind: 'tel', label: ['Phone:'], context: ['specialist-physician-label'] },
      ],
    },
    {
      type: 'choices',
      id: 'allergies',
      legend: ['1. Do you have any allergies to drugs, food, or latex?'],
      options: ['NO', 'YES'],
    },
    { type: 'field', field: { id: 'allergy-type', label: ['Type of allergy:'] } },
    {
      type: 'field',
      field: {
        id: 'medications',
        kind: 'textarea',
        rows: 3,
        label: ['2. List all medications and supplements you currently take'],
      },
    },
    { type: 'choices', id: 'surgery', legend: ['3. Have you ever had surgery?'], options: ['NO', 'YES'] },
    {
      type: 'field',
      field: { id: 'surgery-explain', kind: 'textarea', rows: 3, label: ['(explain)'], context: ['surgery-legend'] },
    },
    {
      type: 'paragraph',
      text: [
        {
          text: 'Have you ever been treated for, or diagnosed with, any of the following conditions?',
          strong: true,
          em: true,
        },
      ],
    },
    conditions(
      'heart',
      'Heart Diseases',
      ['Heart attack/angina', 'High blood pressure', 'Irregular heart beat', 'Congenital heart defect', 'Other heart problem'],
      'EXPLANATION / DETAILS',
    ),
    conditions('lung', 'Lung Diseases', ['Asthma', 'COPD', 'Obstructive sleep apnea', 'Other lung problem']),
    conditions('other', 'Other Conditions', [
      'Diabetes',
      'Kidney disease',
      'Liver disease',
      'Stroke',
      'GERD/ulcer',
      'Seizure disorder',
      'Psychiatric condition',
      'Genetic syndrome',
      'Bleeding disorder/Anemia',
    ]),
    { type: 'field', field: { id: 'other-conditions', label: ['Please list any other medical conditions:'] } },
  ],
};

/**
 * The "Initial Here" blank the financial agreement prints beside a section.
 * The label is English on both the English and the Spanish page of the PDF.
 */
export function initialHere(id: string, sectionHeadingId: string, sectionLang: Lang = 'en'): Block {
  return {
    type: 'field',
    field: {
      id,
      label: [sectionLang === 'en' ? 'Initial Here' : { text: 'Initial Here', lang: 'en' }],
      width: 'narrow',
      context: [sectionHeadingId],
    },
  };
}

/** The signature and date blanks at the end of each financial agreement page. */
export function signatureRow(prefix: string, signatureLabel: string, dateLabel: string): Block {
  return {
    type: 'row',
    fields: [
      { id: `${prefix}-signature`, label: [signatureLabel] },
      { id: `${prefix}-date`, label: [dateLabel], width: 'narrow' },
    ],
  };
}
