# Step 3: the antedating search on 30 terms

The question for this step: can a spelling-normalised search of EEBO-TCP find
earlier uses of "Shakespeare coinages" reliably enough to scale up?

## What was run

Thirty terms were drawn from the core with a fixed seed:

- **10 words the OED now dates earlier than Shakespeare.** This checks
  recall: does the search find the OED's own evidence?
- **10 words the OED still gives to Shakespeare.** This is where false
  positives would show up.
- **10 phrases.**

Each term is a claim a spelling search can test. No new senses of older
words, no participial adjectives, and no older entry with the same spelling.
For each term, the earliest 30 strict-spelling and 10 loose-spelling matches
before the start of the play's date range are listed, with texts credited to
Shakespeare left out. That's 377 rows in all.

`data/manual-review/antedating_sample.csv` holds every match, with Claude's
first reading in `proposed` and a note. **The `verdict` column is yours.**
`antedating_terms.csv` has one line per term.

## How good is the search?

| Tier | Real earlier use | Same form, other sense or word | Outright false match | Unsure | Rows |
|---|---|---|---|---|---|
| strict spelling | 90 (31%) | 159 (54%) | 41 (14%) | 4 | 294 |
| loose spelling | 30 (36%) | 23 (28%) | 28 (34%) | 2 | 83 |

- **The strict key works as designed.** It cuts outright junk (Latin,
  abbreviations, collisions) from a third of matches to a seventh.
- **The main error is meaning, not spelling.** Most matches are the right
  form in the wrong sense or as another word:
  - Latin *homo*;
  - the old adverb *forward*;
  - "a lonely", meaning *only*;
  - "Tranquil.", abbreviating Suetonius Tranquillus;
  - the centaur Nessus.

  No spelling rule fixes that, so **the search can only propose
  candidates**. Every antedating the story shows has to be read in context,
  as the plan said.
- **Recall.** Of the 10 terms the OED already antedates, the search found
  the OED's own evidence for 4 (*hell-born*, *acutely*, *tranquil*,
  *Acheron*), and probably a fifth (*outbreak*, in a later edition of the
  same translation). The misses each have a reason:
  - the evidence isn't in print: *out-burn* (a Wycliffite manuscript);
  - the evidence is in Scots: *farm-house*, although nine other earlier
    uses turned up;
  - the evidence is outside the matches found: *figo*;
  - the term should never have been drawn: *homo* (Latin) and *forward*
    (older homograph).

## What it found

**Antedated, consistent with the OED today:**

- *hell-born*: Greene, 1589
- *tranquil*: Tiptoft's Cicero, printed 1481
- *Acheron*: Gower, printed 1483
- *farm-house*: from 1569

**Phrases that were already in print:**

- "laughing stock": 34 uses from 1534
- "infinite variety": from 1565
- "eat (someone) out of house and home": from 1578
- "truth will out": from 1559

**Possible new antedatings, earlier than the OED's own earliest:**

- ***acutely*:** Robert Abbot, 1594, "dealt very acutely and wittely". The
  OED's earliest is Fitzgeffry, 1596.
- ***unbosom*:** Spenser, *The Faerie Queene* (1590), "all the sleights
  vnbosomd in his hart". The OED's earliest is Shakespeare, 1598, and *Love's
  Labour's Lost* is c.1593–5.

Both need the OED's sense-level quotations (the QUT sign-in) before we claim
anything. The wording would be "found in EEBO-TCP", never "discovered".

**Disputed:**

- ***full circle*:** used figuratively for a cycle returning to its start by
  Harvey (1597) and La Primaudaye (1601), before *King Lear*.
- **"cakes and ale":** Sabie (1595), but as literal food.

**Still Shakespeare's, in EEBO-TCP:**

- *unfool*, *inauspicious*, *laughable*, *sneak-up*, *scrippage*, *fap*
- *lonely* in the sense "solitary"
- "beast with two backs", "all the world's a stage", "slings and arrows",
  "what's in a name", "sound and fury"

## Changes before scaling up

1. The older-homograph check now reads OED dates given as "Old English" or
   "Middle English" (that's how *forward* slipped through).
2. Headwords that are also Latin words (*homo*, *figo*) should be screened.
   Most of their matches sit inside Latin passages the TCP didn't tag.
3. Loose-tier matches are capped at 10 per term. They add recall (spaced
   compounds, "laughyng stock") but a third of them are junk.
4. Scaling to all 400 core entries would produce about 6,000 rows. A
   realistic plan is to read every row only for terms the story features,
   and report the rest as counts of "candidate matches, unreviewed".

## What I need from you

- **Confirm or overrule the verdicts**, especially the 126 rows marked
  `same` or `unsure`. Those are the claims the story would make. The
  `notes` column says why each was proposed.
- **Should a phrase count as antedated** when it was in print before
  Shakespeare in the same sense ("infinite variety", "laughing stock")? The
  attribution rules say yes.
- **Sign in to the OED through QUT** in the browser pane, so the two
  possible new antedatings and the sense-level entries can be checked.
