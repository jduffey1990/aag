// Every UI string on the site: navigation, buttons, notices, labels.
// Page copy never lives here; it lives in src/content/pages/.

export const LANGS = ['en', 'es'] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = 'en';

/** Each language's own name, used by the language switcher. */
export const LANG_NAMES: Record<Lang, string> = { en: 'English', es: 'Español' };

const en = {
  'site.skipLink': 'Skip to main content',
  'site.homeLink': 'Altitude Anesthesia Group, home page',
  'site.call': 'Call',
  'nav.main': 'Main',
  'nav.menu': 'Menu',
  'nav.breadcrumb': 'Breadcrumb',
  'nav.quickLinks': 'Quick links',
  'footer.phone': 'Phone',
  'footer.fax': 'Fax',
  'footer.email': 'Email',
  'pdf.download': 'Download the original PDF',
  'notice.translationPending.title': 'Translation pending',
  'notice.translationPending.body':
    'This page is not yet available in Spanish. The English text is shown below.',

  // Page names, used in navigation, breadcrumbs and buttons.
  'page.home': 'Home',
  'page.meet-the-team': 'Meet the Team',
  'page.for-patients': 'For Patients',
  'page.what-happens-next': 'What happens next',
  'page.payments': 'Payments',
  'page.before-anesthesia-instructions': 'Before Anesthesia Instructions',
  'page.after-anesthesia-instructions': 'After Anesthesia Instructions',
  'page.informed-consent': 'Informed Consent',
  'page.faq': 'FAQ',
  'page.patient-privacy-policy': 'Patient Privacy Policy',
  'page.for-professionals': 'For Professionals',
  'page.anesthesia-request-form-2026': '2026 Anesthesia Request Form',
  'page.anesthesia-request-form-2027': '2027 Anesthesia Request Form',
  'page.adult-patient-selection': 'Adult Patient Selection',
  'page.pediatric-patient-selection': 'Pediatric Patient Selection',
  'page.sick-child-flowchart': 'Sick Child Flowchart',
  'page.contact-us': 'Contact Us',
} as const;

export type UiKey = keyof typeof en;

// NATIVE-SPEAKER REVIEW PENDING (CLAUDE.md hard rule 7).
// Every Spanish string below is a draft translation of a navigation or
// button label and must be checked by a native speaker before launch,
// except the four marked "SOURCE", which are the practice's own Spanish page
// names from the current site.
const es: Record<UiKey, string> = {
  'site.skipLink': 'Saltar al contenido principal',
  'site.homeLink': 'Altitude Anesthesia Group, página de inicio',
  'site.call': 'Llamar',
  'nav.main': 'Principal',
  'nav.menu': 'Menú',
  'nav.breadcrumb': 'Ruta de navegación',
  'nav.quickLinks': 'Enlaces rápidos',
  'footer.phone': 'Teléfono',
  'footer.fax': 'Fax',
  'footer.email': 'Correo electrónico',
  'pdf.download': 'Descargar el PDF original',
  'notice.translationPending.title': 'Traducción pendiente',
  'notice.translationPending.body':
    'Esta página aún no está disponible en español. A continuación se muestra el texto en inglés.',

  'page.home': 'Inicio',
  'page.meet-the-team': 'Nuestro equipo',
  'page.for-patients': 'Para pacientes',
  'page.what-happens-next': 'Qué sigue',
  'page.payments': 'Pagos',
  'page.before-anesthesia-instructions': 'Instrucciones Pre Anestesia', // SOURCE
  'page.after-anesthesia-instructions': 'Instrucciones Post Anestesia', // SOURCE
  'page.informed-consent': 'Consentimiento Informado De Anestesia', // SOURCE
  'page.faq': 'Preguntas Frecuentes', // SOURCE
  'page.patient-privacy-policy': 'Política de privacidad del paciente',
  'page.for-professionals': 'Para profesionales',
  'page.anesthesia-request-form-2026': 'Formulario de solicitud de anestesia 2026',
  'page.anesthesia-request-form-2027': 'Formulario de solicitud de anestesia 2027',
  'page.adult-patient-selection': 'Selección de pacientes adultos',
  'page.pediatric-patient-selection': 'Selección de pacientes pediátricos',
  'page.sick-child-flowchart': 'Diagrama de flujo para niños enfermos',
  'page.contact-us': 'Contáctenos',
};

const DICT: Record<Lang, Record<UiKey, string>> = { en, es };

export function t(lang: Lang, key: UiKey): string {
  return DICT[lang][key];
}

/** Label for a page key, e.g. pageLabel('es', 'faq'). Throws on an unknown key. */
export function pageLabel(lang: Lang, pageKey: string): string {
  const key = `page.${pageKey}`;
  if (!(key in en)) throw new Error(`No UI label "${key}" in src/i18n/ui.ts`);
  return DICT[lang][key as UiKey];
}

export function otherLang(lang: Lang): Lang {
  return lang === 'en' ? 'es' : 'en';
}
