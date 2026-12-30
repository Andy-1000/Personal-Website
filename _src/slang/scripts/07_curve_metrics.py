"""Lifecycle metrics for every curve (Ngram yearly; Wiktionary and Trends monthly).

For a smoothed curve s(t) scaled so its peak is 1:

  peak            the time of the maximum.
  popularised     the first time s >= 0.10 (books) or 0.25 (monthly online
                  series, whose low-volume noise floor often sits near 10%),
                  searching from the term's first
                  attestation (attestation.py), so a word's older, unrelated
                  life doesn't count (e.g. "dude" the 1880s dandy).
  fall            the first time after the peak at which s < 0.25 and stays
                  below for 3 years (Ngram) or 6 months (monthly sources).
  revived         after a fall, s climbs back to >= 0.50.
  censored        no fall before the data end: the word is still above 25%
                  of its peak, so its lifespan is "at least" this long.
  peak_at_edge    the peak is within 3 years / 6 months of the end of the
                  data: the word may still be rising, so its peak is unknown.
  left_censored   (monthly) the peak is within 6 months of the start of the
                  data: it probably peaked before the data begin.

Times for monthly sources are fractional years (2016.5 = July 2016).
"""

from __future__ import annotations

import numpy as np
import pandas as pd

from attestation import first_attestations
from common import PROCESSED, load_seed


def attested_years() -> dict[str, int]:
    att = first_attestations(load_seed())
    att = att[att["first_attested_year"].notna()]
    return {r.term_id: int(r.first_attested_year) for r in att.itertuples()}


def metrics(t: np.ndarray, s: np.ndarray, *, attested: float | None, sustain: int,
            edge: float, onset: float = 0.10) -> dict:
    ok = ~np.isnan(s)
    t, s = t[ok], s[ok]
    if len(s) == 0 or np.nanmax(s) <= 0:
        return {}
    s = s / s.max()
    i_peak = int(np.argmax(s))
    out = {"peak": t[i_peak], "start": t[0], "end": t[-1]}
    from_i = 0 if attested is None else int(np.searchsorted(t, attested))
    above = np.where(s[from_i:] >= onset)[0]
    out["popularised"] = t[from_i + above[0]] if len(above) else np.nan
    fall = np.nan
    for i in range(i_peak + 1, len(s) - sustain + 1):
        if np.all(s[i:i + sustain] < 0.25):
            fall = t[i]
            break
    out["fall"] = fall
    out["censored"] = bool(np.isnan(fall))
    revived = np.nan
    if not np.isnan(fall):
        j = int(np.searchsorted(t, fall))
        back = np.where(s[j:] >= 0.50)[0]
        if len(back):
            revived = t[j + back[0]]
    out["revived"] = revived
    out["peak_at_edge"] = bool(t[-1] - out["peak"] < edge)
    out["left_censored"] = bool(out["peak"] - t[0] < edge)
    out["latest_share"] = float(np.mean(s[-sustain:]))
    return out


def frac_year(month: pd.Series) -> np.ndarray:
    d = pd.to_datetime(month + "-01")
    return (d.dt.year + (d.dt.month - 1) / 12).to_numpy()


def main() -> None:
    seed = load_seed()
    att = attested_years()
    rows = []
    ng = pd.read_csv(PROCESSED / "series_ngram.csv")
    for tid, g in ng.groupby("term_id"):
        m = metrics(g["year"].to_numpy(float), g["smooth"].to_numpy(float),
                    attested=att.get(tid), sustain=3, edge=3)
        if m:
            m.update(term_id=tid, source="ngram", peak_value=g["smooth"].max())
            rows.append(m)
    for name, value in (("wiktionary", "views"), ("trends", "value")):
        path = PROCESSED / f"series_{name}.csv"
        if not path.exists():
            continue
        df = pd.read_csv(path)
        for tid, g in df.groupby("term_id"):
            g = g.sort_values("month")
            a = att.get(tid)
            m = metrics(frac_year(g["month"]), g["smooth"].to_numpy(float),
                        attested=a, sustain=6, edge=0.5, onset=0.25)
            if m:
                m.update(term_id=tid, source=name, peak_value=g["smooth"].max())
                rows.append(m)
    out = pd.DataFrame(rows)
    cols = ["term_id", "source", "peak", "popularised", "fall", "censored", "revived",
            "peak_at_edge", "left_censored", "latest_share", "peak_value", "start", "end"]
    out = out[cols]
    out.to_csv(PROCESSED / "curve_metrics.csv", index=False)
    print(out.groupby("source").size().to_dict())
    print(f"attested years known for {len(att)} terms (of {len(seed)})")


if __name__ == "__main__":
    main()
