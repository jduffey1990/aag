// Site navigation. Labels come from src/i18n/ui.ts ("page.<key>").
// `path` is each page's URL (without the deploy base) in each language.
// A built page's URL comes from its Markdown file location, and the build
// fails if that disagrees with the path declared here (see src/lib/pages.ts).
// Paths mirror the current site's slugs so old links map one to one.

import type { Lang } from '../i18n/ui';

export interface NavItem {
  key: string;
  path: Record<Lang, string>;
  children?: NavItem[];
}

/** Same slug in both languages, Spanish under /es/. */
function same(path: string): Record<Lang, string> {
  return { en: path, es: path === '/' ? '/es/' : `/es${path}` };
}

export const NAV: NavItem[] = [
  { key: 'home', path: same('/') },
  { key: 'meet-the-team', path: same('/meet-the-team/') },
  {
    key: 'for-patients',
    path: same('/for-patients/'),
    children: [
      { key: 'what-happens-next', path: same('/for-patients/what-happens-next/') },
      { key: 'payments', path: same('/for-patients/payments/') },
      {
        key: 'before-anesthesia-instructions',
        path: {
          en: '/for-patients/before-anesthesia-instructions/',
          es: '/es/for-patients/instrucciones-pre-anestesia/',
        },
      },
      {
        key: 'after-anesthesia-instructions',
        path: {
          en: '/for-patients/after-anesthesia-instructions/',
          es: '/es/for-patients/instrucciones-post-anestesia/',
        },
      },
      {
        key: 'informed-consent',
        path: {
          en: '/for-patients/informed-consent/',
          es: '/es/for-patients/consentimiento-informado-de-anestesia/',
        },
      },
      {
        key: 'faq',
        path: { en: '/for-patients/faq/', es: '/es/for-patients/preguntas-frecuentes/' },
      },
      { key: 'patient-privacy-policy', path: same('/for-patients/patient-privacy-policy/') },
    ],
  },
  {
    key: 'for-professionals',
    path: same('/for-professionals/'),
    children: [
      {
        key: 'anesthesia-request-form-2026',
        path: same('/for-professionals/2026-anesthesia-request-form-for-cases-occurring-in-2026/'),
      },
      {
        key: 'anesthesia-request-form-2027',
        path: same('/for-professionals/2027-anesthesia-request-form/'),
      },
      { key: 'adult-patient-selection', path: same('/for-professionals/adult-patient-selection/') },
      {
        key: 'pediatric-patient-selection',
        path: same('/for-professionals/pediatric-patient-selection/'),
      },
      { key: 'sick-child-flowchart', path: same('/for-professionals/sick-child-flowchart/') },
    ],
  },
  { key: 'contact-us', path: same('/contact-us/') },
];

export function flattenNav(items: NavItem[] = NAV): NavItem[] {
  return items.flatMap((item) => [item, ...flattenNav(item.children ?? [])]);
}
