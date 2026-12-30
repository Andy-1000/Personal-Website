"""Merge a batch of origin attributions into data/raw/origins.csv.

Input lines: term_id|community|confidence|source|note, where source "GDOS"
means "the Green's entry the attestation comes from" and is resolved here.

usage: qa_apply_origins.py batch.txt
"""

from __future__ import annotations

import sys

import pandas as pd

from common import RAW

VOCAB = {"aave", "jazz", "ballroom", "hiphop", "military", "underworld", "drugs", "surf",
         "campus", "counterculture", "internet", "gaming", "media", "music", "sport", "chicano",
         "australia", "britain",
         "general"}


def main(path: str) -> None:
    picks = pd.read_csv(RAW / "sense_picks.csv", dtype=str, keep_default_na=False)
    senses = pd.read_csv(RAW / "gdos" / "senses.csv", dtype=str, keep_default_na=False)
    url = senses.drop_duplicates("key").set_index("key")["url"]
    gdos_url = {}
    for _, p in picks.iterrows():
        keys = [k for k in p["gdos_keys"].split("|") if k in url.index]
        if keys:
            gdos_url[p["term_id"]] = url[keys[0]].split("#")[0]
    o = pd.read_csv(RAW / "origins.csv", dtype=str, keep_default_na=False).set_index("term_id")
    n = 0
    for line in open(path, encoding="utf-8").read().strip().splitlines():
        tid, comm, conf, src, note = line.split("|", 4)
        assert tid in o.index, f"unknown term {tid}"
        assert set(comm.split("+")) <= VOCAB, f"{tid}: unknown community {comm}"
        assert conf in {"documented", "likely", "unknown"}, f"{tid}: bad confidence {conf}"
        if src == "GDOS":
            src = gdos_url.get(tid, "")
            assert src or conf == "unknown", f"{tid}: no Green's entry to cite"
        o.loc[tid] = [comm.replace("+", "|"), conf, src, note]
        n += 1
    o.reset_index().to_csv(RAW / "origins.csv", index=False)
    print(f"{n} origins written; {(o['origin_community'] != '').sum()} of {len(o)} filled")


if __name__ == "__main__":
    main(sys.argv[1])
