"""Step 3: the 30-term antedating sample, laid out for a person to read.

Three groups of ten, drawn from the core (fixed seed):
  oed_earlier   the OED's current earliest evidence is another writer, dated
                before the play. Does our EEBO search find that evidence too?
                (a recall check on the spelling rules)
  oed_shakesp   the OED still has Shakespeare first. Does EEBO turn up anything
                earlier? (where false positives would show up)
  phrase        phrases from phrase_search_terms.csv

Only claims a spelling search can test are drawn: no sense label, no earlier
other-sense date, no other OED entry with the same spelling dated before the
play (accuse, n. vs the much older verb), and no participial adjective whose
verb is older (surfeited, exacting).

For each term, EEBO matches in texts dated before the *start* of the play's
date range are listed: the earliest 30 strict-tier and earliest 10 loose-tier. Texts
credited to Shakespeare are left out. A person fills in `verdict`:
  same      the same word in the same sense: a genuine earlier use
  other     the same form in another sense
  false     a spelling collision or mis-transcription, not this word
  unsure
`proposed` holds a first-pass reading by Claude, to be confirmed or overruled.

Outputs data/manual-review/antedating_sample.csv (one row per match) and
data/manual-review/antedating_terms.csv (one row per term, with the OED's
evidence alongside the earliest EEBO match).
"""

from __future__ import annotations

import json
import re

import pandas as pd

from common import PROCESSED, REVIEW

SEED = 20261005
PER_GROUP = 10
MAX_STRICT = 30  # earliest strict-tier matches listed per term
MAX_LOOSE = 10   # earliest loose-tier matches listed per term


def older_homograph(r) -> bool:
    """Another OED entry with the same spelling (another part of speech) dated before the play.

    For "accuse, n." the verb is centuries older, so EEBO hits for the form
    "accuse" are the verb and can't test the noun.
    """
    try:
        items = json.loads(r["candidates"]) if r["candidates"] else []
    except ValueError:
        return False
    own = r["oed_slug"]
    for it in items:
        if it["slug"] == own or not it["slug"].startswith(own.rsplit("_", 1)[0] + "_"):
            continue
        d = it["dates"]
        year = 1000 if "Old English" in d else 1300 if "Middle English" in d else None
        m = re.search(r"(\d{3,4})", d)
        if m:
            year = int(m.group(1))
        if year is not None and year < (r["start"] if r["start"] == r["start"] else 9999):
            return True
    return False


def main() -> None:
    core = pd.read_csv(PROCESSED / "core_candidates.csv", dtype=str, keep_default_na=False)
    oed = pd.read_csv(PROCESSED / "oed_factsheets.csv", dtype=str, keep_default_na=False)
    kwic = pd.read_parquet(PROCESSED / "eebo_kwic.parquet")
    texts = pd.read_csv(PROCESSED / "eebo_texts.csv.gz", dtype={"tcp_id": str},
                        usecols=["tcp_id", "author", "title", "imprint_date", "stc", "is_shakespeare"])

    works = pd.read_csv(PROCESSED / "works.csv", dtype=str, keep_default_na=False)
    c = core.merge(oed[["core_id", "oed_label", "oed_slug", "candidates", "entry_status", "earliest_when",
                        "earliest_year", "earliest_author", "shakespeare_earliest"]], on="core_id", how="left").fillna("")
    starts = pd.to_numeric(works.set_index("crystal_code")["year_start"], errors="coerce")
    ends = pd.to_numeric(works.set_index("crystal_code")["year_end"], errors="coerce")
    c["start"] = c["fru_play"].map(starts)
    c["play_year_start"] = c["start"].astype("Int64").astype(str)
    c["play_year_end"] = c["fru_play"].map(ends).astype("Int64").astype(str)
    c["oed_year"] = pd.to_numeric(c["earliest_year"], errors="coerce")
    c["older_homograph"] = c.apply(older_homograph, axis=1)
    participial = c["headword"].str.contains(r"(?:ed|ing)$") & c["pos"].isin(["adj", "n", "adv"])
    word_level = ((c["kind"] == "word") & (c["other_sense_year"] == "") & (c["sense_hint"] == "")
                  & (c["crystal_group"] != "") & ~c["older_homograph"] & ~participial)
    earlier = c[word_level & (c["shakespeare_earliest"] == "False") & (c["oed_year"] < c["start"])]
    still = c[word_level & (c["shakespeare_earliest"] == "True")]
    phr = c[c["kind"] == "phrase"]
    picks = pd.concat([
        earlier.sample(min(PER_GROUP, len(earlier)), random_state=SEED).assign(group="oed_earlier"),
        still.sample(min(PER_GROUP, len(still)), random_state=SEED).assign(group="oed_shakesp"),
        phr.sample(min(PER_GROUP, len(phr)), random_state=SEED).assign(group="phrase"),
    ])
    picks["target"] = picks.apply(lambda r: ("p:" if r["kind"] == "phrase" else "h:") + r["headword"], axis=1)

    k = kwic.merge(texts, on="tcp_id", how="left")
    k = k[k["is_shakespeare"].astype(str) != "True"]
    rows, terms = [], []
    for _, p in picks.iterrows():
        allhits = k[(k["target"] == p["target"]) & (k["year"] < p["start"])].sort_values("year")
        hits = pd.concat([allhits[allhits["strict"]].head(MAX_STRICT), allhits[~allhits["strict"]].head(MAX_LOOSE)])
        for _, h in hits.iterrows():
            rows.append({"group": p["group"], "core_id": p["core_id"], "term": p["headword"],
                         "play": p["fru_play"], "play_start": int(p["start"]),
                         "tier": "strict" if h["strict"] else "loose", "tcp_id": h["tcp_id"],
                         "year": int(h["year"]), "author": h["author"], "title": str(h["title"])[:120],
                         "left": h["left"][-110:], "match": h["form"], "right": h["right"][:110],
                         "proposed": "", "verdict": "", "notes": ""})
        first = hits.sort_values("year").head(1)
        terms.append({"group": p["group"], "core_id": p["core_id"], "term": p["headword"],
                      "play": p["fru_play"], "play_dates": f"{p['play_year_start']}-{p['play_year_end']}",
                      "oed_entry": p["oed_label"], "oed_status": p["entry_status"],
                      "oed_earliest": f"{p['earliest_when']} {p['earliest_author']}".strip(),
                      "eebo_matches_before_play": len(k[(k["target"] == p["target"]) & (k["year"] < p["start"])]),
                      "eebo_strict_before_play": int(((k["target"] == p["target"]) & (k["year"] < p["start"]) & k["strict"]).sum()),
                      "eebo_earliest": (f"{int(first['year'].iloc[0])} {first['author'].iloc[0]}" if len(first) else ""),
                      "found_oed_evidence": "", "summary": ""})
    REVIEW.mkdir(parents=True, exist_ok=True)
    t = pd.DataFrame(terms)
    sheet, term_sheet = REVIEW / "antedating_sample.csv", REVIEW / "antedating_terms.csv"
    if sheet.exists() and (pd.read_csv(sheet, dtype=str, keep_default_na=False)[["proposed", "verdict"]] != "").any().any():
        raise SystemExit("antedating_sample.csv has been reviewed; refusing to overwrite it (move it aside first)")
    pd.DataFrame(rows).to_csv(sheet, index=False, encoding="utf-8")
    t.to_csv(term_sheet, index=False, encoding="utf-8")
    print(t[["group", "term", "play", "oed_earliest", "eebo_matches_before_play", "eebo_strict_before_play", "eebo_earliest"]].to_string())
    print(f"{len(rows)} match rows to review")


if __name__ == "__main__":
    main()
