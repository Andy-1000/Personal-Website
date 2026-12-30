"""Choose the core: the ~400 entries that get the full schema and hand checks.

The draw uses only the frame, wordfreq and the lead lists, never the EEBO
results, so the sample can't lean towards words that happen to have early hits.

  popular     every frame entry whose headword is on a popular "Shakespeare
              invented" list or is a Wiktionary lead (the claims readers know)
  common      random, from forms with Zipf >= 3.0 today         70
  uncommon    random, 2.0 - 3.0                                 35
  archaic     random, below 2.0 but present in wordfreq         30
  extinct     random, absent from wordfreq                      30
  unrated     random, compounds never written solid             15
  phrase      every phrase in phrase_search_terms.csv

Popular-list words that aren't in Crystal's frame at all are kept too, as
`lead_not_in_frame`: the OED check says whether Shakespeare was ever credited.

Outputs data/processed/core_candidates.csv and the OED lookup sheet
data/manual-review/oed_lookup.csv.
"""

from __future__ import annotations

from urllib.parse import quote

import pandas as pd

from common import PROCESSED, RAW, REVIEW

SEED = 20261005
QUOTAS = {"common": 70, "uncommon": 35, "archaic": 30, "extinct": 30, "unrated": 15}


def norm(s: str) -> str:
    return s.lower().replace("’", "'").replace("-", "").replace(" ", "")


def main() -> None:
    frame = pd.read_csv(PROCESSED / "frame.csv", dtype=str, keep_default_na=False)
    wf = pd.read_csv(PROCESSED / "wordfreq.csv", dtype={"headword": str}, keep_default_na=False)
    loc = pd.read_csv(PROCESSED / "frame_locations.csv", dtype=str, keep_default_na=False)
    wk = pd.read_csv(PROCESSED / "wiktionary.csv", dtype=str, keep_default_na=False)
    works = pd.read_csv(PROCESSED / "works.csv", dtype=str, keep_default_na=False)
    popular = pd.read_csv(RAW / "popular_word_leads.csv", dtype=str, keep_default_na=False)
    phrases = pd.read_csv(RAW / "phrase_search_terms.csv", dtype=str, keep_default_na=False)

    f = frame.merge(wf, on="headword", how="left").merge(
        loc[["frame_id", "n_hits", "refs", "filled_fru_play"]], on="frame_id", how="left")
    f = f[~f["headword"].str.contains(r"\[")]
    f["key"] = f["headword"].map(norm)

    wk_leads = set(wk.loc[wk["lead_source"] != "", "title"].map(norm))
    pop_keys = set(popular["word"].map(norm))
    f["stratum"] = ""
    f.loc[f["key"].isin(pop_keys | wk_leads), "stratum"] = "popular"
    rest = f[f["stratum"] == ""]
    for status, n in QUOTAS.items():
        pool = rest[rest["status_auto"] == status]
        pick = pool.sample(n=min(n, len(pool)), random_state=SEED)
        f.loc[pick.index, "stratum"] = status
    core = f[f["stratum"] != ""].copy()
    core["kind"] = "word"

    missing = popular[~popular["word"].map(norm).isin(set(f["key"]))]
    extra = pd.DataFrame({"headword": missing["word"], "kind": "word", "stratum": "lead_not_in_frame",
                          "note": missing["note"]})
    ph = pd.DataFrame({"headword": phrases["phrase"], "kind": "phrase", "stratum": "phrase",
                       "fru_play": phrases["play"], "note": phrases["shakespeare_wording"]})
    core = pd.concat([core, extra, ph], ignore_index=True).fillna("")
    core.insert(0, "core_id", [f"k{i:03d}" for i in range(1, len(core) + 1)])
    title = dict(zip(works["crystal_code"], works["title"]))
    core["play_title"] = core["fru_play"].map(title).fillna("")
    keep = ["core_id", "kind", "stratum", "frame_id", "headword", "pos", "homograph", "sense_hint",
            "crystal_group", "oed_status_2017", "fru_play", "play_title", "also_plays",
            "play_year_start", "play_year_end", "nru_year", "other_sense_year", "zipf",
            "status_auto", "n_hits", "refs", "note"]
    core = core[keep]
    core.to_csv(PROCESSED / "core_candidates.csv", index=False, encoding="utf-8")

    sheet = core[["core_id", "kind", "headword", "pos", "sense_hint", "fru_play", "play_year_start"]].copy()
    sheet["oed_search_url"] = "https://www.oed.com/search/dictionary/?scope=Entries&q=" + sheet["headword"].map(quote)
    for col in ["oed_entry_url", "oed_entry_status", "oed_sense", "oed_first_date", "oed_first_author",
                "oed_first_title", "shakespeare_first", "shakespeare_date_in_oed", "checked_on", "notes"]:
        sheet[col] = ""
    REVIEW.mkdir(parents=True, exist_ok=True)
    sheet.to_csv(REVIEW / "oed_lookup.csv", index=False, encoding="utf-8")

    print(core.groupby(["kind", "stratum"]).size().to_string())
    print("total:", len(core))
    w = core[core["kind"] == "word"]
    print("crystal groups in core words:", w["crystal_group"].value_counts().to_dict())


if __name__ == "__main__":
    main()
