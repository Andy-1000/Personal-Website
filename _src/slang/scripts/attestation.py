"""First attestation of each term, shared by 07_curve_metrics.py and 08_build_terms.py.

Order of preference:
  1. Green's Dictionary of Slang: the earliest first citation among the senses
     chosen in sense_picks.csv.
  2. Merriam-Webster's "First Known Use", when GDoS has no matching sense or the
     pick is "MW" (GDoS's first citation clearly too late). Used only when the
     page has exactly one dated entry, or the entry named as "MW:<n>".
  3. A dated use documented in manual_attestations.csv, with its source.
A pick of "DROP" means no source dates the slang sense: no fallback is tried.
"""

from __future__ import annotations

import numpy as np
import pandas as pd

from common import RAW


def first_attestations(seed: pd.DataFrame) -> pd.DataFrame:
    picks = pd.read_csv(RAW / "sense_picks.csv", dtype=str, keep_default_na=False)
    senses = pd.read_csv(RAW / "gdos" / "senses.csv", dtype=str, keep_default_na=False)
    by_key = senses.drop_duplicates("key").set_index("key")
    mw = pd.read_csv(RAW / "mw" / "first_known_use.csv", dtype=str, keep_default_na=False)
    manual = pd.read_csv(RAW / "manual_attestations.csv", dtype=str, keep_default_na=False).set_index("term_id")
    rows = []
    for _, t in seed.iterrows():
        rec = {"term_id": t["id"], "first_attested_year": np.nan, "attestation_source": "",
               "attestation_basis": "", "gdos_labels": "", "gdos_regions": "", "pick_note": ""}
        p = picks[picks["term_id"] == t["id"]]
        pick = p.iloc[0]["gdos_keys"] if len(p) else ""
        if pick == "DROP":  # no source dates the slang sense; don't fall back
            rec["pick_note"] = p.iloc[0]["pick_note"]
            rows.append(rec)
            continue
        force_mw = pick.startswith("MW")
        mw_entry = pick.split(":", 1)[1] if pick.startswith("MW:") else None
        if force_mw:
            rec["pick_note"] = p.iloc[0]["pick_note"]
        if len(p) and not force_mw:
            keys = [k for k in p.iloc[0]["gdos_keys"].split("|") if k in by_key.index]
            dated = [(int(float(by_key.loc[k, "first_year"])), k) for k in keys
                     if by_key.loc[k, "first_year"]]
            if dated:
                year, key = min(dated)
                rec.update(first_attested_year=year, attestation_basis="GDoS",
                           attestation_source=by_key.loc[key, "url"],
                           gdos_labels="; ".join(sorted({by_key.loc[k, "label"] for k in keys
                                                         if by_key.loc[k, "label"]})),
                           gdos_regions=by_key.loc[key, "regions"],
                           pick_note=p.iloc[0]["pick_note"])
        if np.isnan(rec["first_attested_year"]):
            m = mw[(mw["term_id"] == t["id"]) & (mw["year"] != "")]
            if mw_entry:
                m = m[m["entry"] == mw_entry]
            if m["entry"].nunique() == 1 and len(m):
                rec.update(first_attested_year=int(float(m["year"].min())),
                           attestation_basis="Merriam-Webster",
                           attestation_source=m.iloc[0]["url"])
        if np.isnan(rec["first_attested_year"]) and t["id"] in manual.index:
            r = manual.loc[t["id"]]
            rec.update(first_attested_year=int(r["year"]), attestation_basis="documented use",
                       attestation_source=r["source_url"], pick_note=r["note"])
        mwr = mw[(mw["term_id"] == t["id"]) & (mw["year"] != "")]
        rec["mw_years"] = ";".join(sorted({str(int(float(y))) for y in mwr["year"]}))
        rows.append(rec)
    return pd.DataFrame(rows)
