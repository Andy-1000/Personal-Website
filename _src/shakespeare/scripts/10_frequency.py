"""Normalise the two frequency sources so terms can be compared, and classify each curve.

Ngram (1800-2022, yearly)
  per_million     relative frequency x 1e6, summed over a term's spelling variants
  smoothed        3-year centred mean (the only smoothing anywhere in the pipeline)
  share_of_peak   smoothed / the term's own maximum (1 = its peak year)

EEBO-TCP (decades to 1700)
  strict / loose matches per million words in that decade. These are *unreviewed*
  matches: homographs and spelling collisions are still in them, so the curve
  carries curve_quality = "unreviewed" until the manual review.

Trajectory (11-year mean of the Ngram curve, from 1820; 1800-19 is too thin to
set a peak; a term that never reaches 0.005 per million is "too rare")
  thriving   mean 2015-2022 >= 75% of peak
  declining  25-75% of peak
  faded      < 25% of peak, and not common today (wordfreq); a word that is
             common today but < 25% of its Ngram peak is "past its peak"
  revived    a year below 25% of peak, with highs of 50%+ both before and after
             it, between 1830 and 2010
             (the "zombies"; checked before the declining/faded labels)

status_auto for phrases (words use wordfreq, see 06): phrases are rarer per word
than single words, so they get their own cut points on the 2015-2022 mean:
  common >= 0.05 per million; uncommon 0.005-0.05; archaic below that; extinct 0.
"""

from __future__ import annotations

import pandas as pd

from common import PROCESSED

RECENT = (2015, 2022)
MIN_PEAK = 0.005  # per million: below this a curve is noise, not a shape


def classify(s: pd.Series) -> tuple[str, float, int]:
    """Trajectory from 1820 on: Ngram's 1800-1819 samples are too thin to set a peak."""
    s = s.dropna().loc[1820:]
    if s.empty or s.max() <= 0:
        return "no data", 0.0, 0
    share = s / s.max()
    peak_year = int(share.idxmax())
    now = float(share.loc[RECENT[0]:RECENT[1]].mean())
    # Revived: a year below 25% of peak with a high of 50%+ both before and after it.
    before = share.cummax()
    after = share[::-1].cummax()[::-1]
    dip = (share < 0.25) & (before >= 0.5) & (after >= 0.5)
    if dip.loc[1830:2010].any():
        return "revived", now, peak_year
    if now >= 0.75:
        return "thriving", now, peak_year
    if now >= 0.25:
        return "declining", now, peak_year
    return "faded", now, peak_year


def main() -> None:
    core = pd.read_csv(PROCESSED / "core_candidates.csv", dtype=str, keep_default_na=False)
    qmap = pd.read_csv(PROCESSED / "ngram_queries.csv", dtype=str)
    ng = pd.read_csv(PROCESSED / "ngram_long.csv.gz", dtype={"query": str})
    ng = ng.merge(qmap, on="query")
    curves = ng.groupby(["core_id", "year"])["freq"].sum().mul(1e6).rename("per_million").reset_index()
    curves["smoothed"] = curves.groupby("core_id")["per_million"].transform(
        lambda s: s.rolling(3, center=True, min_periods=1).mean())
    curves["share_of_peak"] = curves["smoothed"] / curves.groupby("core_id")["smoothed"].transform("max")
    curves.to_csv(PROCESSED / "curves_ngram.csv.gz", index=False)

    rows = []
    for cid, g in curves.groupby("core_id"):
        # The shape is judged on an 11-year mean: a 3-year mean still lets single
        # OCR spikes in a rare word's series pass for a revival.
        s = g.set_index("year")["per_million"].rolling(11, center=True, min_periods=6).mean()
        if s.max() < MIN_PEAK:
            traj, now, peak = "too rare", float("nan"), int(s.idxmax()) if s.notna().any() else 0
        else:
            traj, now, peak = classify(s)
        recent = float(g.set_index("year")["per_million"].loc[RECENT[0]:RECENT[1]].mean())
        rows.append({"core_id": cid, "trajectory": traj, "share_now": round(now, 3),
                     "peak_year": peak, "recent_per_million": recent})
    metr = pd.DataFrame(rows)

    dec = pd.read_csv(PROCESSED / "eebo_decades.csv")
    key = core.assign(target=core.apply(lambda r: ("p:" if r["kind"] == "phrase" else "h:") + r["headword"], axis=1))
    eebo = dec.merge(key[["core_id", "target"]], on="target")
    eebo = eebo[eebo["decade"].between(1470, 1700)]
    eebo["curve_quality"] = "unreviewed"
    eebo.to_csv(PROCESSED / "curves_eebo.csv", index=False)

    out = core[["core_id", "kind", "headword", "status_auto"]].merge(metr, on="core_id", how="left")
    # Ngram's mix of books shifts over time (lots of trade periodicals in the
    # 1920s-50s), so a word can sit far below its Ngram peak and still be common
    # today ("advertising"). Those are "past its peak", not "faded".
    common_now = (out["kind"] == "word") & (out["status_auto"] == "common")
    out.loc[common_now & (out["trajectory"] == "faded"), "trajectory"] = "past its peak"
    ph = out["kind"] == "phrase"
    out.loc[ph, "status_auto_phrase"] = pd.cut(out.loc[ph, "recent_per_million"].fillna(0),
                                               [-1, 0, 0.005, 0.05, 1e9],
                                               labels=["extinct", "archaic", "uncommon", "common"]).astype(str)
    out["trajectory"] = out["trajectory"].fillna("no curve")
    out.to_csv(PROCESSED / "curve_metrics.csv", index=False)
    print(out["trajectory"].value_counts().to_string())
    print(out.loc[ph, "status_auto_phrase"].value_counts().to_string())


if __name__ == "__main__":
    main()
