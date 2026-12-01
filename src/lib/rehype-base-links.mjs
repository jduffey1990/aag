// Prefixes site-root links in Markdown ("/contact-us/") with the deploy base,
// so page bodies follow the same rule as src/lib/url.ts. Astro already
// handles images in Markdown. Relative and external links are left alone.

/** @param {{ base: string }} options */
export function rehypeBaseLinks({ base }) {
  const prefix = base.replace(/\/+$/, '');
  /** @param {any} node */
  const visit = (node) => {
    if (node.type === 'element' && node.tagName === 'a') {
      const href = node.properties?.href;
      if (typeof href === 'string' && href.startsWith('/') && !href.startsWith('//')) {
        node.properties.href = `${prefix}${href}`;
      }
    }
    node.children?.forEach(visit);
  };
  return visit;
}
