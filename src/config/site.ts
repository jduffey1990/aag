// Practice facts, from CLAUDE.md "Practice facts". Do not add facts that are
// not confirmed there or in reference/.
export const PRACTICE = {
  name: 'Altitude Anesthesia Group',
  address: {
    street: '5600 W. 44th Ave',
    unit: 'Suite 200',
    city: 'Denver',
    region: 'CO',
    postalCode: '80212',
    country: 'US',
  },
  phone: { display: '720-500-3504', href: 'tel:+17205003504' },
  fax: { display: '720-548-6729' },
  email: { display: 'info@altitudeanesthesia.com', href: 'mailto:info@altitudeanesthesia.com' },
  areasServed: ['Denver metro', 'Boulder', 'Golden', 'Colorado Springs', 'Fort Collins', 'Aurora'],
} as const;
