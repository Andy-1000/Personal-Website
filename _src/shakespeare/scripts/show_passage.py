"""Print a longer passage around a word in one EEBO-TCP text, for reviewing a match.

    python scripts/show_passage.py A09165 "eye ball" [chars]

Reads the text straight from the local P4 zips (no network), flattened the
same way as the index, and prints the header details plus every occurrence of
the given form (case-insensitive, original spelling) with `chars` characters
either side (default 500).
"""

from __future__ import annotations

import re
import sys
import zipfile

import pandas as pd

from common import PROCESSED, RAW
from eebo import flatten, header


def find_text(tcp_id: str) -> str:
    texts = pd.read_csv(PROCESSED / "eebo_texts.csv.gz", dtype={"tcp_id": str}, usecols=["tcp_id", "phase"])
    phase = str(texts.loc[texts["tcp_id"] == tcp_id, "phase"].iloc[0])
    folder = RAW / "eebo" / ("eebo_phase1/P4_XML_TCP" if phase == "1" else "eebo_phase2/P4_XML_TCP_Ph2")
    zname = folder / f"{tcp_id[:2]}.zip"
    with zipfile.ZipFile(zname) as z:
        name = next(n for n in z.namelist() if n.endswith(f"{tcp_id}.P4.xml"))
        return z.read(name).decode("utf-8", errors="replace")


def main(tcp_id: str, form: str, chars: int = 500) -> None:
    raw = find_text(tcp_id)
    meta = header(raw)
    print(f"{tcp_id}  {meta['author']}\n  {meta['title']}\n  imprint: {meta['imprint_date']}  {meta['stc']}\n")
    text = " ".join(flatten(raw).split())
    pat = re.compile(r"\s*".join(map(re.escape, form.split())), re.I)
    for m in pat.finditer(text):
        a, b = m.span()
        print("…" + text[max(0, a - chars):a] + " [[" + text[a:b] + "]] " + text[b:b + chars] + "…\n")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 500)
