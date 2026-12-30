# Manual review sheets

These files are filled in by a person. Scripts read them back in; they never
overwrite a filled-in cell.

## antedating_sample.csv (step 3)

One row per EEBO-TCP match found *before* the start of the play's date range.
Read `left [match] right` (the text as printed, with original spelling), then
set `verdict`:

| verdict | meaning |
|---|---|
| `same` | the same word, in the sense Shakespeare is credited with: a genuine earlier use |
| `other` | the same form, but another sense or another word (e.g. "a lonely" = *alonely*, "only") |
| `false` | a spelling collision or a transcription problem, not this word at all |
| `unsure` | needs the page image or more context |

`proposed` is Claude's first-pass reading. Change it if you disagree; the
`verdict` column is what counts. `tier` says whether the match passed the
strict spelling key or only the loose one. To read more context, the TCP ID
opens at `https://quod.lib.umich.edu/e/eebo/<tcp_id>` (Phase I) or
`https://quod.lib.umich.edu/e/eebo2/<tcp_id>` (Phase II).

## antedating_terms.csv (step 3)

One row per sampled term. `oed_earliest` is what the OED's public factsheet
says today; `eebo_earliest` is the earliest match before the play. Fill
`found_oed_evidence` (yes / no / not in EEBO) for the terms the OED already
antedates, as a check on how well the search finds known evidence.

## oed_lookup.csv

The 400 core entries with OED search links. The public factsheet columns are
filled automatically (`data/processed/oed_factsheets.csv`); the signed-in
pass (QUT) fills the sense-level columns for new senses of older words.
