"""Is slang dying faster? Kaplan-Meier survival of words after their peak.

"Survival" here is how long a word stays above 25% of its own peak frequency
after peaking. A word that has not fallen by the end of the data is censored
(it has survived *at least* that long); dropping such words would bias the
answer towards short lives.

Only one source is used per analysis, because the sources measure different
things and are on different scales:

  books      Ngram English Fiction, clean curves only, peak not at the edge of
             the data (a peak in 2020-22 is not a known peak). Grouped by the
             period in which each word was popularised.
  books_adj  the same, after dividing every curve by an informality index
             (mean of "yeah", "okay" and "gonna" per million, each first
             scaled to its own 1950-2022 mean). Fiction got far chattier after
             1970, which props up recent colloquial words and delays their
             fall; this checks whether the result survives removing that drift.
  online     Google Trends (else Wiktionary) curves of internet-era terms,
             survival in years after the peak month.

Known biases this cannot remove (see METHODOLOGY.md): survivorship (short-
lived early slang rarely reached print or dictionaries, so the early cohorts
are the hardy ones) and right-censoring (recent words have had little time).
"""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path

import numpy as np
import pandas as pd

from common import PROCESSED, RAW

spec = importlib.util.spec_from_file_location("cm", Path(__file__).with_name("07_curve_metrics.py"))
cm = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cm)

COHORTS = [(1900, 1939, "1900–1939"), (1940, 1969, "1940–1969"), (1970, 1999, "1970–1999")]


def kaplan_meier(durations: np.ndarray, events: np.ndarray, horizon: float, step: float) -> list[dict]:
    """S(t) at a regular grid, with the number still at risk."""
    order = np.argsort(durations)
    d, e = durations[order], events[order]
    grid = np.arange(0, horizon + step / 2, step)
    out, s = [], 1.0
    times = np.unique(d[e == 1])
    surv_at = {}
    for t in times:
        at_risk = np.sum(d >= t)
        deaths = np.sum((d == t) & (e == 1))
        s *= 1 - deaths / at_risk
        surv_at[t] = s
    for g in grid:
        past = [surv_at[t] for t in times if t <= g]
        out.append({"t": round(float(g), 2), "s": round(past[-1] if past else 1.0, 4),
                    "at_risk": int(np.sum(d >= g))})
    return out


def median_survival(curve: list[dict]) -> float | None:
    for p in curve:
        if p["s"] <= 0.5:
            return p["t"]
    return None


def informality_index() -> pd.Series:
    d = pd.read_csv(RAW / "ngram" / "diagnostics_long.csv")
    d = d[d["query"].isin(["yeah", "okay", "gonna"])].pivot(index="year", columns="query", values="freq")
    d = d.rolling(5, center=True, min_periods=3).mean()
    d = d / d.loc[1950:2022].mean()
    idx = d.mean(axis=1)  # arithmetic: a single zero year would sink a geometric mean
    idx[idx.index < 1920] = idx.loc[1920]  # pre-1920 values are dominated by misdated books
    return idx


def book_survival(terms: pd.DataFrame, adjust: bool) -> dict:
    series = pd.read_csv(PROCESSED / "series_ngram.csv")
    idx = informality_index() if adjust else None
    rows = []
    for _, t in terms[(terms["curve_source"] == "ngram") & (terms["curve_quality"] == "clean")].iterrows():
        g = series[series["term_id"] == t["id"]].sort_values("year")
        y = g["year"].to_numpy(float)
        s = g["smooth"].to_numpy(float)
        if adjust:
            s = s / idx.reindex(g["year"]).to_numpy()
        m = cm.metrics(y, s, attested=t["first_attested_year"], sustain=3, edge=3)
        if not m or m["peak_at_edge"] or np.isnan(m["popularised"]):
            continue
        end = m["fall"] if not np.isnan(m["fall"]) else m["end"]
        rows.append({"id": t["id"], "popularised": m["popularised"], "peak": m["peak"],
                     "duration": end - m["peak"], "event": int(not np.isnan(m["fall"])),
                     "rise": m["peak"] - t["first_attested_year"]})
    df = pd.DataFrame(rows)
    out = {}
    for lo, hi, label in COHORTS:
        c = df[(df["popularised"] >= lo) & (df["popularised"] <= hi)]
        if len(c) < 5:
            continue
        curve = kaplan_meier(c["duration"].to_numpy(float), c["event"].to_numpy(int), 60, 1)
        out[label] = {"n": int(len(c)), "fallen": int(c["event"].sum()),
                      "median_years_above_quarter": median_survival(curve),
                      "median_rise_years": float(c["rise"].median()),
                      "terms": sorted(c["id"]), "curve": curve}
    return out


def online_survival(terms: pd.DataFrame) -> dict:
    metrics = pd.read_csv(PROCESSED / "curve_metrics.csv")
    rows = []
    for _, t in terms[terms["curve_source"].isin(["trends", "wiktionary"])].iterrows():
        r = metrics[(metrics["term_id"] == t["id"]) & (metrics["source"] == t["curve_source"])]
        if r.empty:
            continue
        r = r.iloc[0]
        if r["peak_at_edge"]:
            continue
        end = r["fall"] if pd.notna(r["fall"]) else r["end"]
        rows.append({"id": t["id"], "source": t["curve_source"], "duration": end - r["peak"],
                     "event": int(pd.notna(r["fall"])), "left_censored": bool(r["left_censored"])})
    df = pd.DataFrame(rows)
    if df.empty:
        return {}
    curve = kaplan_meier(df["duration"].to_numpy(float), df["event"].to_numpy(int), 10, 0.25)
    return {"n": int(len(df)), "fallen": int(df["event"].sum()),
            "median_years_above_quarter": median_survival(curve), "terms": sorted(df["id"]),
            "curve": curve}


def lifespans(terms: pd.DataFrame) -> dict:
    """Each word's life as one line: from the year it took off to the year it
    faded (fell below a quarter of its peak and stayed there), or still going.

    Uses the same took-off year as the rest of the story (the curve's, or a
    documented override such as "dude" in 1990), so this chart and the river
    agree. A word that hasn't faded is censored, not dropped, and the median
    lifespan per group is a Kaplan-Meier estimate. Unlike the survival-after-
    peak analysis above, words whose peak is recent are included: a lifespan
    from take-off doesn't need a known peak.
    """
    metrics = pd.read_csv(PROCESSED / "curve_metrics.csv")
    series = pd.read_csv(PROCESSED / "series_ngram.csv")
    idx = informality_index()
    books, adj_rows = [], []
    book_terms = terms[(terms["curve_source"] == "ngram") & (terms["curve_quality"] == "clean")]
    for _, t in book_terms.iterrows():
        pop = t["popularised_year"]
        if pd.isna(pop) or pop < 1900:
            continue
        m = metrics[(metrics["term_id"] == t["id"]) & (metrics["source"] == "ngram")].iloc[0]
        fall = m["fall"] if pd.notna(m["fall"]) and m["fall"] > pop else np.nan
        books.append({"id": t["id"], "pop": float(pop), "fall": fall, "end": float(m["end"])})
        # The same, after dividing the curve by how chatty novels were.
        g = series[series["term_id"] == t["id"]].sort_values("year")
        s = g["smooth"].to_numpy(float) / idx.reindex(g["year"]).to_numpy()
        am = cm.metrics(g["year"].to_numpy(float), s, attested=t["first_attested_year"], sustain=3, edge=3)
        if am and not np.isnan(am["popularised"]):
            af = am["fall"] if not np.isnan(am["fall"]) and am["fall"] > am["popularised"] else np.nan
            adj_rows.append({"id": t["id"], "pop": am["popularised"], "fall": af, "end": am["end"]})
    online = []
    for _, t in terms[terms["curve_source"].isin(["trends", "wiktionary"])].iterrows():
        m = metrics[(metrics["term_id"] == t["id"]) & (metrics["source"] == t["curve_source"])]
        if m.empty or bool(m.iloc[0]["left_censored"]) or pd.isna(t["popularised_year"]):
            continue
        m = m.iloc[0]
        pop = float(t["popularised_year"])
        fall = m["fall"] if pd.notna(m["fall"]) and m["fall"] > pop else np.nan
        online.append({"id": t["id"], "pop": pop, "fall": fall, "end": float(m["end"])})

    def stats(rows: list[dict], horizon: float, step: float) -> dict:
        df = pd.DataFrame(rows)
        if len(df) < 5:
            return {}
        ev = df["fall"].notna().to_numpy(int)
        dur = np.where(ev == 1, df["fall"], df["end"]) - df["pop"]
        curve = kaplan_meier(dur.astype(float), ev, horizon, step)
        # Share faded within a fixed span: comparable across groups, since every
        # group has been followed for at least that long (1999 + 20 < 2022).
        within = lambda y: round(1 - next(p["s"] for p in curve if p["t"] >= y), 3)
        return {"n": int(len(df)), "faded": int(ev.sum()), "median": median_survival(curve),
                "within5": within(5), "within10": within(10), "within20": within(20)}

    def by_cohort(rows: list[dict]) -> dict:
        return {lab: stats([r for r in rows if lo <= r["pop"] <= hi], 100, 0.25)
                for lo, hi, lab in COHORTS}

    clean = lambda v, nd: None if pd.isna(v) else round(float(v), nd)
    return {
        "books": [{"id": r["id"], "pop": clean(r["pop"], 1), "fall": clean(r["fall"], 1)}
                  for r in sorted(books, key=lambda r: r["pop"])],
        "booksAdj": [{"id": r["id"], "pop": clean(r["pop"], 1), "fall": clean(r["fall"], 1)}
                     for r in sorted(adj_rows, key=lambda r: r["pop"]) if r["pop"] >= 1900],
        "online": [{"id": r["id"], "pop": clean(r["pop"], 2), "fall": clean(r["fall"], 2)}
                   for r in sorted(online, key=lambda r: r["pop"])],
        "bookEnd": 2022, "onlineEnd": float(max(r["end"] for r in online)),
        "stats": {"books": by_cohort(books), "booksAdj": by_cohort(adj_rows),
                  "online": stats(online, 25, 0.25)},
    }


def main() -> None:
    terms = pd.read_csv(PROCESSED / "terms.csv")
    result = {"books": book_survival(terms, adjust=False),
              "books_adj": book_survival(terms, adjust=True),
              "online": online_survival(terms),
              "lifespans": lifespans(terms)}
    (PROCESSED / "survival.json").write_text(json.dumps(result, indent=1), encoding="utf-8")
    for k in ("books", "books_adj"):
        for label, v in result[k].items():
            print(f"{k:<10} {label}: n={v['n']:<3} fallen={v['fallen']:<3} "
                  f"median years above 25%={v['median_years_above_quarter']} "
                  f"median rise={v['median_rise_years']}")
    print("lifespans (took off to faded):", json.dumps(result["lifespans"]["stats"]))
    o = result["online"]
    if o:
        print(f"online: n={o['n']} fallen={o['fallen']} median={o['median_years_above_quarter']}")


if __name__ == "__main__":
    main()
