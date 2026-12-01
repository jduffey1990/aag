# Reference mirror

This folder is a local copy of the public Google Sites site at https://sites.google.com/altitudeanesthesia.com/home.
It is reference material for building the replacement site and is never shipped.
Agents read this folder instead of fetching the live site.

## Contents

- `pages/<slug>/raw.html` is the HTML exactly as served.
- `pages/<slug>/content.md` is a verbatim text extract of the page body (nav, chrome and scripts removed).
- `assets/images/` holds every image referenced by the site, at the highest resolution available.
- `assets/pdfs/` holds every Google Drive PDF embedded or linked on the site.
- `manifest.json` lists every saved file with source URL, local path, fetch date, sha256, size and content type.

## Notes

- Several pages (instructions, consent, FAQ, request forms) contain only an embedded Drive PDF, so their text lives in the PDF under `assets/pdfs/`.
- Slugs are the URL path after `/home/` with `/` replaced by `__`.
- The page is the source of truth; `content.md` is a convenience extract.

## Re-run

```
node scripts/mirror.mjs
```

The script wipes and rebuilds this folder.
It makes sequential requests about one second apart and needs Node 20 or newer with no npm packages.

Last fetched: 2026-11-30T21:24:28.977Z
