"""Print a compact list of candidate Green's senses per term, for choosing picks.

Only senses whose headword or sub-headword matches the term (ignoring a
leading "the", punctuation and case) and that have at least one dated
citation are shown. Definitions come from the local cache and are for review
only; they are never written to a committed file.

usage: qa_gdos_candidates.py [senses.csv] [term_id ...]
"""

from __future__ import annotations

import importlib.util
import re
import sys
from pathlib import Path

import pandas as pd

from common import RAW, load_seed

spec = importlib.util.spec_from_file_location("gdos", Path(__file__).with_name("01_lookup_gdos.py"))
gdos = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gdos)


def norm(s: str) -> str:
    s = s.lower().replace("’", "'")
    s = re.sub(r"\(.*?\)", "", s)
    s = re.sub(r"^the\s+|,?\s*the$", "", s.strip())
    return re.sub(r"[^a-z0-9' ]+", " ", s).replace("'", "").split() and " ".join(
        re.sub(r"[^a-z0-9' ]+", " ", s).replace("'", "").split())


def main() -> None:
    args = sys.argv[1:]
    path = RAW / "gdos" / "senses.csv"
    if args and args[0].endswith(".csv"):
        path = Path(args.pop(0))
    senses = pd.read_csv(path, dtype=str, keep_default_na=False)
    seed = load_seed().set_index("id")
    defs = {}
    for entry_id in senses["entry_id"].unique():
        rows, _ = gdos.parse_entry(entry_id)
        for r in rows:
            key = entry_id + (f"#{r['sub_id']}" if r["sub_id"] else "") + f"/{r['k']}"
            defs[key] = r["definition"]
    ids = args or list(dict.fromkeys(senses["term_id"]))
    for tid in ids:
        term = seed.loc[tid, "term"]
        targets = {norm(term), norm(seed.loc[tid, "gdos_query"].split("|")[0])}
        g = senses[(senses["term_id"] == tid) & (senses["n_quotes"] != "0")]
        hw = g.apply(lambda r: norm(r["subheadword"] or r["headword"]), axis=1)
        exact = g[hw.isin(targets)]
        show = exact if len(exact) else g.head(12)
        print(f"## {tid} «{term}»" + ("" if len(exact) else "  (no exact headword match)"))
        for _, r in show.iterrows():
            hwd = r["subheadword"] or f"{r['headword']} {r['pos']}{r['homonym']}"
            print(f"  {r['key']:<22} {r['first_year']:>4}-{r['last_year']:<4} n={r['n_quotes']:<3}"
                  f" {hwd[:22]:<22} ({r['label'][:18]}) {defs.get(r['key'], '')[:70]}")


if __name__ == "__main__":
    main()
