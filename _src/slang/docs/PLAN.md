# Bussin' to Groovy — plan

Approved 2026-10-02. This is the plan as agreed, with the answers to the open
questions folded in. Anything marked **Flag** is a decision that affects
accuracy or attribution.

## Decisions

| # | Question | Decision |
|---|---|---|
| 1 | Where it lives | Source in this repo. The static build is copied into the website repo as `slang/`, served at **andysansness.com/slang**. |
| 2 | OED access | None. Attestation comes from Green's Dictionary of Slang, cross-checked with Merriam-Webster. |
| 3 | Merriam-Webster | No API key. "First Known Use" is looked up from the public entry pages, politely rate-limited (robots.txt allows them). |
| 4 | Google Trends | Do it: manual exports for roughly 40 internet-era terms, alongside Wiktionary pageviews. |
| 5 | Polysemous terms | Shown with dates, origin and definition but no curve when no defensible curve exists. |
| 6 | Scope | US-dominant Anglophone slang, plus a tagged handful of Australian (and British) terms. |
| 7 | Generation rule | The cohort aged roughly 15–24 when a term was popularised. |
| 8 | Sensitivity read | None available. The origins section claims only what cited sources document. |
| 9 | Spelling | Terms keep their attested spelling ("the cat's pajamas"); prose uses Australian spelling. |
| 10 | Site chrome | Standalone page, small link back to andysansness.com. |

### Shipping note

The website is a GitHub Pages *project* site that holds the custom domain, built
with the legacy (Jekyll) pipeline. Jekyll drops folders that start with an
underscore, so SvelteKit's default `_app/` directory would vanish. The build
sets `kit.appDir` to `app`, and `paths.base` to `/slang`. The release step
copies `build/` to `Personal-Website/slang/` and commits that path only.

## Data sources (verified 2026-10-02)

| Source | Gives | Access / licence | Role |
|---|---|---|---|
| Google Books Ngram, July 2024 dataset | Yearly frequency to 2022 | "Freely used for any purpose"; undocumented JSON endpoint, so every raw response is cached in `data/raw/ngram/` | Primary curve source |
| — English Fiction corpus | Same, fiction only | same | Primary corpus |
| Wiktionary pageviews (Wikimedia REST API) | Monthly lookups, Jul 2015 onward | Open, no key | Primary internet-era signal |
| Google Trends | Search interest 2004 onward | No public API (gated alpha since Jul 2025; pytrends archived Apr 2025); manual exports only | Secondary internet-era signal |
| Green's Dictionary of Slang | Senses, etymology labels, dated citations | Free since 2018; robots.txt allows all | Primary attestation and origin-label source; only dates, sense numbers and URLs are stored |
| Merriam-Webster | "First Known Use" | Public pages | Cross-check |
| Wikipedia / Wiktionary lists | Candidate terms | CC BY-SA | Index only |

### What the test pulls showed

1. **English Fiction, not all English.** In the full corpus "groovy" peaks in
   2012; capitalised "Groovy" triples 2000–2010 in step with "Grails", the web
   framework for the Groovy programming language. In English Fiction it peaks
   in 1972, with a small 1990s bump.
2. **Polysemy breaks raw counts.** "Far out" shows no 1960s–70s rise at all.
   Each term gets `curve_quality`: `clean`, `proxy` (a documented diagnostic
   phrase) or `none`.
3. **Internet slang is not in books.** "Rizz" in Ngram is OCR noise and
   surnames. Post-2015 terms use Wiktionary (and Trends) curves, never stitched
   to Ngram curves.

## Dataset

Schema per term: `term`, `definition` (own words), `example_sentence`
(original), `first_attested_year`, `attestation_source`, `peak_year`,
`associated_generation`, `origin_community`, `status`, `frequency_series`,
`notes`, plus `ngram_query`, `wikt_title`, `curve_source`, `curve_quality`,
`popularised_year`, `origin_source`, `origin_confidence`, `brand_adoption`,
`region`, `quiz_eligible`.

Generation boundaries (birth years): Lost 1883–1900, Greatest 1901–1927
(Strauss–Howe); Silent 1928–45, Boomers 1946–64, Gen X 1965–80, Millennials
1981–96, Gen Z 1997–2012 (Pew); Gen Alpha 2013–24.

**Flag — Gen Alpha.** Under the 15–24 rule no word can belong to Gen Alpha yet:
its oldest members are 13 in 2026. Terms that cited sources specifically
describe as Gen Alpha usage are labelled Gen Alpha as a documented exception,
and the story says so.

## Pipeline (`scripts/`, run in order)

1. `01_load_seed.py` — hand-curated `data/raw/terms_seed.csv` to a validated table
2. `02_fetch_ngram.py` — batched, polite, raw JSON cached
3. `03_fetch_wiktionary.py` — monthly pageviews, raw JSON cached
4. `04_import_trends.py` — manual Trends exports, chained on an anchor term
5. `05_normalise.py` — per-million and share-of-peak, 3-year centred mean
6. `06_lifespans.py` — rise (attestation to peak), fall (peak to sustained <25% of peak), censoring
7. `07_validate.py` — no term without a citation; flags curves that start well before the attested date
8. `08_export.py` — quantised JSON to `src/data/`, under 1 MB

## Front end

SvelteKit 2 + Svelte 5, `adapter-static`, prerendered. D3 modules for maths,
Svelte for SVG. Scrollama in one `Scrolly` component. Self-hosted fonts. Copy in
`src/lib/copy/story.aml` (ArchieML). Explorer and series data lazy-loaded. One
`reducedMotion` store. Share card drawn on `<canvas>`. Quiz state in memory
only. Playwright (Chromium, Firefox, WebKit) + axe + Lighthouse. A real iPhone
and screen-reader pass is needed from a human before done.

## Storyboard

1. **Hook** — a word cycling through the eras, each tagged with its year.
2. **Quiz** — 10 cards, three answers: *I say it* / *Only ironically* / *Never*.
3. **The slang river** — a beeswarm (every term needs only a date), horizontal on desktop, vertical on mobile.
4. **Anatomy of "groovy"** — jazz, hippie peak, slump, 1990s bump; the programming-language trap as an aside.
5. **Where slang comes from** — one dot per term grouped by documented origin community, with confidence; 3–4 sourced stories. AAVE described as a dialect whose words cross over.
6. **The cringe pipeline** — attestation, Wiktionary lookup surge, documented brand adoption.
7. **Is slang dying faster?** — survival curves within one source; right-censoring and survivorship bias shown.
8. **The immortals** — small multiples, honest about missing curves.
9. **Your linguistic age** — median popularised year of *I say it* words, as a range; PNG share card.
10. **Explorer** — accessible combobox over dataset terms only.
11. **Methodology** — on page, plus `METHODOLOGY.md`.

## Process

1. Plan (this file) ✔
2. Data pipeline + dataset summary table
3. Skeleton of all sections with real data, placeholder copy
4. One section to full polish, to agree the visual language
5. Roll the polish out
6. Accessibility, performance, mobile
7. Copy edit
