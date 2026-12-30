"""Convert the Google Trends capture into a long table.

There is no public Google Trends API (the official one is an application-gated
alpha; pytrends was archived in April 2025), so the data were captured by hand
from trends.google.com in a browser: one request per term, worldwide, "all
time" (monthly from January 2004), about a minute apart.

The capture is stored in data/raw/trends/capture_part*.json. Each series is a
run-length-encoded string ("_" = no data, "4*12" = twelve 4s) with checksums
computed in the browser at capture time: its length, its sum and (where
present) a position-weighted sum. They are checked here, so a transcription
error fails the build rather than slipping into the data.

Queries are the bare term when it is distinctive ("rizz", "on fleek") and
"<term> meaning" when the bare word has a common non-slang sense ("slay
meaning", "woke meaning"). Each series is on its own 0-100 scale, so Trends
values can be compared in *shape* (timing of rise and fall) but not in size
across terms. The month in progress at retrieval is dropped as partial.
"""

from __future__ import annotations

import json

import pandas as pd

from common import RAW

START = "2004-01"


def decode(s: str) -> list[int | None]:
    out: list[int | None] = []
    for tok in s.split(","):
        val, _, k = tok.partition("*")
        out += [None if val == "_" else int(val)] * (int(k) if k else 1)
    return out


def main() -> None:
    rows = []
    parts = sorted((RAW / "trends").glob("capture_part*.json"))
    for part in parts:
        for key, rec in json.loads(part.read_text(encoding="utf-8")).items():
            vals = decode(rec["v"])
            total = sum(v for v in vals if v is not None)
            wsum = sum(i * v for i, v in enumerate(vals) if v is not None)
            if len(vals) != rec["n"] or total != rec["sum"] or ("wsum" in rec and wsum != rec["wsum"]):
                raise SystemExit(f"{part.name} {key}: checksum mismatch")
            term_id, query = key.split("|", 1)
            partial = rec["retrieved"][:7]
            months = [str(p) for p in pd.period_range(START, periods=len(vals), freq="M")]
            for month, v in zip(months, vals):
                if v is not None and month < partial:
                    rows.append((term_id, query, month, v, rec["retrieved"][:10]))
    df = pd.DataFrame(rows, columns=["term_id", "query", "month", "value", "retrieved"])
    df.to_csv(RAW / "trends" / "trends_long.csv", index=False)
    print(f"{df['term_id'].nunique()} terms from {len(parts)} parts, "
          f"{df['month'].min()} to {df['month'].max()}; checksums OK")


if __name__ == "__main__":
    main()
