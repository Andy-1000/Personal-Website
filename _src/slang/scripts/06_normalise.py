"""Turn raw frequency data into comparable, smoothed curves.

Three sources, never stitched together:

Ngram (yearly, English Fiction, 1850-2022)
  per_million  relative frequency x 1e6
  clean        upward outliers removed with a Hampel filter (7-year window,
               3 scaled MADs): single-year spikes from one unusual book or an
               OCR error (e.g. "groupie" in the mid-1960s) are replaced by the
               local median. Only upward outliers are touched.
  smooth       5-year centred mean of `clean`. The plan said 3 years; the
               fiction sub-corpus is small enough that 3 left visible noise.
  share        smooth / max(smooth), so every curve peaks at 1.

  Years before a term's `ngram_window_start` (curve_review.csv) are dropped:
  they are dominated by an older, unrelated sense.

Wiktionary (monthly pageviews, Jul 2015 onward)
  views -> Hampel filter (7 months, 4 MADs) for bot spikes -> 3-month centred
  mean -> share of peak.

Google Trends (monthly, Jan 2004 onward, 0-100 per term)
  Hampel filter (7 months, 4 MADs) -> 3-month centred mean -> share of peak.
  The filter damps single-month surges (one news story or viral post, e.g.
  "bussin'" jumping from about 14 to 100 for one month in 2026) that would
  otherwise become the curve's peak. Values below 1 come back as 0.
"""

from __future__ import annotations

import numpy as np
import pandas as pd

from common import PROCESSED, RAW, load_seed


def hampel_up(x: pd.Series, window: int, k: float) -> pd.Series:
    med = x.rolling(window, center=True, min_periods=1).median()
    mad = (x - med).abs().rolling(window, center=True, min_periods=1).median()
    outlier = (x - med) > k * 1.4826 * mad
    return x.where(~outlier, med)


def ngram_curves(seed: pd.DataFrame) -> pd.DataFrame:
    review = pd.read_csv(RAW / "curve_review.csv", dtype={"ngram_window_start": "Int64"})
    review = review.set_index("term_id")
    ng = pd.read_csv(RAW / "ngram" / "ngram_long.csv")
    ng = ng[(ng["corpus"] == "en-fiction") & (ng["year"] >= 1850)]
    out = []
    for _, t in seed[seed["ngram_query"] != ""].iterrows():
        ci = t["ngram_ci"].lower() == "true"
        s = ng[(ng["query"] == t["ngram_query"]) & (ng["case_insensitive"] == ci)]
        if s.empty:
            continue
        s = s.set_index("year")["freq"].sort_index() * 1e6
        start = review.loc[t["id"], "ngram_window_start"] if t["id"] in review.index else pd.NA
        if pd.notna(start):
            s = s[s.index >= int(start)]
        clean = hampel_up(s, 7, 3.0)
        smooth = clean.rolling(5, center=True, min_periods=3).mean()
        df = pd.DataFrame({"term_id": t["id"], "year": s.index, "per_million": s.values,
                           "clean": clean.values, "smooth": smooth.values})
        df["share"] = df["smooth"] / df["smooth"].max() if df["smooth"].max() > 0 else np.nan
        out.append(df)
    return pd.concat(out, ignore_index=True)


def monthly_curves(df: pd.DataFrame, value: str, spike_k: float | None) -> pd.DataFrame:
    out = []
    for term_id, g in df.groupby("term_id"):
        g = g.sort_values("month").copy()
        x = g[value].astype(float)
        if spike_k is not None:
            x = hampel_up(x.reset_index(drop=True), 7, spike_k).set_axis(g.index)
        g["clean"] = x
        g["smooth"] = x.rolling(3, center=True, min_periods=2).mean()
        peak = g["smooth"].max()
        g["share"] = g["smooth"] / peak if peak and peak > 0 else np.nan
        out.append(g)
    return pd.concat(out, ignore_index=True) if out else pd.DataFrame()


def main() -> None:
    PROCESSED.mkdir(parents=True, exist_ok=True)
    seed = load_seed()
    ng = ngram_curves(seed)
    ng.to_csv(PROCESSED / "series_ngram.csv", index=False)
    print(f"ngram: {ng['term_id'].nunique()} terms")

    pv = pd.read_csv(RAW / "wiktionary" / "pageviews_monthly.csv")
    wk = monthly_curves(pv, "views", spike_k=4.0)
    wk.to_csv(PROCESSED / "series_wiktionary.csv", index=False)
    print(f"wiktionary: {wk['term_id'].nunique()} terms")

    tr_path = RAW / "trends" / "trends_long.csv"
    if tr_path.exists():
        tr = monthly_curves(pd.read_csv(tr_path), "value", spike_k=4.0)
        tr.to_csv(PROCESSED / "series_trends.csv", index=False)
        print(f"trends: {tr['term_id'].nunique()} terms")


if __name__ == "__main__":
    main()
