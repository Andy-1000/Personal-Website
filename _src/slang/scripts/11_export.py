"""Write compact JSON for the front end to src/data/.

  terms.json     every term's metadata (loaded with the page)
  series.json    curves, as share of peak x 1000 rounded to integers, only for
                 each term's primary source (loaded lazily by the explorer and
                 charts that need it)
  extras.json    the special series some sections draw: "groovy" in both
                 corpora, the informality index, and the survival curves
  events.json    dated, sourced events (coinages, brand use, dictionaries)

Nothing in data/placeholder/ is ever read here.
"""

from __future__ import annotations

import json
from datetime import date

import numpy as np
import pandas as pd

from common import FRONTEND, PROCESSED, RAW

GEN = [
    {"id": "older", "name": "Before 1883", "born": [None, 1882]},
    {"id": "lost", "name": "Lost Generation", "born": [1883, 1900]},
    {"id": "greatest", "name": "Greatest Generation", "born": [1901, 1927]},
    {"id": "silent", "name": "Silent Generation", "born": [1928, 1945]},
    {"id": "boomers", "name": "Baby Boomers", "born": [1946, 1964]},
    {"id": "genx", "name": "Gen X", "born": [1965, 1980]},
    {"id": "millennials", "name": "Millennials", "born": [1981, 1996]},
    {"id": "genz", "name": "Gen Z", "born": [1997, 2012]},
    {"id": "genalpha", "name": "Gen Alpha", "born": [2013, 2024]},
]


def num(x, nd=None):
    if x is None or (isinstance(x, float) and np.isnan(x)) or x == "":
        return None
    x = float(x)
    return round(x, nd) if nd is not None else int(round(x))


def quantise(v: pd.Series) -> list:
    return [None if pd.isna(x) else int(round(x * 1000)) for x in v]


def main() -> None:
    FRONTEND.mkdir(parents=True, exist_ok=True)
    t = pd.read_csv(PROCESSED / "terms.csv", keep_default_na=False)
    terms = []
    for _, r in t.iterrows():
        terms.append({
            "id": r["id"], "term": r["term"], "def": r["definition"], "ex": r["example_sentence"],
            "att": num(r["first_attested_year"]), "attSrc": r["attestation_source"],
            "attBasis": r["attestation_basis"], "pop": num(r["popularised_year"], 1),
            "popBasis": r["popularised_basis"], "peak": num(r["peak_year"], 1),
            "fall": num(r["fall"], 1), "revived": num(r["revived"], 1),
            "gen": r["associated_generation"], "genBasis": r["generation_basis"],
            "genSrc": r["generation_source"] or None,
            "origin": [o for o in r["origin_community"].split("|") if o],
            "originConf": r["origin_confidence"] or None, "originSrc": r["origin_source"] or None,
            "originNote": r["origin_note"] or None,
            "status": r["status"], "curve": r["curve_source"] or None, "q": r["curve_quality"],
            # The phrase actually counted in books, where it differs from the term
            # ("okay" for OK, "really cool" for cool), so charts can say so.
            "query": (r["ngram_query"] if r["curve_source"] == "ngram"
                      and r["ngram_query"].lower() != r["term"].lower() else None),
            "region": r["region"], "sensitive": bool(r["editorial_note"]),
            "notes": r["notes"] or None,
        })
    meta = {"built": date.today().isoformat(), "generations": GEN}
    (FRONTEND / "terms.json").write_text(json.dumps({"meta": meta, "terms": terms},
                                                    ensure_ascii=False, separators=(",", ":")),
                                         encoding="utf-8")

    series = {"ngram": {"start": 1850, "step": "year", "terms": {}},
              "trends": {"start": "2004-01", "step": "month", "terms": {}},
              "wiktionary": {"start": "2015-07", "step": "month", "terms": {}}}
    ng = pd.read_csv(PROCESSED / "series_ngram.csv")
    full = pd.Series(range(1850, 2023))
    for tid, g in ng.groupby("term_id"):
        if tid in set(t[t["curve_source"] == "ngram"]["id"]):
            s = g.set_index("year")["share"].reindex(full.values)
            series["ngram"]["terms"][tid] = quantise(s)
    for name in ("trends", "wiktionary"):
        path = PROCESSED / f"series_{name}.csv"
        if not path.exists():
            continue
        df = pd.read_csv(path)
        months = pd.period_range(series[name]["start"], df["month"].max(), freq="M").astype(str)
        series[name]["end"] = df["month"].max()
        for tid, g in df.groupby("term_id"):
            if tid in set(t[t["curve_source"] == name]["id"]):
                series[name]["terms"][tid] = quantise(g.set_index("month")["share"].reindex(months))
    (FRONTEND / "series.json").write_text(json.dumps(series, separators=(",", ":")), encoding="utf-8")

    raw = pd.read_csv(RAW / "ngram" / "ngram_long.csv")
    g = raw[(raw["query"] == "groovy") & (raw["year"] >= 1900)]
    groovy = {c: [round(v * 1e6, 4) for v in grp.sort_values("year")["freq"]
                  .rolling(5, center=True, min_periods=3).mean()]
              for c, grp in g.groupby("corpus")}
    diag = pd.read_csv(RAW / "ngram" / "diagnostics_long.csv")
    diag = diag[diag["year"] >= 1920].pivot(index="year", columns="query", values="freq") * 1e6
    diag = diag.rolling(5, center=True, min_periods=3).mean()
    extras = {
        "groovy": {"start": 1900, "perMillion": groovy},
        "informality": {"start": 1920, "perMillion": {c: [round(v, 1) for v in diag[c]]
                                                      for c in diag.columns}},
        "survival": json.loads((PROCESSED / "survival.json").read_text(encoding="utf-8")),
    }
    (FRONTEND / "extras.json").write_text(json.dumps(extras, separators=(",", ":")), encoding="utf-8")

    ev = pd.read_csv(RAW / "events.csv", keep_default_na=False)
    (FRONTEND / "events.json").write_text(ev.to_json(orient="records", force_ascii=False),
                                          encoding="utf-8")
    total = sum(p.stat().st_size for p in FRONTEND.glob("*.json"))
    for p in sorted(FRONTEND.glob("*.json")):
        print(f"{p.name:<14} {p.stat().st_size / 1024:7.1f} KB")
    print(f"{'total':<14} {total / 1024:7.1f} KB (budget 1024 KB)")
    if total > 1024 * 1024:
        raise SystemExit("front-end JSON exceeds the 1 MB budget")


if __name__ == "__main__":
    main()
