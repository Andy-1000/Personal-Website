"""Citation years for each chosen Green's (GDoS) sense.

Reads the GDoS entry pages already cached by 01_lookup_gdos.py and, for every
sense picked in sense_picks.csv, records the year of each dated citation. Only
years are stored, no quotations. 08_build_terms.py uses them to make its best
guess at when a word went mainstream where no clean frequency curve exists.

Output: data/raw/gdos/citations.csv  (term_id, key, year)
"""

from __future__ import annotations

import importlib.util
from pathlib import Path

import pandas as pd

from common import RAW

spec = importlib.util.spec_from_file_location("g", Path(__file__).with_name("01_lookup_gdos.py"))
g = importlib.util.module_from_spec(spec)
spec.loader.exec_module(g)


def main() -> None:
    picks = pd.read_csv(RAW / "sense_picks.csv", dtype=str, keep_default_na=False)
    rows, parsed = [], {}
    for p in picks.itertuples():
        for key in [k.strip() for k in p.gdos_keys.split("|") if k.strip()]:
            if key in ("DROP", "MW") or key.startswith("MW:"):
                continue
            entry = key.split("#")[0].split("/")[0]
            sub = key.split("#")[1].split("/")[0] if "#" in key else ""
            k = int(key.rsplit("/", 1)[1])
            if entry not in parsed:
                parsed[entry] = g.parse_entry(entry)[0]
            for r in parsed[entry]:
                if r["sub_id"] == sub and r["k"] == k:
                    rows += [{"term_id": p.term_id, "key": key, "year": y} for y in sorted(r["years"])]
    df = pd.DataFrame(rows)
    df.to_csv(RAW / "gdos" / "citations.csv", index=False)
    print(f"{df['term_id'].nunique()} terms, {len(df)} citation years")


if __name__ == "__main__":
    main()
