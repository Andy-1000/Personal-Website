# Did Shakespeare Really Invent That? — plan

**Approved 2026-10-02**, with OED Online access through Andy's QUT login
(`https://www.oed.com/?tl=true`). All other open questions take the defaults
in §11. Anything marked **Flag** is a decision that affects accuracy or
attribution, and needs Andy's sign-off rather than mine.

### Changes since approval

- **OED.** Access is through QUT, so the hand-checked sample goes ahead. The
  OED's current data is the primary source for every core entry checked;
  Crystal's 2017 snapshot covers the rest of the frame.
- **Folger text.** The Folger Digital Texts XML (July 2016 release) is the one
  text source. It has 38 plays (including *The Two Noble Kinsmen*), the
  Sonnets, *Venus and Adonis*, *Lucrece* and *The Phoenix and the Turtle*.
  *A Lover's Complaint* and *The Passionate Pilgrim* aren't in it. Entries
  from those two poems get no line reference, and the gap is reported.
- **EEBO-TCP.** The P4 XML zips from the TCP's public Dropbox (~3.1 GB) are
  read in place, never unpacked.
- **Step 3 verdicts (2026-10-06).** Andy accepted Claude's first-pass
  readings in both review sheets as the verdicts. A phrase in print in the
  same sense before Shakespeare counts as antedated (the default rule).
- **OED sign-in still to come.** The possible new antedatings and
  sense-level entries stay unconfirmed until then, and the story labels them
  "possible (unconfirmed)".
- **Steps 5–8 (2026-10-06).** Andy asked for the story to be finished and
  shipped at andysansness.com/shakespeare, so the step 5 checkpoint on the
  visual language was not held; Claude made those calls (see the commit for
  step 5). Other decisions in this pass:
  - **Scaled review.** Every remaining word claim the OED still gives to
    Shakespeare, with earlier EEBO matches, was read (earliest 8 matches per
    term; `data/manual-review/antedating_scale.csv`, Claude's readings, not yet
    second-read). Seven more possible antedatings came out of it (*impede*,
    *invitation*, *tardiness*, *noiseless*, *dauntless*, *circummure*,
    *reeling ripe*), on top of *unbosom*.
  - **Disputed (dating)** now needs the other writer's date to be no later
    than 1623; later dates (*cold fish* 1941) are another sense: unresolved.
  - **Phrases with no earlier EEBO match stay unresolved**, not first in
    Shakespeare: the phrase search misses some spellings (*hartes content*).
  - **Meaning-shift cards** quote Wiktionary senses at stored revisions;
    which sense each line uses is our reading.
  - **ESTC.** The live ESTC (now at data.cerl.org) sits behind a bot check, so
    dates and ESTC numbers come from the TCP catalogue records, which derive
    from ESTC; bracketed dates are the cataloguer's inference.
  - **Collaborative plays.** Scene attribution isn't checked; the story says so.

## 1. The short version

- **The starting list is David Crystal's, not the popular lists.** Crystal
  published every OED entry where Shakespeare is the first recorded user:
  2,509 entries, with the OED's state as of July 2017, in three groups (only
  ever used by Shakespeare: 407; used by others later: 1,753; earlier use
  found since 2000: 349). Each entry gives the play and its date. We use it as
  the list we sample from, and cite it. We don't republish it. Popular lists
  are treated as leads only.
- **The famous number has a traceable origin.** "1,700 words" comes from
  Crystal's 2004 analysis of the OED's second edition: 2,035 first citations,
  filtered down to about 1,700 plausible coinages. Charlotte Brewer's work
  shows the count falling as the third edition is revised. That gives the
  story its spine: the number is real, but it counts dictionary citations, not
  inventions.
- **The antedating section rests on EEBO-TCP, which we can search
  ourselves.** All of its roughly 60,000 hand-typed early printed books have
  been free to use since 1 August 2020. Every earlier use we show will be a
  passage you and the reader can read, not a number we took on trust.
- **"Was he special?" gets two measurements side by side.** One is the OED's
  view (published counts). The other is a corpus view we compute the same way
  for Shakespeare, Marlowe, Jonson, Nashe and Spenser. The gap between the two
  measures the lexicographers' bias.
- **Google Ngram can't be used before 1800 here** (see §3.2, finding 4).
  Frequency curves come from EEBO-TCP for the 1600s and Ngram for 1800–2022,
  never joined into one line.
- **OED access is the main dependency.** A State Library of Queensland card
  appears to include OED Online free for Queensland residents. With it, you'd
  spend about 3–4 hours checking a sample of about 100 entries by hand.
  Without it, the OED data is Crystal's 2017 snapshot, and the story says so.

## 2. Where it lives

Same pattern as the slang story:

- Source in a **separate private repo**, `Andy-1000/shakespeare-story`, at
  `Personal/Projects/shakespeare-story`.
- Ships as **andysansness.com/shakespeare**. The static build is copied to
  `Personal-Website/shakespeare/`, and only that path is committed there.
- `kit.appDir: 'app'` and `paths.base: '/shakespeare'`, because the website's
  legacy Jekyll build drops folders that start with an underscore.
- The EEBO-TCP corpus is several GB (to be measured before downloading). C:
  has 22 GB free. The corpus stays out of git, in `data/raw/eebo/`, and is
  rebuilt from `data/raw/MANIFEST.csv` (URL, date fetched, sha256).

## 3. Sources

### 3.1 Availability and licensing (checked 2026-10-02)

| Source | What it gives | Access / licence | Role |
|---|---|---|---|
| Folger Shakespeare (TEI Simple / XML) | Modern-spelling texts with act.scene.line | Free download; CC BY-NC 3.0 Unported. A non-commercial personal site qualifies; credit required | Line references, play lengths, checking every quotation |
| EEBO-TCP Phase I + II | ~60k hand-keyed transcriptions of books printed 1473–1700 | Free to all since 1 Aug 2020 (Phase I is CC0); bulk via GitHub and Dropbox | Antedating search, 1600s frequency, author comparison |
| EarlyPrint (EEBO-TCP with lemmas, standardised spellings, parts of speech) | Annotated XML on Bitbucket | **No licence stated on the download page.** I'll confirm before relying on it; if it stays unclear we use plain TCP plus our own rules | Second, independent route through spelling variation |
| ESTC (English Short Title Catalogue) | Publication dates and editions | Free to search | Checks the date of every earlier text before we call it an antedating |
| Crystal, "Entries in the OED where Shakespeare is the first recorded user" | 2,509 entries; play, play date, next recorded use, earlier use in another sense, OED revision status (July 2017) | Cambridge University Press supplementary PDF by David Crystal, created 29 Oct 2018. We use the facts (headword, play, dates) with a citation, and write our own definitions | The list we sample from; play-level counts |
| Brewer, "Shakespeare, Word-Coining and the OED", *Shakespeare Survey* 64, pp. 345–57; her *Examining the OED* site | OED1/2/3 counts, other authors' counts, OED dating policy | Article PDF hosted on her site; site is CC BY-NC-ND. We cite figures only | Sections 2, 7, 8 |
| Schäfer, *Documentation in the O.E.D.: Shakespeare and Nashe as Test Cases* (1980); Goodland, "Strange deliveries" (2011); Crystal, *The Stories of English* (2004) | The core scholarship | Books, not open. For now I can only cite them as Brewer reports them (see Q2) | Context and citations |
| OED Online | Current first citations and each entry's revision status | Subscription. SLQ appears to provide it free to Queensland members. No bulk access, no scraping | Hand-checked sample |
| Wiktionary (via the Wiktextract / kaikki.org JSON) | Etymologies and "first attested" notes | CC BY-SA 4.0. Its category "English terms coined by William Shakespeare" has only 20 entries; about 275 pages mention Shakespeare with "first attested" | Secondary source; where it disagrees with the OED, we flag it |
| Google Books Ngram (July 2024 dataset) | Yearly frequency to 2022 | Freely usable (as established for the slang story) | Curves for 1800–2022 only |
| wordfreq (Robyn Speer) | Frequency of words today (data frozen in 2021) | Apache 2.0 code, CC BY-SA 4.0 data | Sets `status_today` |

### 3.2 What the checks showed

1. **Where "1,700" comes from.** Crystal searched the OED's second edition
   (OED2) and found 2,079 lexemes with Shakespeare as first citation. That
   fell to 2,035 once malapropisms and nonsense words came out. He then
   estimated about 1,700 genuine coinages: 300 used only by Shakespeare, about
   1,100 that nobody used again for 25 years, and half of the 640 that others
   picked up quickly (Brewer pp. 347–9).
2. **The count keeps falling.** OED2 had about 2,000. The third edition
   (OED3) had 1,467 by June 2019 (*Examining the OED*). In a like-for-like
   stretch of the alphabet, M to *rotness*, Brewer found 406 entries in 2010
   had become 263, and projected about 1,200 once OED3 is finished. Goodland
   found nearly half of 117 entries (P–Ra) antedated. Crystal's 2017 list
   records 349 earlier uses found since 2000. By then only 32% of his
   1,753-entry group had been revised, so more falls are likely.
3. **Some losses aren't discoveries.** OED3 now dates plays that first
   appeared in the 1623 Folio as "a1616" (before Shakespeare's death). Brewer
   notes this removed some first citations "on arguably artificial grounds".
   **Flag:** the story must keep *antedated by earlier evidence* apart from
   *dropped because of how the OED dates things*.
4. **Ngram before 1800 can't be checked.** A test pull returned
   *assassination* in 1600, before *Macbeth* (c.1606), and *lonely* in every
   year from 1600 to 1607, before *Coriolanus* (1608). Either could be a
   genuine earlier use (Crystal's list marks *lonely* as antedated) or a
   misdated reprint. Ngram doesn't let us see which book a hit came from;
   EEBO-TCP does.
5. **Comparison figures exist, with gaps.** Counts of first citations in OED2
   (March 2011): Philemon Holland about 1,000, Thomas Browne 830, Jonson 560,
   Sidney 400. Counted by sense (Dec 2010): Shakespeare 8,207, Holland 2,456,
   Jonson 1,742, Spenser 1,709. The OED quotes Shakespeare about 33,000 times;
   the next author, Walter Scott, just over 15,000. Brewer gives **no figures
   for Marlowe or Nashe**. Schäfer showed Nashe could take over 50 of
   Shakespeare's firsts.
6. **The 2017 list is already out of date in places.** It still has
   *Macbeth* as first for *assassination*, while a 2020s debunking article
   cites a 1572 use. It counts *eye-ball* ("whole eye", *Lucrece*, 1594) as
   Shakespeare's, with a 1575 use in another sense, which the same article
   calls an antedating. This is why we need the hand-checked OED sample and a
   "disputed" category.

**Flag — counts mean different things.** Crystal counts lexemes and senses,
*Examining the OED* counts entries, and Brewer's figure of 8,207 counts
senses. Every number on screen will carry its definition, source and date. We
never subtract one source's count from another's.

## 4. Dataset

### 4.1 Two layers

- **The frame** (all 2,509 Crystal entries). Fields: headword, part of speech,
  play, play date range, Crystal group, OED revision status (2017), year of
  next recorded use, year of earlier use in another sense. It drives the
  counts and the section 3 dot plot. Every row is cited "Crystal (2018), OED
  status July 2017".
- **The core** (target about 300: roughly 250 words and senses, plus 50
  phrases). This gets the full schema from the brief. The sample is stratified
  in three parts:
  - every frame entry still common today (by wordfreq), because those are
    what readers recognise and what the hook and the paste tool need;
  - a random draw from each Crystal group, so proportions stay honest;
  - phrases from leads (the Wiktionary category, Crystal's idiom list via
    Brewer, popular lists), each verified before inclusion.

### 4.2 Schema additions

Beyond the brief's fields:

| Field | Purpose |
|---|---|
| `attestation_source`, `attestation_source_date` | e.g. "OED Online, entry revised 2014, checked 2026-10-20" or "OED via Crystal 2018, status July 2017" |
| `oed_status_2017` | Revised (+) or not (=) |
| `oed_checked_on` | Date of our hand check, or null |
| `crystal_group` | Only Shakespeare / used later / antedated since 2000 |
| `next_recorded_use_year`, `earlier_other_sense_year` | From Crystal |
| `eebo_earliest` | TCP id, date, author, title, passage, `verified_by`, `verified_on` |
| `formation` | Affixation, conversion, compounding, borrowing, other (our classification) |
| `coauthor_scene` | The line falls in a scene attributed to a collaborator |
| `zipf_today` | wordfreq score behind `status_today` |
| `ngram_query`, `curve_quality` | As in the slang story |
| `paste_tool_eligible` | The Shakespearean sense is the common modern sense (see §7, section 10) |
| `wiktionary_note`, `wiktionary_rev` | Revision id, so the claim can be traced |

### 4.3 Attribution rules

**Flag: these rules decide what the story calls Shakespeare's.**

- **`first_in_shakespeare`**: no earlier use in the OED (current where we've
  checked it, otherwise 2017), and none found in EEBO-TCP before the *start*
  of the play's date range.
- **`antedated`**: an earlier use, in the same sense, in a text dated before
  the start of the play's date range. The date is confirmed in ESTC and the
  passage has been read by a person.
- **`disputed`**: any of these:
  - the earlier use is in a different sense (*eye-ball*);
  - the earlier text is dated inside the play's composition range (plays were
    performed long before they were printed);
  - the line sits in a collaborator's scene;
  - the OED dropped Shakespeare because of its dating policy, not new evidence;
  - Wiktionary and the OED disagree.
- Our own EEBO finds are worded "found in EEBO-TCP", never "discovered". The
  OED may well have them already.

### 4.4 Dates, quotations and collaborators

- **Play dates.** Crystal's chronology (from *Shakespeare's Words*) keeps us
  consistent with the frame, and we keep his ranges. **Flag:** the New Oxford
  Shakespeare (2016–17) dates some plays differently.
- **Quotations.** Folger edition, modern spelling, cited by Folger
  act.scene.line. Each one is checked against the Folger text in step 8.
- **Collaborative plays. Flag.** Some plays are partly by other writers:
  *1 Henry VI* (act 1 has been attributed to Nashe), *Titus* (Peele), *Timon*
  (Middleton), *Macbeth* and *Measure for Measure* (Middleton revisions),
  *Pericles* (Wilkins), *Henry VIII* and *The Two Noble Kinsmen* (Fletcher).
  My proposal: keep these words, tag them, and use them as a beat. Some
  "Shakespeare" coinages may be Nashe's. The scene-by-scene attributions
  need a citable source (see Q4).

## 5. Pipeline (`scripts/`, run in order)

Built so far (step 2):

1. `01_fetch_sources.py`: Folger XML, Crystal PDF, EEBO-TCP zips. Writes
   `data/raw/MANIFEST.csv` with URLs and checksums.
2. `02_parse_crystal.py`: the frame (2,531 entries). Checks the parsed counts
   on every run; differences from the stated totals are explained in the script.
3. `03_folger_index.py`: lines with references, play lengths, and the lines
   where each frame entry occurs.
4. `04_wiktionary.py`: etymology notes with revision IDs, and phrase leads.
5. `05_eebo_index.py`: one pass over EEBO-TCP for text metadata, match counts
   and context lines (texts to 1640).
6. `06_wordfreq.py`: Zipf scores and `status_auto`.
7. `07_select_core.py`: the 400-entry core, and the OED lookup sheet.
8. `08_fetch_ngram.py`: 1800–2022 series for the core.
9. `09_oed_factsheets.py`: the OED's public factsheets (current earliest
   evidence and revision status) for the core.
10. `10_frequency.py`: per million, smoothing, share of peak, trajectories.
11. `11_summary.py`: `docs/STEP2_SUMMARY.md`.

Added in steps 3 and 4:

12. `12_antedate_sample.py`: the 30-term review sheets.
13. `13_corpus_first.py`: the writer comparison (table, rates, precision
    adjustment, composition-date sensitivity).
14. `14_export.py`: compact JSON to `src/data/` (about 520 KB; the curves are
    lazy-loaded), including each core entry's attribution status.

Added in steps 5–8:

15. `15_meaning_senses.py`: Wiktionary senses for the meaning-shift cards.
16. `16_scale_review.py`: the scaled antedating review sheet.
17. `17_check_quotes.py`: every quotation against the Folger text or the
    EEBO-TCP transcription.
18. `18_validate_build.py`: no placeholder data, size limits, no third-party
    requests, Jekyll-safe paths.

Still to come: the signed-in OED pass.

### Spelling normalisation

False positives are worse than misses, so matching works in two tiers.

- **Strict key** (counts as a match):
  - lower case; long s (ſ) becomes s;
  - u/v and i/j treated as the same letter; vv becomes w;
  - TCP markup removed, and words split across line breaks rejoined.
- **Loose key** (candidates only):
  - the strict rules, plus: final -e dropped, doubled consonants collapsed,
    y and i treated alike, -ie and -y treated alike;
  - a hand-written variant list for each term (e.g. *eie-ball*, *eye ball*);
  - compounds matched spaced, hyphenated and joined.
- **Missing letters.** Words where the transcription marks letters as
  illegible can't match. We count them as possible misses and report them.
- **Review.** Every candidate goes to a KWIC sheet. We report precision for
  each tier, and only hits a person has accepted count.

## 6. The comparison (section 8)

**Lens A: the dictionary's view.**

- Published counts: Brewer for OED2 and senses, Schäfer for Nashe.
- If you have OED access, five current counts of first quotations by author,
  plus each author's total quotations. "First citations per 1,000 quotations"
  shows how much attention each author got.

**Lens B: the corpus view.** One method, applied identically to all five
authors.

- A word counts as "new" in an author if no EEBO-TCP text printed earlier
  contains it. We use lemmas, and exclude proper nouns, Latin passages and
  words with missing letters.
- The rate is new words per 10,000 words, measured on equal-sized random
  samples drawn repeatedly, so the result has an uncertainty interval and a
  big body of work isn't rewarded for being big.
- Everyone is dated by first printing. That makes Shakespeare's Folio-only
  plays 1623, so a second run uses composition dates for his plays, and we
  report both.

**Limitations, stated on the page:**

- EEBO is print only, and the TCP chose which books to transcribe.
- Shakespeare's plays were printed late.
- Spelling noise creates false "new" words, and not evenly: printers' habits
  and verse versus prose differ.
- Marlowe's surviving work is small.
- Spenser revived old words on purpose, which makes him a useful foil.

**Flag:** Lens B is an original measurement. If its result is inconclusive,
the story says so plainly.

## 7. Storyboard

Each section has one sticky graphic on desktop and overlaid steps on mobile.

1. **Hook: "You speak Shakespeare."** A paragraph of modern English. As you
   scroll, words *attributed* to him light up in the "Shakespeare" colour,
   until a counter reads "X of Y words". The copy says "attributed", not
   "invented". *Refinement:* the same paragraph comes back in section 7, and
   antedated words flip to the "antedated" colour.
2. **The famous list.** "1,700 words", stated with full confidence. Then we
   trace it: 2,079 OED citations, 2,035, Crystal's filter, 1,700. Last step:
   "But how do we actually know?"
3. **Where the words came from.** Plays in date order, one dot per frame
   entry (2,509, drawn on canvas). A toggle shows entries per 1,000 lines.
   Steps cover the early histories, the *Love's Labour's Lost* burst,
   *Hamlet*, and *Coriolanus* and the late plays (to be confirmed by the
   data). On mobile it becomes a vertical timeline with one row per play.
4. **How he made them.** The dots re-sort into clusters: prefixes (un-, be-,
   dis-), suffixes (-less, -ful, -ment), nouns turned into verbs, compounds,
   borrowings. Classified by rule for the frame, with an "unclassified"
   cluster, and by hand for the core. **Flag:** the classification is ours.
5. **Survivors, the dead and the zombies.** Small multiples. Each term has a
   1600s panel (EEBO) and an 1800–2022 panel (Ngram), with the gap labelled.
   The zombies include words revived as allusions to him (*out-Herod*). On
   mobile: two columns, fewer terms.
6. **Same word, different meaning.** Six to eight flip cards: the original
   line (play, act, scene, line) with our own gloss, against today's meaning.
7. **The plot twist.** A step chart of the falling count, plotted only at
   dates we have sources for: OED2 (1989), Brewer's sample (2010), Crystal
   (2017), *Examining the OED* (2019), our OED check (2026). Then four to six
   verified antedatings, each showing a short excerpt from the earlier text
   (public domain via TCP), its author and its date. The "a1616" dating
   policy gets its own step. The hook paragraph returns, re-coloured.
8. **Was he special, or just well read by lexicographers?** Lens A bars next
   to Lens B dots with intervals, whichever way the result falls.
9. **What survives.** The verified firsts still in common use, and his larger
   role as a populariser and preserver of words, with allusion as the
   evidence.
10. **How much Shakespeare do you speak?** Runs entirely in the browser.
    **Flag:** it only matches `paste_tool_eligible` entries. "Critical" in a
    modern paragraph is not Shakespeare's sense of "censorious", so matching
    every listed word would overclaim. Each match shows its sense and status.
    The share card is a PNG drawn on a canvas. The page says plainly that
    pasted text never leaves the device.
11. **Explore every word.** Search and filters (play, status today, meaning
    shift, attribution) over the core, with an option to include the frame.
    Fully usable by keyboard; lazy-loaded.
12. **Methodology.** On the page, and in `METHODOLOGY.md`.

## 8. Front end

- **Stack: as briefed**, matching the slang story. SvelteKit 2 with Svelte 5
  and `adapter-static`, D3 for the maths, Svelte for SVG, canvas for the
  2,509 dots, Scrollama in one `Scrolly` component.
- **Copy** lives in `src/lib/copy/story.aml` (ArchieML).
- **Motion:** one `reducedMotion` store controls every transition.
- **Type:** a classical serif for display and quotations (proposed:
  Newsreader) with a clean sans for interface and labels (proposed: IBM Plex
  Sans), self-hosted.
- **Colour:** one accent for "verified Shakespeare" (deep blue) and a
  contrasting one for "antedated" (vermilion). Colourblind-safe, checked with
  a palette validator, and defined as CSS custom properties.
- **Testing:** Playwright on Chromium, Firefox and WebKit, plus axe and
  Lighthouse. A human pass on a real iPhone and with a screen reader is
  needed before it's done.

## 9. What can't be done as briefed

- **Ngram curves from 1600.** Replaced by EEBO for the 1600s plus Ngram from
  1800; the 1700s stay a labelled gap (Q6).
- **A smooth, animated "count shrinking over time".** There are only five
  sourced data points, so the chart steps between them instead of
  interpolating.
- **Page images of earlier texts.** EEBO's page scans are a ProQuest
  subscription. Verification uses the TCP transcription plus the ESTC record,
  and page images only if your library card covers EEBO.
- **Bulk OED.** Only the hand-checked sample. Anything not checked carries
  the 2017 date.

## 10. Process

Each step ends in a commit and push:

1. Plan (this file): approved 2026-10-02.
2. Text and frequency pipeline, and a dataset summary table.
3. Antedating search on 30 terms, with KWIC sheets for your review.
4. A skeleton of all sections with real data and placeholder copy.
5. Section 7 (the antedating twist) taken to full polish.
6. Polish rolled out to the other sections.
7. Accessibility, performance and mobile pass.
8. Copy edit, including every quotation checked against the Folger text.

**Your time:** about 3–4 hours of OED lookups (about 100 entries, from a
sheet with direct links and blank fields), 1–2 hours reviewing the 30-term
KWIC sheets, plus checking the meaning-shift cards and featured quotations.

## 11. Open questions

| # | Question | My default |
|---|---|---|
| 1 | **OED access:** do you have an SLQ card, or another library card with OED Online (and EEBO page images)? | **Answered: OED Online through QUT.** A sample of ~100 entries plus five author counts |
| 2 | Can you borrow Schäfer (1980), Goodland (2011) or Crystal's *Stories of English* (2004)? | Cite them only through Brewer, and say so |
| 3 | Use Crystal's list as the frame we sample from (facts and citation only)? | Yes |
| 4 | Collaborative plays: include and tag, or leave out? Scene attributions need a source | Include and tag. Cite the New Oxford Shakespeare *Authorship Companion* if you can get it, otherwise individual studies |
| 5 | Play dates: Crystal's or the New Oxford Shakespeare's? | Crystal's, to match the frame |
| 6 | The 1700s in the curves: leave a labelled gap, or add the thin ECCO-TCP corpus as a dotted bridge? | A labelled gap |
| 7 | Store several GB of EEBO-TCP on C: (22 GB free)? | Yes, in `data/raw/eebo/`, outside git |
| 8 | URL: `/shakespeare`? | `/shakespeare` |
| 9 | Publish Lens B, an original measurement, with intervals and clear labels? | Yes |
| 10 | Size of the core | About 300 (250 words and senses, 50 phrases) |

## Sources consulted for this plan

- Brewer, "Shakespeare, Word-Coining and the OED": https://oed.hertford.ox.ac.uk/wp-content/uploads/2019/07/Brewer_2012.pdf
- *Examining the OED*, Shakespeare page: https://oed.hertford.ox.ac.uk/literary-sources/individual-authors/shakespeare/
- Crystal, first-recorded-use lists (CUP): https://www.cambridge.org/core/services/aop-file-manager/file/5bd85f54a207ec54085fe864/65-Complete-FRU-lists.pdf
- Folger downloads and licence: https://www.folger.edu/explore/shakespeares-works/download/
- TCP FAQ (release of Phase II): https://textcreationpartnership.org/faq/
- EarlyPrint downloads: https://earlyprint.org/download/
- SLQ dictionaries and encyclopedias: https://www.slq.qld.gov.au/blog/free-access-online-dictionaries-and-encyclopedias
- Gorrie, "No, Shakespeare didn't invent those words" (a lead, not a source): https://www.deadlanguagesociety.com/p/how-many-words-did-shakespeare-invent
