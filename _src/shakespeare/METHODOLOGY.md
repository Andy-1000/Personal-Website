# Methodology

Draft, kept in step with the pipeline. The story's own methodology section is
a plain-language version of this file.

## What "first recorded in Shakespeare" means here

A word or sense is *first recorded* in Shakespeare when the earliest evidence
a dictionary holds for it comes from his works. That is a statement about the
surviving printed record and about the dictionary's reading, not proof that
he invented it. Words circulate in speech before anyone prints them, and
dictionaries read some authors much more closely than others.

## Sources

| Source | Edition / date | Used for | Licence |
|---|---|---|---|
| David Crystal, "Entries in the OED where Shakespeare is the first recorded user" | CUP supplementary PDF created 29 Oct 2018; OED status July 2017 | The frame of 2,531 entries | Copyright; facts used with citation |
| OED Online, public "Factsheet" tab | Fetched October 2026 | Current earliest evidence and revision status for the 400 core entries | Facts only; pages not republished |
| OED Online, "Meaning & use" (subscription, via QUT) | Checked by hand, October 2026 | Sense-level checks and the earlier quotations behind featured antedatings | Facts only |
| Folger Digital Texts XML | July 2016 release | Line references, quotations, play lengths | CC BY-NC 3.0 |
| EEBO-TCP Phase I and II, P4 XML | TCP bulk files (Dropbox), October 2026 | Searching for earlier uses; 1600s frequencies | Public domain (CC0) |
| Google Books Ngram Viewer | July 2024 dataset, corpus "en" | Frequencies 1800–2022 | Free to use |
| wordfreq 3.1.1 (Robyn Speer) | Data to 2021 | How common a word is today | CC BY-SA 4.0 (data) |
| Wiktionary | Revision IDs stored per entry | Secondary etymology notes; phrase leads; the senses quoted on the meaning-shift cards | CC BY-SA 4.0 |
| Charlotte Brewer, "Shakespeare, Word-Coining and the OED", *Shakespeare Survey* 64 | | OED1/2/3 counts and dating policy | Cited |

Popular lists of "words Shakespeare invented" were used only as leads
(`data/raw/popular_word_leads.csv`, `data/raw/phrase_search_terms.csv`).

## The frame and the core

**Frame.** All of Crystal's entries are parsed: 407 used only by Shakespeare,
1,751 used later by others, and 373 antedated since 2000. Two of these
differ from the totals the PDF states (1,753 and 349):

- **Used later by others.** Two entries list two plays each (*tucket*,
  *unbonneted*), which would explain the stated 1,753.
- **Antedated.** All 24 extra entries are marked revised, which suggests the
  list grew without its totals being updated.

**Core.** 400 entries get the full treatment. The draw never looks at EEBO
results:

- every frame entry on a popular "Shakespeare invented" list (134)
- two popular-list words that aren't in the frame at all
- random draws by how common the form is today: common 70, uncommon 35,
  archaic 30, extinct 30, and 15 compounds never written as one word
- 84 phrases

## Play dates

Play dates follow Crystal's chronology, which comes from *Shakespeare's
Words*. They are ranges (*Hamlet* 1600–1, *King Lear* 1605–8).

The OED dates Shakespeare differently: by the edition it quotes. Plays first
printed in the 1623 Folio are dated "a1616" (before his death), and quarto
plays by the quarto's printing year. So an OED "earliest evidence" by another
writer can be later than Shakespeare's composition date and still beat him on
the OED's own dating (*swagger*: Nashe 1599, against *A Midsummer Night's
Dream*, c.1595). These cases are classed as `disputed (dating)`, never as
antedated.

## Attribution status

Each core entry gets one status (`14_export.py`):

- **First in Shakespeare.** The OED's current earliest evidence is
  Shakespeare, and no reviewed EEBO-TCP match in the same sense comes before
  the *start* of the play's date range. For a phrase (no OED factsheet), the
  phrase was reviewed in EEBO-TCP and nothing earlier was found.
- **Antedated.** Either the OED's earliest evidence is another writer, dated
  before the start of the play's range, for a claim a form can test; or a
  person has read an EEBO-TCP passage using the word or phrase in the same
  sense, printed before the play.
- **Possible earlier use (unconfirmed).** A reviewed EEBO-TCP passage beats
  the OED's own earliest evidence, which is still Shakespeare. It stays
  unconfirmed until it's checked against the OED's full entry.
- **Disputed: sense.** The OED dates the entry earlier, but the claim is a new
  sense of an older word, so the earlier evidence may be another sense.
- **Disputed: dating.** The OED's earliest evidence is another writer, dated
  after the start of the play's range but no later than 1623 (the latest any
  of his text was first printed). The OED dates Shakespeare by the edition it
  quotes, so this is a dating dispute, not an antedating.
- **Not yet settled.** No matching OED entry (most phrases), an OED date later
  than 1623 (the factsheet is about another sense), or an unreviewed phrase.
  A phrase with no earlier EEBO match isn't promoted: the phrase search misses
  some spellings (*hartes content*).

**Reviews.** Step 3 read 30 terms (`antedating_sample.csv`, verdicts accepted
by Andy). The scaled pass (`antedating_scale.csv`, `16_scale_review.py`) read
the earliest 8 matches for every other word claim the OED still gives to
Shakespeare; its verdicts are Claude's readings, not yet second-read.

**Citations.** Who wrote each earlier passage, and the book, come from a
hand-checked sheet (`data/raw/antedating_display.csv`): TCP catalogue author
fields list every name on a title page. Dates and ESTC numbers come from the
TCP catalogue records, which derive from ESTC; the live ESTC (data.cerl.org)
sits behind a bot check and wasn't queried. A date in brackets is the
cataloguer's inference.

**Collaborative plays.** Scene attributions (Fletcher, Middleton, Peele,
Wilkins) are not checked. An entry from a collaborative play is treated as
Shakespeare's, as Crystal and the OED treat it.

## Spelling normalisation (EEBO-TCP)

Text is taken from the transcription only:

- the catalogue block is dropped;
- passages tagged as another language are dropped;
- illegible letters become "•";
- the TCP's mid-word line-break marks (¦ ∣) are removed so split words
  rejoin;
- inline tags (superscripts, page breaks) don't split words.

**Strict key** (counts as a match):

- lower case, long s → s, vv → w, v → u, j → i;
- hyphens and apostrophes inside a word removed.

**Loose key** (finds candidates only), which adds:

- y → i;
- macron vowels expanded (ō → on);
- final -ck → -c;
- z → s;
- doubled letters collapsed, except *ii*, because y → i would otherwise make
  "dying" look like "ding";
- a final -e dropped from words of three or more letters.

**Inflections.**

- Verbs: -s, -es, -d, -ed, -ing, -eth, -est, -th, -st.
- Nouns: -s, -es.
- Final -e may drop before an ending, y may become i, and a final consonant
  may double.

**Compounds** match joined, hyphenated or spaced.

**Known limits.**

- Words with an illegible letter can't match (counted as possible misses).
- A form search can't tell senses apart. *Hand*, *old* and *should* are in
  the frame for new senses, so their EEBO counts say nothing about the sense.

## Frequency

- **1800–2022 (Ngram).** Base form only, case-insensitive, with British and
  American spellings summed. Converted to per million, a 3-year centred
  mean, and share of the term's own peak.
- **1600s (EEBO-TCP).** Matches per million words by decade. These are
  unreviewed until the manual review.
- **The 1700s** are a gap. Ngram before 1800 can't be audited, and the open
  ECCO-TCP corpus is too small for stable rates.

**Trajectories** come from the Ngram curve from 1820 (1800–19 is too thin
to set a peak), as an 11-year mean:

- **thriving:** the 2015–22 mean is at least 75% of the peak;
- **declining:** 25–75% of the peak;
- **faded:** below 25% of the peak, and not common today (a word that is
  common today but below 25% of its Ngram peak is "past its peak");
- **revived:** some year below 25% of the peak, with highs of 50% or more
  both before and after it.

**Today, for words** (wordfreq Zipf):

- common at 3.0 or above;
- uncommon 2.0–3.0;
- archaic between 0 and 2.0;
- extinct when absent.

Compounds are scored only by their joined spelling. One never written as a
single word is left unrated rather than called extinct.

**Today, for phrases** (Ngram 2015–22 mean per million):

- common at 0.05 or above;
- uncommon 0.005–0.05;
- archaic below that.

Phrases are rarer per word than single words, so they get their own cut
points.

## Comparing writers (the corpus measure)

The OED's counts of first citations reflect how closely its readers read
each author. The corpus measure applies one rule to one corpus for five
writers: Shakespeare, Marlowe, Jonson, Nashe and Spenser.

**Texts.**

- Each writer's texts are chosen by hand in `data/raw/writer_texts.csv`,
  with a reason for every exclusion.
- Catalogue headers credit Shakespeare and Marlowe with apocrypha (*The
  Troublesome Reign*, *Locrine*, *The London Prodigal*). Those are excluded,
  along with collaborations, reprints, anthologies and "attributed" tracts.
- Texts are dated by first printing. Where the TCP copy is a later edition,
  the first printing year is used and noted.
- The 1623 Folio is kept whole, so its collaborative plays count as
  Shakespeare's.

**Words.**

- A word is a loose spelling key with one inflectional ending stripped, so
  "ransomd" and "ransomed" count as one word.
- A word is *first* in a writer when the earliest year it occurs in EEBO-TCP
  (to 1640) is the year of one of that writer's texts, and every text with it
  in that year is theirs.
- The word must appear in lower case at least once, to drop names.

**Three rates.** Each is distinct first words per 20,000 running words of the
writer, from 500 random draws of 100 passages, given as a mean and the
middle 95%.

- **raw:** every first word. This is dominated by printing errors, words run
  together, untagged Latin and nonce forms, so it mostly measures printers
  and spelling, not coinage.
- **still English:** the first word is still an English word today (it
  matches a word in wordfreq's English list, Zipf ≥ 1).
- **taken up:** at least two texts to 1700 that the catalogue doesn't credit
  to the writer also use it.

**Precision adjustment.**

- For each writer and filtered measure, 40 first words are drawn at random
  and labelled by a person: genuine word, spelling of an older word, error,
  foreign, name or unsure.
- Each rate is multiplied by the share labelled genuine. Its range is the
  rate's range times the 95% Wilson interval of that share, which is
  conservative.
- Precision differs by writer (about 0.75 for Nashe, 0.45–0.5 for Jonson),
  which is why the raw rates can't be compared directly.

**Composition-date sensitivity.**

- Shakespeare's plays are also scored dated by composition (Crystal's
  chronology).
- The Folio is split into its 36 plays, and each quarto is assigned its
  play.
- A word counts when nothing printed before that year contains it.
- Everyone else stays dated by print, so this is an upper bound for
  Shakespeare.

**Limits.**

- Dating by print works against Shakespeare: words first printed in the 1623
  Folio compete with everything printed before 1623, even though the plays
  were written earlier.
- Marlowe's surviving corpus is small (about 108,000 words), so his range is
  wide.
- Spenser revived old words on purpose, and some of his archaisms first
  reach print through him.
- The stemmer is crude: it can merge distinct words and miss irregular forms.

## Meaning shifts

The cards in section 6 quote two Wiktionary senses per word, at a stored
revision (`15_meaning_senses.py`, `data/raw/meaning_shifts.csv`): the sense
Shakespeare's line uses, and the word's main sense today. Which sense a line
uses is our reading; the OED's sense entries haven't been checked. Words
whose Shakespearean sense Wiktionary doesn't record (*advertising*,
"attentive"; *informal*, "deranged") were left out rather than glossed by us.

## Quotations

`17_check_quotes.py` checks every quotation on the page: Shakespeare's lines
against the Folger text at the cited reference, and each earlier passage
against the EEBO-TCP transcription it comes from. Folger modernises spelling
(American spellings: *honor*, *installment*); quotations follow it.

## The paste tool

The tool matches word forms in the reader's text, so it only uses claims a
form can safely stand for. A word is left out if any of these apply:

- **New sense:** the claim is a new sense of an older word, shown by a
  sense gloss or an earlier use in another sense.
- **Older homograph:** the same spelling is an older OED entry in another
  part of speech ("cow" the verb vs the animal).
- **Participle:** it's a participial adjective whose verb is older
  ("defeated").
- **Old word:** it's antedated to before 1550, meaning it was an old word,
  not a new one.
- **Hand-kept exclusions:** listed in `data/raw/paste_tool_exclude.csv`, each
  with a reason (Shakespeare's "fap" isn't the modern slang).

Matching runs entirely in the reader's browser. Nothing typed is stored or
sent anywhere.

## Limitations

- **OED.** The public factsheet reports the earliest evidence for an entry,
  not for each sense. Sense-level claims need the subscription pages, which
  are checked by hand.
- **Crystal's snapshot** is from July 2017. Entries outside the core keep
  that date.
- **EEBO-TCP** is print only, is the TCP's selection of books, and has
  catalogue dates that can be wrong. Every antedating shown in the story is
  read in context, with its date and ESTC number from the TCP catalogue.
- **Folger** prints modern American spelling. Locating OED headwords in it
  allows for that (honor/honour, o'er/over, -ense/-ence).
