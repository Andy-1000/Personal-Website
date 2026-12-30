# Bussin' to Groovy

A scroll-driven data story about how slang is born, spreads, peaks and dies
across a century of generations. Built with SvelteKit (static), D3 for maths
and Scrollama for scroll triggers. Ships as **andysansness.com/slang**.

See [`docs/PLAN.md`](docs/PLAN.md) for the agreed plan and decisions, and
[`METHODOLOGY.md`](METHODOLOGY.md) for how the data were made and what they
can't tell you.

## Setup

Requirements: Node 22.12+ and Python 3.12+.

```bash
npm install
python -m venv .venv
.venv/Scripts/python -m pip install -r scripts/requirements.txt   # Windows
# .venv/bin/python -m pip install -r scripts/requirements.txt     # macOS/Linux
npm run dev          # http://localhost:5173/slang/
```

## Data pipeline

All scripts are in `scripts/` and run in order (`python scripts/run_all.py`,
or `--offline` to skip the network steps and rebuild from committed raw data).

| Step | Script | Does |
|---|---|---|
| 01 | `01_lookup_gdos.py` | Looks every term up in Green's Dictionary of Slang; records sense numbers, citation years and regions |
| 01b | `01b_gdos_citations.py` | Years of every Green's citation of each chosen sense (dates only), for best-guess mainstream years |
| 02 | `02_lookup_mw.py` | Looks every term up on Merriam-Webster for "First Known Use" |
| 03 | `03_fetch_ngram.py` | Google Books Ngram (July 2024 dataset), English Fiction and all English, 1800–2022, plus informality diagnostics |
| 04 | `04_fetch_wiktionary.py` | Monthly Wiktionary pageviews, July 2015 onward |
| 05 | `05_import_trends.py` | Converts the hand-captured Google Trends data |
| 06 | `06_normalise.py` | Spike filter, smoothing, share of peak |
| 07 | `07_curve_metrics.py` | Peak, popularised, fall and revival years; censoring flags |
| 08 | `08_build_terms.py` | Merges everything into one row per term; assigns generation and status |
| 09 | `09_survival.py` | Kaplan–Meier survival analysis for "is slang dying faster?" |
| 10 | `10_validate.py` | Hard checks (sources, citations) and warnings |
| 11 | `11_export.py` | Compact JSON for the front end, with a 1 MB budget check |
| 12 | `12_summary.py` | Plain-language dataset summary (`data/processed/summary.md`) |

`attestation.py` holds the first-attestation rules shared by steps 07 and 08.

`qa_*.py` scripts are review aids (curve plots, sense candidates, origin
evidence), not part of the pipeline.

### Folders

- `data/raw/` hand-curated inputs (`terms_seed.csv`, `terms_editorial.csv`,
  `sense_picks.csv`, `curve_review.csv`, `origins.csv`, `events.csv`,
  `manual_attestations.csv`, `gen_alpha_sources.csv`) and fetched data.
  `data/raw/_cache/` holds fetched pages and is gitignored: Green's and
  Merriam-Webster pages are copyrighted, so only dates, sense numbers, short
  usage labels and URLs are committed.
- `data/processed/` pipeline outputs.
- `data/placeholder/` development-only placeholder data (nothing ships from here).
- `src/data/` the JSON the site loads.
- `src/lib/copy/story.aml` every word of story text, in ArchieML.

## Fonts

Fraunces and Source Serif 4 (SIL OFL 1.1) are subset to the characters the
story uses by `scripts/subset_fonts.py` (`npm run fonts`), which cuts the font
download from about 170 KB to 75 KB. Re-run it after editing `story.aml` or
the term data; the tests fail if the copy uses a character the fonts lack.

## Checks

```bash
npm run check                          # svelte-check: no errors or warnings
npm test                               # Playwright + axe: WCAG 2.2 AA scans (light, dark,
                                       # 375px), keyboard paths, reduced motion, data rules
node scripts/serve-gzip.mjs 4174       # serve build/ with gzip, as GitHub Pages does
node scripts/lighthouse.mjs http://localhost:4174/slang/ lh.json   # mobile Lighthouse
node scripts/shoot.mjs <dir> 375 812 light   # screenshots of every section and step
node scripts/motion.mjs <dir> 375 812        # frame strips of each river move, and the
                                       # fastest any dot travels (NOSHOT=1 for timing only)
```

The scripts drive an installed Google Chrome (Playwright `channel: 'chrome'`),
so no browser download is needed; set `PW_CHANNEL=msedge` to use Edge.
Lighthouse (mobile profile, gzip server, 6 October 2026): performance 93–94,
accessibility 100, best practices 100, SEO 100.

## Sources

- [Green's Dictionary of Slang](https://greensdictofslang.com/) (Jonathon Green): senses, first citations, usage labels.
- [Merriam-Webster](https://www.merriam-webster.com/): "First Known Use".
- [Google Books Ngram Viewer](https://books.google.com/ngrams/info) (2024 dataset): "Ngram Viewer graphs and data may be freely used for any purpose".
- [Wikimedia pageviews API](https://wikimedia.org/api/rest_v1/): Wiktionary lookups.
- [Google Trends](https://trends.google.com/): captured by hand; no public API.
- Event and attribution sources are linked per row in `data/raw/events.csv`,
  `origins.csv` and `manual_attestations.csv`.

## Deployment

The site is a static build served under `/slang` on andysansness.com, a
GitHub Pages project site using the legacy Jekyll build. Jekyll drops folders
starting with `_`, which is why `svelte.config.js` sets `appDir: 'app'`.

```bash
npm run build                 # writes build/
npm run release               # copies build/ to ../../slang/
```

Commit the `slang/` folder from the repo root.
