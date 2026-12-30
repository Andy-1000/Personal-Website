"""Scaling the antedating search: every word claim the OED still gives to Shakespeare.

Step 3 reviewed 30 terms. This sheet covers the rest of the core entries whose
status is first_in_shakespeare and whose claim a spelling search can test (no
sense label, no older homograph): for each one with EEBO-TCP matches before the
start of the play's date range, the earliest 8 are listed, strict tier first.
Texts credited to Shakespeare are left out.

Same columns and verdicts as antedating_sample.csv (see data/manual-review/README.md).
`proposed` and `verdict` hold Claude's reading (October 2026), not yet confirmed
by a second reader. A "same" verdict only ever makes a term a *possible*
antedating in the story, because the OED's own entry still names Shakespeare.

  python 16_scale_review.py          write the sheet (refuses to overwrite verdicts)
  python 16_scale_review.py --apply  fill proposed/verdict from READINGS below
"""

from __future__ import annotations

import json
import sys

import pandas as pd

from common import PROCESSED, REVIEW

PER_TERM = 8
SHEET = REVIEW / "antedating_scale.csv"

# Claude's readings: a default verdict per term, with overrides by TCP ID.
READINGS: dict[str, tuple[str, str, dict[str, tuple[str, str]]]] = {
    "k022": ("false", "Sessa, a place or a person", {}),
    "k030": ("false", "\"ouer abrook\": over a brook", {}),
    "k038": ("other", "arouse = to water or sprinkle (from French arroser), a different word", {}),
    "k041": ("other", "figurative: rousing someone to repentance; Shakespeare's is waking from sleep", {}),
    "k043": ("other", "\"bandit\" = banded together (Scots past participle)", {"A00990": ("false", "Italian")}),
    "k045": ("other", "the verb (\"have almost beggared us\"), not the adjective", {}),
    "k047": ("other", "the soil was stained with blood: a verb phrase, not the compound", {}),
    "k048": ("other", "bounded (\"butted and bonded\") or bounded, as a horse", {"A14016": ("false", "an errata list")}),
    "k056": ("unsure", "the mythical people; whether this is the OED's sense needs the full entry", {}),
    "k057": ("same", "an orchard \"circummured\" with walls: the same sense", {}),
    "k068": ("unsure", "Sidney's \"condoling cause\" could be adjective or gerund", {}),
    "k074": ("other", "the verb (crushed to pieces), not \"crushed\" = forced", {}),
    "k075": ("other", "the verb (culled out)", {"A00005": ("false", "\"culled\" = called"),
                                                 "A03337": ("false", "\"culled\" = embraced (coll)")}),
    "k078": ("same", "\"his dauntless mind\": the same sense", {}),
    "k097": ("false", "\"end. All\" across a sentence break", {}),
    "k115": ("false", "flawed = flayed (skinned)", {"A19799": ("other", "flayed, figuratively: fleeced")}),
    "k142": ("same", "impede = hinder, the same sense", {"A81935": ("unsure", "catalogue year 1600 looks wrong: mentions Prynne (1640s)")}),
    "k151": ("same", "\"invitation\" to prayer, to repentance: the same sense", {}),
    "k155": ("other", "the verb jaunce (to make a horse prance)", {"A02136": ("false", "Iaunce = lance"),
                                                                   "A11417": ("false", "Iaunce = lance"),
                                                                   "A16466": ("false", "Iaunces = jaundice")}),
    "k175": ("same", "\"the woods are noiseless\": the same sense", {}),
    "k191": ("false", "plantain, or a French headword", {"A03448": ("false", "a name, Plantagenet")}),
    "k194": ("false", "impudency with an illegible letter", {}),
    "k200": ("same", "\"always reeling ripe and drowned in drunkenness\": the same sense", {}),
    "k201": ("false", "Latin", {}),
    "k206": ("other", "the verb (sacked the town)", {"A00471": ("other", "put in sacks"),
                                                       "A18528": ("other", "put in sacks; sacked friars")}),
    "k209": ("false", "sanctuaries", {}),
    "k219": ("false", "shetted = shut", {"A03032": ("unsure", "a couple \"sheeted\" for penance: wrapped in a sheet, but a verb participle")}),
    "k220": ("unsure", "participle (\"sheltered and so unknown\"): adjective or verb?", {}),
    "k231": ("false", "a comic name, Sir Squibble Squabble", {}),
    "k238": ("same", "tardiness = slowness, the same sense", {}),
    "k245": ("unsure", "\"impiety and transcendence\": excess, not clearly Shakespeare's sense", {}),
    "k259": ("other", "literal: stirrups of unvarnished iron; Shakespeare's is figurative (plain)", {}),
    "k266": ("other", "the verb (the moon waned)", {"A14705": ("false", "waned = weaned"),
                                                      "A05017": ("false", "waned = weaned")}),
    "k388": ("other", "\"set his fancy free\": a verb phrase, not the adjective", {}),
}


def build() -> pd.DataFrame:
    k = pd.read_parquet(PROCESSED / "eebo_kwic.parquet")
    texts = pd.read_csv(PROCESSED / "eebo_texts.csv.gz", dtype={"tcp_id": str},
                        usecols=["tcp_id", "author", "title"])
    shak = set(texts[texts["author"].fillna("").str.contains("Shakespeare")]["tcp_id"])
    k = k.merge(texts, on="tcp_id", how="left")
    core = json.loads((PROCESSED / "core_full.json").read_text(encoding="utf-8"))  # full records
    done = set(pd.read_csv(REVIEW / "antedating_sample.csv", dtype=str)["core_id"])
    rows = []
    for e in core:
        if e["status"] != "first_in_shakespeare" or e["id"] in done or e["senseClaim"] or e["formAmbiguous"]:
            continue
        t = ("p:" if e["kind"] == "phrase" else "h:") + e["term"]
        sub = k[(k["target"] == t) & (k["year"] < e["playStart"]) & ~k["tcp_id"].isin(shak)]
        sub = sub.sort_values(["strict", "year"], ascending=[False, True]).head(PER_TERM)
        for h in sub.itertuples():
            rows.append({"group": "scale_first", "core_id": e["id"], "term": e["term"], "play": e["play"],
                         "play_start": e["playStart"], "tier": "strict" if h.strict else "loose",
                         "tcp_id": h.tcp_id, "year": h.year, "author": h.author if isinstance(h.author, str) else "",
                         "title": (h.title if isinstance(h.title, str) else "")[:160], "left": h.left,
                         "match": h.form, "right": h.right, "proposed": "", "verdict": "", "notes": ""})
    return pd.DataFrame(rows)


def apply() -> None:
    s = pd.read_csv(SHEET, dtype=str, keep_default_na=False)
    for i, r in s.iterrows():
        if r["verdict"]:
            continue  # never overwrite a filled-in verdict
        default, note, overrides = READINGS[r["core_id"]]
        v, n = overrides.get(r["tcp_id"], (default, note))
        s.loc[i, ["proposed", "verdict", "notes"]] = [v, v, n]
    s.to_csv(SHEET, index=False)
    print(s.groupby("verdict").size().to_dict())
    same = s[s["verdict"] == "same"].sort_values("year").groupby("term").head(1)
    print(same[["term", "year", "author", "match"]].to_string(index=False))


def main() -> None:
    if "--apply" in sys.argv:
        apply()
        return
    if SHEET.exists() and (pd.read_csv(SHEET, dtype=str, keep_default_na=False)["verdict"] != "").any():
        sys.exit(f"{SHEET.name} already has verdicts; not overwriting")
    out = build()
    out.to_csv(SHEET, index=False)
    print(f"{len(out)} rows, {out['core_id'].nunique()} terms")


if __name__ == "__main__":
    main()
