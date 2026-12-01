// Marks headings whose source text is entirely upper case with the class
// "is-caps", so the stylesheet can set them as small, letter-spaced labels.
// The practice's PDFs use capitals for titles and row labels; that text is
// carried over word for word, so the softening is done in CSS and the text
// itself is never changed.

const HEADINGS = new Set(['h1', 'h2', 'h3']);

/** @param {any} node @returns {string} */
const textOf = (node) =>
  node.type === 'text' ? node.value : (node.children ?? []).map(textOf).join('');

export function rehypeCapsHeadings() {
  /** @param {any} node */
  const visit = (node) => {
    if (node.type === 'element' && HEADINGS.has(node.tagName)) {
      const text = textOf(node);
      const hasLetters = text.toLowerCase() !== text.toUpperCase();
      if (hasLetters && text === text.toUpperCase()) {
        const existing = node.properties?.className ?? [];
        node.properties = { ...node.properties, className: [...existing, 'is-caps'] };
      }
    }
    node.children?.forEach(visit);
  };
  return visit;
}
