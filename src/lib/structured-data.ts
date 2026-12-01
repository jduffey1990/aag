// schema.org data for the home page. Built only from src/config/site.ts,
// so it states nothing the practice has not published.
import { PRACTICE } from '../config/site';
import { absoluteUrl } from './url';

/** "720-500-3504" -> "+1-720-500-3504" */
const e164ish = (display: string) => `+1-${display}`;

export function practiceJsonLd(homePath: string, site: URL | undefined): Record<string, unknown> {
  const a = PRACTICE.address;
  return {
    '@context': 'https://schema.org',
    '@type': 'MedicalBusiness',
    name: PRACTICE.name,
    url: absoluteUrl(homePath, site),
    medicalSpecialty: 'https://schema.org/Anesthesia',
    telephone: e164ish(PRACTICE.phone.display),
    faxNumber: e164ish(PRACTICE.fax.display),
    email: PRACTICE.email.display,
    address: {
      '@type': 'PostalAddress',
      streetAddress: `${a.street}, ${a.unit}`,
      addressLocality: a.city,
      addressRegion: a.region,
      postalCode: a.postalCode,
      addressCountry: a.country,
    },
    areaServed: PRACTICE.areasServed.map((name) => ({ '@type': 'Place', name: `${name}, ${a.region}` })),
  };
}
