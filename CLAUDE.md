# Altitude Anesthesia Group website (prototype)

Demo prototype of a replacement website for Altitude Anesthesia Group, a dental anesthesiology practice in Denver, CO.
Built by Fox Dog Software Development, LLC.
The client has not approved anything yet.
This repo exists to show the partners a working preview.

Current site (source of all content): https://sites.google.com/altitudeanesthesia.com/home

## Who the site is for

- **Patients and parents.**
  Many patients are children.
  Readers are often anxious and on a phone.
  They need: what happens next, instructions, forms, payment.
- **Referring dentists.**
  They need: who the group treats, how to request a case, what their office must provide.

The practice travels to dental offices.
It does not have its own clinic for patients to visit.

## Stack

- Astro, static output.
  No client-side JavaScript unless a component needs it.
  One component needs it so far: the Contact Us map, whose small inline script creates the map only when the visitor opens it.
- Content as Markdown in content collections, so it stays portable if the client later chooses WordPress.
- Two languages, English and Spanish, as proper i18n routes (`/` and `/es/`).
- Deploy the preview on GitHub Pages.
  The preview is a project site served under a sub-path, so set Astro's `site` and `base` in one place and build every internal link from `base`.
  The sub-path goes away at launch.
- Every preview page carries a `noindex` robots meta tag so the preview does not compete with the live site in search.
- Astro 5.18.2 on Node 20.19 or later.
  Before launch, move to Node 22.23.4 or later and Astro 7.4.7 or later, which clears the `npm audit` advisories.
- Commands: `npm run dev`, `npm run build`, `npm run preview` (serves http://localhost:4321/aag/), `npm run check` (types).
- After a build: `npm run check:carryover` (word-for-word check against the source text) and `npm run check:links` (add `--allow-missing-pages` via `node scripts/check-links.mjs` while pages are still unbuilt).
- One Markdown file per page per language in `src/content/pages/<lang>/<path>.md`, where `<path>` matches the page's entry in `src/config/nav.ts`.
  The body starts with the source's own title as its single `#` heading.

## Orchestration

- Fable or Opus acts as the orchestrator for this project.
- The orchestrator delegates page-level work to subagents and may be limited to set-up and tear-down.
- Sonnet agents do the mirroring script and the page-by-page content conversion.
- The orchestrator or one Opus agent builds the scaffold and the two template pages.

## Hard rules

1. **No patient data, ever.**
   This site never collects, stores or transmits health information.
2. **No working forms in the prototype.**
   Not even a contact form.
   Use `tel:` and `mailto:` links.
   The anesthesia request forms are built as form screens that submit nowhere (see below).
3. **No analytics, ad pixels or third-party trackers.**
   Healthcare site.
   Ask before adding any external script.
   Two embeds from the current site are approved: the YouTube informational video on For Patients, loaded only when the visitor clicks, from `youtube-nocookie.com`, and the Google Map on Contact Us, which is created only when the visitor clicks "Show the map", so nothing loads from Google before that.
4. **Forms and payments are links to Curve.**
   The practice runs Curve Dental.
   Curve's Smart Forms and payment tools handle both.
   Do not build forms, do not add Stripe, do not attempt an API integration (Curve has no public API).
5. **Keep Curve URLs in one config file** (`src/config/links.ts`) as placeholders until the real ones are confirmed: `CURVE_PORTAL_URL`, `CURVE_FORMS_URL`, `CURVE_PAY_URL`.
6. **Do not write medical or legal content.**
   Carry over the existing copy.
   Light edits for clarity only.
   Pre/post-anesthesia instructions, informed consent and the privacy policy are the practice's text and stay word for word.
7. **Do not machine-translate medical copy.**
   Use the existing Spanish pages.
   If an English page has no Spanish version, leave a visible TODO instead of translating.
   Every page still gets an `/es/` route: a page with no Spanish source shows the English text under a "translation pending" notice.
   Exception, approved by Jordan on 2026-12-01 for the partner demo: non-medical pages (Home, Meet the Team and the profiles, Contact Us, For Patients, Payments, What happens next) carry a machine-translated Spanish body marked `draftTranslation: true`, which shows a "draft translation, pending review" notice.
   The build refuses `draftTranslation` on any page whose English source is a PDF.
   For Professionals stays pending, because it states oxygen supply requirements and a certification.
   Navigation and button labels may be translated, and are flagged for a native-speaker check.
8. **Do not invent facts.**
   No made-up bios, credentials, photos, testimonials, reviews, prices or statistics.
   Missing information gets a TODO.
9. **No secrets in the repo.**
   No API keys, logins or tokens.

## Site map (from the current site)

- Home
- Meet the Team (one profile per person)
- For Professionals
  - Anesthesia Request Form, 2026 and 2027 (see below)
  - Adult Patient Selection
  - Pediatric Patient Selection
  - Sick Child Flowchart (see below)
- For Patients
  - Payments (link to Curve)
  - Before and After Anesthesia Instructions
  - Informed Consent
  - FAQ
  - Patient Privacy Policy
- Spanish: Instrucciones Pre Anestesia, Instrucciones Post Anestesia, Consentimiento Informado De Anestesia, Preguntas Frecuentes
- Contact Us

On the current site, For Patients and For Professionals are pages with their own content, not only menu headers.
`/home/home` is a duplicate of Home and is not carried over.

New page to add: **"You're scheduled, what happens next"**, a single patient path that leads to forms, instructions and payment in order.

## Practice facts

- Name: Altitude Anesthesia Group
- Address: 5600 W. 44th Ave, Suite 200, Denver, CO 80212
- Phone: 720-500-3504
- Fax: 720-548-6729
- Email: info@altitudeanesthesia.com
- Areas served: Denver metro, Boulder, Golden, Colorado Springs, Fort Collins, Aurora
- Team listed on the current site: Dr. Ryen Birkinbine, Dr. Taylor Gordon, Dr. Shaheen Moezzi, Dr. James Villalon, Dr. Sujin Yi, Serina King, Claudia Merjil.
  Their profiles state Serina King's role as Director of Operations and Claudia Merjil's as Practice Manager.
  Take every other role and credential from the mirrored profile pages in `reference/`, and do not guess where one is not stated.

## Anesthesia request form (referring dentists)

This is how cases reach the practice, so the page matters.
Referring dentists are not Curve patients, and the form includes patient details, so it will run on a HIPAA-compliant forms vendor chosen later.
The current site offers two PDFs, one for cases in 2026 and one for 2027.
In the prototype: each becomes a digital form screen with the same fields and wording as its PDF, and the PDF stays available as a download.
The screen is split into two labelled parts where the PDF splits: "Office request" (page one) and "Patient health history" (the remaining pages), with a note that the second part will go to the patient directly.
The form has no `action`, sends nothing over the network, stores nothing, and its submit button is disabled with a note that online submission is coming and a phone number.
Keep it to the barest placeholder: plain inputs, with no validation, conditional logic, save or autofill behavior, because the vendor's form will replace it.
Wiring it to the vendor is not prototype work.

## PDF-sourced pages

On the current site, 16 pages are embedded PDFs with no HTML text.
The PDFs are in `reference/assets/pdfs/` and their extracted text is in `reference/assets/pdf-text/`.

- Instructions, informed consent, FAQ, privacy policy and patient selection, in English and Spanish, become real HTML pages from the PDF text, each with its original PDF as a download.
  The word-for-word check diffs these pages against the PDF text.
- Several PDFs are laid out as tables, so the reading-order `.txt` separates row labels from their text.
  Read the `.layout.txt` file and the PDF itself to pair them correctly.
- The Sick Child Flowchart becomes a click-through flowchart, with the PDF as a download.
  Its branches cannot be recovered from the extracted text, so build it from the rendered PDF, keep every question and outcome word for word, and list every path for Jordan to check against the PDF.

## Quality bar

- Phone first.
  Test at 380px wide before desktop.
- Fast: static HTML, optimized images, no layout shift.
- Accessible: semantic HTML, WCAG AA contrast, keyboard navigable, alt text.
- Real HTML in the page source for every page (crawlers must be able to read it).
- Page titles, meta descriptions, and local-business structured data.
- Tone: calm, plain, reassuring.
  No marketing hype.

## Open questions (do not assume answers)

- Which Curve features are switched on: Smart Forms, patient portal, Curve Pay?
- Can a new patient reach forms from a public link, or must staff add them in Curve first?
  This decides whether the site shows a "New patient forms" button or a "your link arrives by email or text" note.
  Build the note version for now.
- How does the anesthesia request form split between the vendor and Curve?
  The PDF is two forms in one: page one is the referring office's request, and the remaining pages are a health history addressed to the patient.
  Page one must go through the HIPAA forms vendor, because a referring dentist is not a Curve patient.
  The health history could be a Curve Smart Form sent after staff add the patient in Curve, or a second vendor form sent to the patient automatically.
  This depends on whether Smart Forms are switched on, and on how the health history is completed today (by the patient, or by the dental office with the patient present).
  The prototype shows the two parts separately and claims neither route.
- Will staff edit the site themselves?
  If yes, the final build may move to WordPress or gain a small CMS.
- Who signs off for the partners?
- Brand assets: logo files, colors, team photos.
  Use neutral placeholders until supplied.

## Order of work

1. Mirror the current site (done 2026-11-30, re-run with `node scripts/mirror.mjs` then `sh scripts/pdf-text.sh`, which needs `brew install poppler`).
   One Sonnet agent writes and runs a fetch script that saves every page into `reference/`: raw HTML, a clean text extract, images, the downloadable PDF forms, and a manifest of URL, fetch date and hash.
   If the PDFs are Drive embeds that plain fetching cannot reach, fall back to a headless browser.
   `reference/` sits outside the Astro build and never ships.
   After this step, agents read `reference/` and do not fetch the live site.
2. Template (done 2026-11-30).
   The orchestrator or one Opus agent builds the scaffold, base layout, navigation, content collection schema, i18n routing, `src/config/links.ts`, the homepage and one patient page, to settle look and tone.
   Jordan reviews before anything else is built.
3. Remaining pages (done 2026-12-01).
   One Sonnet agent per page converts the mirrored content to Markdown in the content collections, English and existing Spanish together, following the template.
4. Carry-over check (done 2026-12-01, `npm run check:carryover`).
   A script diffs the normalized text of each mirrored page against the built page.
   Medical and legal pages must match word for word, and any difference is listed for Jordan.
5. The "what happens next" page (built 2026-12-01, wording not yet approved).
   It has no source copy, so its short connective text is marked as a draft for Jordan to approve.
6. Deploy the preview to GitHub Pages (workflow added 2026-12-01: `.github/workflows/deploy-preview.yml` builds, runs every check and publishes on each push to `main`; needs Pages switched on once in the repo settings with source "GitHub Actions").
   Jordan pushes.

## Handover (later, not prototype work)

The repo starts under Fox Dog's GitHub and transfers to the practice at launch, along with hosting and domain accounts in the practice's name.
A README runbook for staff comes before launch.

## Out of scope

Custom Curve integration, payment processing code, new copywriting, photography, branding, advertising or search campaigns, legal review of consent and privacy text.
