import { existsSync } from 'node:fs';
import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';
import { CURVE_ACTIONS } from './config/links';

// One collection holds every page, English and Spanish.
//   src/content/pages/en/<path>.md  ->  /<path>/
//   src/content/pages/es/<path>.md  ->  /es/<path>/
//   <lang>/index.md                 ->  the home page
// An English page and its Spanish version share the same `key`.
// Rules that span several entries (every key has both languages, URLs match
// src/config/nav.ts) are enforced in src/lib/pages.ts at build time.

// A source is the mirrored text the page was converted from. The carry-over
// check (scripts/check-carryover.mjs) diffs it against the built page.
// .layout.txt files are for reading tables only and are never a source.
const SOURCE_PATTERN =
  /^reference\/(pages\/[^/]+\/content\.md|assets\/pdf-text\/[^/]+\.txt)$/;

const source = z
  .string()
  .regex(SOURCE_PATTERN, 'source must be reference/pages/<slug>/content.md or reference/assets/pdf-text/<name>.txt')
  .refine((p) => !p.endsWith('.layout.txt'), 'a .layout.txt file is never a source; use the plain .txt')
  .refine((p) => existsSync(p), 'source file does not exist');

// A correction to the extracted source text, applied by the carry-over check
// before comparing. Fixes may only move or rejoin text (for example a table
// row label split across lines, or labels the extractor read out of order);
// the check refuses any set of fixes that changes a single character.
const sourceFix = z.object({
  find: z.string().min(1),
  replace: z.string(),
  reason: z.string().min(1),
});

const pages = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/pages' }),
  schema: ({ image }) =>
    z
      .object({
        /** Links the English and Spanish versions of one page. Matches a key in src/config/nav.ts when the page is in the nav. */
        key: z.string().regex(/^[a-z0-9-]+$/),
        lang: z.enum(['en', 'es']),
        /** Page name for <title>. Not shown on the page; the h1 is the first line of the body. */
        title: z.string().min(1).optional(),
        /** Meta description. */
        description: z.string().min(1).optional(),
        /**
         * Spanish only. true = no Spanish source exists: the file has no body
         * and no other fields, and the page shows the English version under a
         * "translation pending" notice.
         */
        translationPending: z.boolean().default(false),
        source: source.optional(),
        /** true = medical or legal copy that must match its source word for word. Required when `source` is set. */
        verbatim: z.boolean().optional(),
        sourceFixes: z.array(sourceFix).default([]),
        /** Original PDF offered as a download, a file name in public/pdfs/. */
        pdf: z
          .string()
          .regex(/^[a-z0-9-]+\.pdf$/, 'pdf must be a lowercase-kebab file name like before-anesthesia.pdf')
          .refine((f) => existsSync(`public/pdfs/${f}`), 'pdf file not found in public/pdfs/')
          .optional(),
        /** Lead image shown above the page body, path relative to the Markdown file. */
        hero: z.object({ src: image(), alt: z.string().min(1) }).optional(),
        // The fields below add page parts that are not source text. The route
        // renders each one outside [data-carryover], so none of them is
        // compared by the carry-over check.
        /**
         * Spanish only. true = the body is a machine translation of the English
         * entry that no native speaker has checked; the page shows a "draft
         * translation" notice. Never for medical or legal copy (CLAUDE.md hard
         * rule 7): src/lib/pages.ts refuses it when the English entry comes
         * from a PDF.
         */
        draftTranslation: z.boolean().optional(),
        /** true = new copy the owner has not approved; the page shows a "Draft copy, pending approval" notice. */
        draft: z.boolean().optional(),
        /** true = list this page's children from src/config/nav.ts as links, in nav order. */
        sectionLinks: z.boolean().optional(),
        /**
         * A YouTube video shown as a play card that links to youtube-nocookie.com
         * in a new tab. Nothing loads from YouTube until the visitor clicks
         * (CLAUDE.md hard rule 3).
         */
        video: z
          .object({
            youtubeId: z.string().regex(/^[A-Za-z0-9_-]{11}$/, 'youtubeId is the 11-character video ID'),
            title: z.string().min(1),
          })
          .optional(),
        /** A Google Map that loads only when the visitor opens it (CLAUDE.md hard rule 3), with an "Open in Google Maps" link to the practice address. */
        map: z
          .object({
            /** Search query, as the current site's map uses it. */
            query: z.string().min(1),
            /** "lat,lng" the map centers on. */
            center: z.string().regex(/^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/, 'center is "lat,lng"'),
            zoom: z.number().int().min(1).max(21),
          })
          .optional(),
        /** A Curve link from CURVE_ACTIONS in src/config/links.ts, shown as a button (disabled until live). */
        curveAction: z.enum(Object.keys(CURVE_ACTIONS) as [keyof typeof CURVE_ACTIONS]).optional(),
      })
      .superRefine((d, ctx) => {
        const fail = (message: string) => ctx.addIssue({ code: z.ZodIssueCode.custom, message });
        if (d.translationPending) {
          if (d.lang !== 'es') fail('translationPending is only for Spanish entries');
          if (d.title || d.description || d.source || d.pdf || d.hero || d.verbatim !== undefined || d.sourceFixes.length) {
            fail('a translationPending entry declares only key, lang and translationPending; everything else comes from the English entry');
          }
          if (d.draftTranslation !== undefined) fail('a page is either translationPending or a draftTranslation, not both');
          if (d.draft !== undefined || d.sectionLinks !== undefined || d.video || d.map || d.curveAction) {
            fail('a translationPending entry takes draft, sectionLinks, video, map and curveAction from the English entry');
          }
          return;
        }
        if (d.draftTranslation !== undefined && d.lang !== 'es') fail('draftTranslation is only for Spanish entries');
        if (d.draftTranslation && d.source) fail('a draftTranslation has no source; it is translated from the English entry');
        if (!d.title) fail('title is required');
        if (!d.description) fail('description is required');
        if (d.source && d.verbatim === undefined) fail('verbatim (true or false) is required when source is set');
        if (!d.source && (d.verbatim !== undefined || d.sourceFixes.length)) {
          fail('verbatim and sourceFixes need a source');
        }
      }),
});

export const collections = { pages };
