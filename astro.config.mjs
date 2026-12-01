// @ts-check
import { defineConfig } from 'astro/config';
import { rehypeBaseLinks } from './src/lib/rehype-base-links.mjs';
import { rehypeCapsHeadings } from './src/lib/rehype-caps-headings.mjs';

// The preview is a GitHub Pages project site served under /aag/.
// At launch on the practice's own domain, set `site` to that domain and
// `base` to '/'. Nothing else changes: every internal link and asset goes
// through src/lib/url.ts (templates) or rehypeBaseLinks (Markdown).
const site = 'https://jduffey1990.github.io';
const base = '/aag';

export default defineConfig({
  site,
  base,
  trailingSlash: 'always',
  output: 'static',
  i18n: {
    defaultLocale: 'en',
    locales: ['en', 'es'],
    routing: { prefixDefaultLocale: false },
  },
  markdown: {
    // Medical and legal copy is word for word. SmartyPants would rewrite
    // quotes, dashes and ellipses, so it stays off.
    smartypants: false,
    rehypePlugins: [[rehypeBaseLinks, { base }], rehypeCapsHeadings],
  },
  devToolbar: { enabled: false },
});
