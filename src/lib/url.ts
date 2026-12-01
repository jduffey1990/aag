// The one place that knows about the deploy sub-path.
// Astro's `base` (astro.config.mjs) is exposed as import.meta.env.BASE_URL.
// Every internal href and public asset path goes through url(), so dropping
// `base` at launch needs no other change.

const BASE = import.meta.env.BASE_URL.replace(/\/+$/, '');

/** Prefix a site-root path ("/for-patients/", "/pdfs/x.pdf") with the deploy base. */
export function url(path: string): string {
  if (!path.startsWith('/')) {
    throw new Error(`url() expects a site-root path starting with "/", got "${path}"`);
  }
  return `${BASE}${path}`;
}

/** Absolute URL (for structured data), built from `site` plus url(). */
export function absoluteUrl(path: string, site: URL | undefined): string {
  if (!site) throw new Error('astro.config `site` must be set to build absolute URLs');
  return new URL(url(path), site).href;
}
