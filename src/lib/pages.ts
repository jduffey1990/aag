// Turns the `pages` collection into routes, and enforces the rules that span
// several entries. Every rule here fails the build with a message that names
// the file to fix.

import { getCollection, type CollectionEntry } from 'astro:content';
import { NAV, flattenNav, type NavItem } from '../config/nav';
import { pageLabel, type Lang } from '../i18n/ui';
import { url } from './url';

export type PageEntry = CollectionEntry<'pages'>;

const CONTENT_ROOT = 'src/content/pages/';

/** A page as rendered at one URL. */
export interface ResolvedPage {
  key: string;
  lang: Lang;
  /** URL path without the deploy base, e.g. "/es/for-patients/faq/". */
  path: string;
  /** The same page in the other language. */
  alternatePath: string;
  /** The entry whose body is shown. The English entry when translation is pending. */
  content: PageEntry;
  /** Language of the body shown, which differs from `lang` when translation is pending. */
  contentLang: Lang;
  translationPending: boolean;
  title: string;
  description: string;
}

/** URL path of an entry, from its file location. */
export function pathOf(entry: PageEntry): string {
  const file = entry.filePath;
  if (!file || !file.startsWith(CONTENT_ROOT) || !file.endsWith('.md')) {
    throw new Error(`Page "${entry.id}" must be a .md file under ${CONTENT_ROOT}`);
  }
  const [folder, ...rest] = file.slice(CONTENT_ROOT.length, -'.md'.length).split('/');
  if (folder !== entry.data.lang) {
    throw new Error(`${file}: file is under ${folder}/ but frontmatter says lang: ${entry.data.lang}`);
  }
  const slug = rest.join('/');
  if (slug.endsWith('/index')) {
    throw new Error(`${file}: name the file after its slug (for-patients.md), not for-patients/index.md`);
  }
  const prefix = folder === 'es' ? '/es' : '';
  return slug === 'index' ? `${prefix}/` : `${prefix}/${slug}/`;
}

interface Site {
  pages: ResolvedPage[];
}

let cached: Promise<Site> | undefined;

/** All pages in both languages, validated. Cached for the build. */
export function getSite(): Promise<Site> {
  cached ??= loadSite();
  return cached;
}

async function loadSite(): Promise<Site> {
  const entries = await getCollection('pages');
  const byKey = new Map<string, Partial<Record<Lang, PageEntry>>>();
  const seenPaths = new Map<string, string>();

  for (const entry of entries) {
    const { key, lang } = entry.data;
    const pair = byKey.get(key) ?? {};
    if (pair[lang]) {
      throw new Error(`Two ${lang} pages share key "${key}": ${pair[lang]!.filePath} and ${entry.filePath}`);
    }
    pair[lang] = entry;
    byKey.set(key, pair);

    const path = pathOf(entry);
    if (seenPaths.has(path)) throw new Error(`${entry.filePath} and ${seenPaths.get(path)} both map to ${path}`);
    seenPaths.set(path, entry.filePath!);

    const hasBody = (entry.body ?? '').trim().length > 0;
    if (entry.data.translationPending && hasBody) {
      throw new Error(`${entry.filePath}: a translationPending page has no body; the English body is shown`);
    }
    if (!entry.data.translationPending && !hasBody) {
      throw new Error(`${entry.filePath}: page body is empty`);
    }
  }

  const navByKey = new Map(flattenNav().map((item) => [item.key, item]));
  const pages: ResolvedPage[] = [];

  for (const [key, pair] of byKey) {
    const { en, es } = pair;
    if (!en) throw new Error(`Key "${key}" has a Spanish page (${es!.filePath}) but no English page`);
    if (!es) {
      throw new Error(
        `Key "${key}" (${en.filePath}) has no Spanish page. Add src/content/pages/es/... with ` +
          '`translationPending: true` if no Spanish source exists.',
      );
    }
    const nav = navByKey.get(key);
    for (const entry of [en, es]) {
      if (nav && nav.path[entry.data.lang] !== pathOf(entry)) {
        throw new Error(
          `${entry.filePath} builds ${pathOf(entry)} but src/config/nav.ts says ${nav.path[entry.data.lang]}`,
        );
      }
    }

    // Hard rule 7: medical and legal copy is never machine-translated. All of
    // it comes from the practice's PDFs, so a PDF-sourced English page may
    // only pair with the practice's own Spanish text or a pending page.
    if (es.data.draftTranslation && (en.data.pdf || en.data.source?.startsWith('reference/assets/pdf-text/'))) {
      throw new Error(
        `${es.filePath}: draftTranslation is not allowed here. ${en.filePath} is medical or legal copy ` +
          'from a PDF, which is never machine-translated. Use `translationPending: true`.',
      );
    }

    const pending = es.data.translationPending;
    // Schema guarantees title/description on every entry that is not pending.
    pages.push(
      {
        key,
        lang: 'en',
        path: pathOf(en),
        alternatePath: pathOf(es),
        content: en,
        contentLang: 'en',
        translationPending: false,
        title: en.data.title!,
        description: en.data.description!,
      },
      {
        key,
        lang: 'es',
        path: pathOf(es),
        alternatePath: pathOf(en),
        content: pending ? en : es,
        contentLang: pending ? 'en' : 'es',
        translationPending: pending,
        title: (pending ? en : es).data.title!,
        description: (pending ? en : es).data.description!,
      },
    );
  }

  return { pages };
}

/** Rendered headings must contain exactly one h1, and it must come first. */
export function assertSingleLeadingH1(
  page: ResolvedPage,
  headings: { depth: number; text: string }[],
): void {
  const h1s = headings.filter((h) => h.depth === 1);
  if (h1s.length !== 1 || headings[0]?.depth !== 1) {
    throw new Error(
      `${page.content.filePath}: the body must start with exactly one "# " heading (found ${h1s.length})`,
    );
  }
}

export interface Crumb {
  label: string;
  path: string;
}

/**
 * Ancestors of a path from the nav tree, Home first. Uses the longest nav
 * paths that are a prefix of this one, so pages outside the nav (team
 * profiles) still get their section as a parent.
 */
export function breadcrumbsFor(path: string, lang: Lang): Crumb[] {
  const home = NAV[0]!;
  if (path === home.path[lang]) return [];
  const ancestors = flattenNav()
    .filter((item: NavItem) => item !== home && path !== item.path[lang] && path.startsWith(item.path[lang]))
    .sort((a, b) => a.path[lang].length - b.path[lang].length);
  return [home, ...ancestors].map((item) => ({ label: pageLabel(lang, item.key), path: item.path[lang] }));
}

/**
 * Points the internal links of a rendered Markdown body at the Spanish URL of
 * the same page, so a Spanish visitor on a translation-pending page (whose
 * body is the English entry) stays under /es/. Driven by the built pages: an
 * href that is not the English path of a page with a Spanish counterpart
 * (external, asset, already Spanish) is left alone. Query and hash are kept.
 * Markdown is compiled once per entry, so this has to run per route at render
 * time; the `components` prop does not apply to plain .md.
 */
export async function localizeLinks(html: string): Promise<string> {
  const { pages } = await getSite();
  const spanishByEnglish = new Map<string, string>();
  for (const en of pages.filter((p) => p.lang === 'en')) {
    const es = pages.find((p) => p.lang === 'es' && p.key === en.key);
    if (es) spanishByEnglish.set(url(en.path), url(es.path));
  }
  return html.replace(/(<a\b[^>]*?\shref=")([^"]*)(")/g, (match, open: string, href: string, close: string) => {
    const [path = '', rest = ''] = href.split(/(?=[?#])/);
    const spanish = spanishByEnglish.get(path);
    return spanish ? `${open}${spanish}${rest}${close}` : match;
  });
}
