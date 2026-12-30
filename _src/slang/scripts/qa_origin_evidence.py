"""Print the evidence for each term's origin: the usage labels on its chosen
Green's senses (e.g. "orig. US black", "US campus", "drugs") and the entry's
etymology. For local review only; origins.csv records a paraphrase, a
confidence level and the source URL, never GDoS's text.

usage: qa_origin_evidence.py [term_id ...]
"""

from __future__ import annotations

import importlib.util
import sys
from pathlib import Path

import pandas as pd

from common import RAW

spec = importlib.util.spec_from_file_location("gdos", Path(__file__).with_name("01_lookup_gdos.py"))
gdos = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gdos)


def main() -> None:
    picks = pd.read_csv(RAW / "sense_picks.csv", dtype=str, keep_default_na=False)
    senses = pd.read_csv(RAW / "gdos" / "senses.csv", dtype=str, keep_default_na=False)
    by_key = senses.drop_duplicates("key").set_index("key")
    only = set(sys.argv[1:])
    for _, p in picks.iterrows():
        if only and p["term_id"] not in only:
            continue
        keys = [k for k in p["gdos_keys"].split("|") if k in by_key.index]
        labels = sorted({by_key.loc[k, "label"] for k in keys if by_key.loc[k, "label"]})
        regions = by_key.loc[keys[0], "regions"] if keys else ""
        etys = []
        for entry in dict.fromkeys(k.split("#")[0].split("/")[0] for k in keys):
            _, ety = gdos.parse_entry(entry)
            if ety:
                etys.append(ety[:220])
        url = by_key.loc[keys[0], "url"] if keys else ""
        print(f"{p['term_id']:<22} labels={labels} regions={regions[:40]}  {url}")
        for e in etys:
            print(f"    ety: {e}")


if __name__ == "__main__":
    main()
