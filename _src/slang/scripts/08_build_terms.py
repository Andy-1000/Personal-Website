"""Merge seed, editorial text, attestation picks, curves and origins into one table.

Output: data/processed/terms.csv, one row per term.

First attestation
  See attestation.py: Green's (GDoS) chosen senses, else Merriam-Webster, else a
  documented use with its source. Terms with none are dropped and listed.

Primary curve
  Ngram English Fiction if rated clean. Otherwise Google Trends if captured
  (only internet-era words were), else, for terms first attested from 1990,
  Wiktionary pageviews if the page is distinctively slang (wikt_quality "ok"
  in curve_review.csv: a page for "lit" or "salty" mostly measures the ordinary
  word) and the peak month had at least 300 views. Otherwise a low-count Ngram
  curve, shown but never used to date anything. Contaminated Ngram curves are
  never used.

Popularised year (drives the generation)
  From the primary curve if it is rated clean (first time >= 10% of peak, not
  before the first attestation). Otherwise a best guess, chosen by testing
  candidate estimators against the words whose year a clean curve gives:
    citations  the 20th percentile of the years of Green's citations for the
               chosen sense (needs 3 or more): unbiased, median error 5 years,
               within 5 years for 53% of curve-dated words.
    lag        otherwise, first attestation plus the median attestation-to-
               popularisation lag of curve-dated terms first attested in the
               same era (before 1900, 1900-39, 1940-69, 1970-89, 1990 on):
               median error 7.5 years, within 5 years for 31%. Curves that are already above the threshold in their
  first year of data (left-censored) don't date the word either. A documented override where the only usable curve misdates the
  word (popularised_overrides.csv, each with a source).

Generation
  The cohort aged roughly 15-24 at the popularised year: birth year
  = popularised year - 19.5. Terms that a cited source describes as Gen Alpha
  slang and that were first attested in 2022 or later are labelled Gen Alpha
  (the rule alone cannot reach Gen Alpha before about 2032).

Status
  From the primary curve: revived (fell below 25% of peak, then back above
  50%), dated (fell, no revival), alive (never fell). "ironic" only where a
  cited source says current use is ironic. Curveless terms: unknown.
"""

from __future__ import annotations

import numpy as np
import pandas as pd

from attestation import first_attestations
from common import PROCESSED, RAW, load_seed

GENERATIONS = [  # (id, name, first birth year, last birth year)
    ("older", "Born before 1883", 1000, 1882),
    ("lost", "Lost Generation", 1883, 1900),
    ("greatest", "Greatest Generation", 1901, 1927),
    ("silent", "Silent Generation", 1928, 1945),
    ("boomers", "Baby Boomers", 1946, 1964),
    ("genx", "Gen X", 1965, 1980),
    ("millennials", "Millennials", 1981, 1996),
    ("genz", "Gen Z", 1997, 2012),
    ("genalpha", "Gen Alpha", 2013, 2024),
]


def generation_for(popularised: float) -> str:
    birth = popularised - 19.5
    for gid, _, lo, hi in GENERATIONS:
        if lo <= birth < hi + 1:
            return gid
    return "genalpha" if birth >= 2013 else "older"


def main() -> None:
    seed = load_seed()
    ed = pd.read_csv(RAW / "terms_editorial.csv", dtype=str, keep_default_na=False)
    review = pd.read_csv(RAW / "curve_review.csv", dtype=str, keep_default_na=False)
    origins = pd.read_csv(RAW / "origins.csv", dtype=str, keep_default_na=False)
    alpha = pd.read_csv(RAW / "gen_alpha_sources.csv", dtype=str, keep_default_na=False)
    metrics = pd.read_csv(PROCESSED / "curve_metrics.csv")
    att = first_attestations(seed)

    df = (seed.merge(ed, on="id", how="left")
              .merge(att, left_on="id", right_on="term_id", how="left").drop(columns="term_id")
              .merge(review, left_on="id", right_on="term_id", how="left").drop(columns="term_id")
              .merge(origins, left_on="id", right_on="term_id", how="left").drop(columns="term_id"))
    df["ngram_quality"] = df["ngram_quality"].fillna("none").replace("", "none")

    m = {(r.term_id, r.source): r for r in metrics.itertuples()}

    def primary(t) -> tuple[str, str]:
        if t["ngram_quality"] == "clean" and (t["id"], "ngram") in m:
            return "ngram", "clean"
        # Trends was captured only for internet-era words, so it is used whatever
        # the attestation year (bae is attested in 1976 but took off in 2014).
        if (t["id"], "trends") in m:
            return "trends", "clean"
        # Wiktionary lookups of older words mostly measure learners, so only
        # words attested from 1990 use them.
        if t["first_attested_year"] >= 1990:
            w = m.get((t["id"], "wiktionary"))
            if w is not None and w.peak_value >= 300 and t["wikt_quality"] == "ok":
                return "wiktionary", "clean"
        if t["ngram_quality"] == "low" and (t["id"], "ngram") in m:
            return "ngram", "low"
        return "", "none"

    picked = df.apply(primary, axis=1, result_type="expand")
    df["curve_source"], df["curve_quality"] = picked[0], picked[1]

    for col in ("peak", "popularised", "fall", "revived", "censored", "peak_at_edge",
                "left_censored", "latest_share"):
        df[col] = [getattr(m[(i, s)], col) if s else np.nan
                   for i, s in zip(df["id"], df["curve_source"])]
    df["peak_year"] = df["peak"]

    # Lag from attestation to popularisation, from clean curves only, by the era
    # of first attestation: very old attestations sit decades before a word's
    # heyday, while dictionaries now record slang almost as soon as it spreads.
    eras = [0, 1900, 1940, 1970, 1990, 3000]
    era = pd.cut(df["first_attested_year"], eras, right=False, labels=False)
    # A curve whose 'popularised' moment falls in its first year of data was
    # already popular when the data begin (Wiktionary starts in July 2015,
    # after "cray" or "on fleek" took off), so it can't date the word.
    # Judged against each source's own start, not the term's first non-blank
    # month: a blank Trends month means "no searches yet", and a Wiktionary
    # page created after 2015 means the word was new, neither is censoring.
    source_start = {"ngram": 1850.0, "trends": 2004.0, "wiktionary": 2015.5}
    start = df["curve_source"].map(source_start)
    censored_start = (df["popularised"] - start) < 1
    df["popularised_year"] = df["popularised"].where((df["curve_quality"] == "clean") & ~censored_start)
    df["popularised_basis"] = np.where(df["popularised_year"].notna(), "curve", "")
    has = df["popularised_year"].notna() & df["first_attested_year"].notna()
    lagged = (df["popularised_year"] - df["first_attested_year"])[has]
    lag_by_era = lagged.groupby(era[has]).median()
    imp = df["popularised_year"].isna() & df["first_attested_year"].notna()
    df.loc[imp, "popularised_year"] = np.minimum(
        df.loc[imp, "first_attested_year"] + era[imp].map(lag_by_era), 2025)
    df.loc[imp, "popularised_basis"] = "lag"
    # Better, where Green's has enough citations of the chosen sense: the year
    # by which a fifth of them had appeared (see the docstring for the test).
    cit = pd.read_csv(RAW / "gdos" / "citations.csv")
    q20 = cit.groupby("term_id")["year"].agg(
        lambda y: np.quantile(y, 0.2) if len(y) >= 3 else np.nan)
    guess = df["id"].map(q20)
    use = imp & guess.notna()
    df.loc[use, "popularised_year"] = np.clip(
        guess[use].round(), df.loc[use, "first_attested_year"], 2025)
    df.loc[use, "popularised_basis"] = "citations"

    # Documented overrides, used sparingly, where the only usable curve misdates
    # the word (popularised_overrides.csv, each with a source).
    df["popularised_source"] = ""
    over = pd.read_csv(RAW / "popularised_overrides.csv", dtype={"year": float})
    for r in over.itertuples():
        df.loc[df["id"] == r.term_id, ["popularised_year", "popularised_basis"]] = [r.year, "documented"]
        df.loc[df["id"] == r.term_id, "popularised_source"] = r.source_url

    df["associated_generation"] = df["popularised_year"].map(
        lambda y: generation_for(y) if pd.notna(y) else "")
    df["generation_basis"] = np.where(df["associated_generation"] != "", "15-24 rule", "")
    alpha_ids = set(alpha["term_id"])
    is_alpha = df["id"].isin(alpha_ids) & (df["first_attested_year"] >= 2022)
    df.loc[is_alpha, "associated_generation"] = "genalpha"
    df.loc[is_alpha, "generation_basis"] = "cited Gen Alpha usage"
    df["generation_source"] = df["id"].map(alpha.drop_duplicates("term_id").set_index("term_id")["source_url"])
    df.loc[~is_alpha, "generation_source"] = ""

    def status(t) -> str:
        if "ironic" in (t["pick_note"] or "").lower():
            return "ironic"
        if not t["curve_source"]:
            return "unknown"
        if pd.notna(t["revived"]):
            return "revived"
        if pd.notna(t["fall"]):
            return "dated"
        return "alive"

    df["status"] = df.apply(status, axis=1)
    df["status_basis"] = np.where(df["status"] == "ironic", "GDoS etymology note",
                                  np.where(df["status"] == "unknown", "", "curve"))

    dropped = df[df["first_attested_year"].isna()]["id"].tolist()
    if dropped:
        print(f"dropped (no attestation): {dropped}")
    df = df[df["first_attested_year"].notna()].copy()
    df["notes"] = df[["pick_note", "editorial_note", "ngram_note"]].fillna("").apply(
        lambda r: " | ".join(x for x in r if x), axis=1)
    keep = ["id", "term", "definition", "example_sentence", "first_attested_year",
            "attestation_source", "attestation_basis", "mw_years", "gdos_labels", "gdos_regions",
            "peak_year", "popularised_year", "popularised_basis", "popularised_source", "fall", "revived", "censored",
            "peak_at_edge", "left_censored", "associated_generation", "generation_basis",
            "generation_source", "origin_community", "origin_confidence", "origin_source",
            "origin_note", "status", "status_basis", "curve_source", "curve_quality",
            "ngram_query", "ngram_quality", "wikt_title", "region", "editorial_note", "notes"]
    df[keep].to_csv(PROCESSED / "terms.csv", index=False)
    labels = ["before 1900", "1900-39", "1940-69", "1970-89", "1990 on"]
    print(f"{len(df)} terms; median attestation-to-popularisation lag by era: " +
          ", ".join(f"{labels[int(k)]} {v:.1f}y" for k, v in lag_by_era.items()))
    print(df["associated_generation"].value_counts().to_dict())


if __name__ == "__main__":
    main()
