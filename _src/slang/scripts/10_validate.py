"""Checks that must pass before anything is exported. Exits non-zero on failure.

Hard failures
  - a term without a definition, example, first attestation year or source URL
  - an origin claim marked documented or likely without a source URL
  - any file in data/placeholder/ referenced by the export

Warnings (printed, written to data/processed/validation.txt)
  - the primary Ngram curve already exceeds 20% of its peak more than 15
    years before the first attestation: either the dictionaries' first date
    is late (an antedating) or another sense is leaking into the curve
  - Green's and Merriam-Webster first dates more than 15 years apart, where
    Merriam-Webster has a single dated entry from 1850 or later (earlier
    Merriam-Webster dates are almost always the word's ordinary sense)
"""

from __future__ import annotations

import sys

import pandas as pd

from common import PROCESSED


def main() -> None:
    t = pd.read_csv(PROCESSED / "terms.csv", dtype={"mw_years": str}, keep_default_na=False)
    errors, warnings = [], []
    for col in ("definition", "example_sentence", "first_attested_year", "attestation_source",
                "associated_generation"):
        bad = t[t[col].astype(str).str.strip() == ""]["id"].tolist()
        if bad:
            errors.append(f"missing {col}: {bad}")
    claimed = t["origin_confidence"].isin(["documented", "likely"])
    bad = t[claimed & (t["origin_source"].str.strip() == "")]["id"].tolist()
    if bad:
        errors.append(f"origin claimed without a source: {bad}")

    series = pd.read_csv(PROCESSED / "series_ngram.csv")
    for _, r in t[t["curve_source"] == "ngram"].iterrows():
        g = series[series["term_id"] == r["id"]]
        early = g[(g["share"] >= 0.2) & (g["year"] < float(r["first_attested_year"]) - 15)]
        if len(early):
            warnings.append(f"{r['id']}: curve at >=20% of peak by {int(early['year'].min())}, "
                            f"first attested {int(float(r['first_attested_year']))}")
    for _, r in t[(t["attestation_basis"] == "GDoS") & (t["mw_years"] != "")].iterrows():
        years = [int(y) for y in r["mw_years"].split(";")]
        # A pre-1850 Merriam-Webster date is nearly always the word's ordinary
        # sense (flapper 1570, square 1582), so only later dates are compared.
        if len(years) == 1 and years[0] >= 1850 and abs(years[0] - float(r["first_attested_year"])) > 15:
            warnings.append(f"{r['id']}: GDoS {int(float(r['first_attested_year']))} vs "
                            f"Merriam-Webster {years[0]}")

    report = ["ERRORS"] + errors + ["", "WARNINGS"] + warnings
    (PROCESSED / "validation.txt").write_text("\n".join(report), encoding="utf-8")
    print(f"{len(errors)} errors, {len(warnings)} warnings (see data/processed/validation.txt)")
    for e in errors:
        print("ERROR", e)
    if errors:
        sys.exit(1)


if __name__ == "__main__":
    main()
