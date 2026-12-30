"""How common is each frame headword today? wordfreq Zipf scores, English 'best' list.

Zipf = log10(frequency per billion words): 6 is "the", 3 is one per million
words, 0 means wordfreq has never seen it. wordfreq's data stops in 2021.

A compound is scored by its joined spelling (eyeball, lacklustre), taking the
higher of British and American spellings. Phrases get no score here: wordfreq's
multiword estimates aren't reliable, so phrases are rated from Ngram instead.

`status_auto` (thresholds chosen after looking at the distribution, and
documented in METHODOLOGY.md):
  common     Zipf >= 3.0   about once per million words or more
  uncommon   2.0 - 3.0
  archaic    0 < Zipf < 2.0
  extinct    Zipf = 0      not in wordfreq at all
  unrated    a compound never written solid (to-be, be-all); rated from Ngram

This rates the *form*. Many frame entries are a new sense of an older word
("critical" meaning censorious), so for core entries a person confirms the
status of the sense in the manual review.
"""

from __future__ import annotations

import re

import pandas as pd
from wordfreq import zipf_frequency

from common import PROCESSED
from textmatch import headword_parts

CUTS = [(3.0, "common"), (2.0, "uncommon"), (0.0001, "archaic")]


def us_spellings(word: str) -> set[str]:
    """British -> American variants, since wordfreq counts them separately."""
    out = {word}
    out.add(re.sub(r"our", "or", word))
    out.add(re.sub(r"([^aeiou])re$", r"\1er", word))
    out.add(re.sub(r"is(e|ed|ing|ation)$", r"iz\1", word))
    out.add(re.sub(r"ll(ed|ing|er)$", r"l\1", word))
    out.add(word.replace("grey", "gray"))
    return out


def zipf(headword: str) -> tuple[float, str]:
    """Score single words as they are and compounds by their joined spelling only.

    wordfreq splits "eye-ball" and "to be" into separate tokens and returns an
    estimate for the sequence, which makes "to-be" or "be-all" look as common as
    "to" and "be". So compounds count only when written as one word (eyeball,
    lacklustre); a compound never written solid scores 0 here and is rated from
    Ngram later.
    """
    parts = headword_parts(headword.replace("’", "'"))
    if not parts:
        return 0.0, ""
    form = "".join(p.replace("'", "") for p in parts)
    return max((zipf_frequency(f, "en"), f) for f in us_spellings(form))


def status(z: float) -> str:
    for cut, name in CUTS:
        if z >= cut:
            return name
    return "extinct"


def main() -> None:
    frame = pd.read_csv(PROCESSED / "frame.csv", dtype=str, keep_default_na=False)
    rows = []
    for head in frame["headword"].unique():
        z, form = zipf(head)
        compound = len(headword_parts(head)) > 1
        st = "unrated" if (compound and z == 0) or "[" in head else status(z)
        rows.append({"headword": head, "zipf": round(z, 2), "zipf_form": form, "status_auto": st})
    df = pd.DataFrame(rows)
    df.to_csv(PROCESSED / "wordfreq.csv", index=False, encoding="utf-8")
    print(df["status_auto"].value_counts().to_string())
    print(df.sort_values("zipf", ascending=False).head(25)[["headword", "zipf"]].to_string(index=False))


if __name__ == "__main__":
    main()
