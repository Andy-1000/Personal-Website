"""Fetch yearly frequencies from the Google Books Ngram Viewer (July 2024 dataset).

Each seed term with an `ngram_query` is fetched from two corpora:
  en-fiction  the primary corpus: dialogue in novels is where slang reaches print
  en          all English, kept only to diagnose polysemy (see "groovy", which
              peaks in 2012 in `en` because of the Groovy programming language)

Data are unsmoothed (smoothing=0) relative frequencies for 1800-2022;
smoothing happens later in 05_normalise.py so it is documented in one place.
Raw responses are saved per batch to data/raw/ngram/ and committed: the
Viewer's data "may be freely used for any purpose".

The JSON endpoint is undocumented. It returns keys in its own tokenised form
("hotsy-totsy" comes back as "hotsy - totsy"), so results are matched to
queries by that normalised form, and any query with no series is reported.
"""

from __future__ import annotations

import json
import re

import pandas as pd

from common import RAW, load_seed, polite_get

URL = "https://books.google.com/ngrams/json"
YEAR_START, YEAR_END = 1800, 2022
CORPORA = ["en-fiction", "en"]
BATCH = 8
OUT = RAW / "ngram"


def tokenised(q: str) -> str:
    q = re.sub(r"\s*-\s*", " - ", q)
    return re.sub(r"\s+", " ", q).strip()


def main() -> None:
    seed = load_seed()
    seed = seed[seed["ngram_query"] != ""]
    OUT.mkdir(parents=True, exist_ok=True)
    rows = []
    for corpus in CORPORA:
        for ci_flag in ("true", "false"):
            group = seed[seed["ngram_ci"].str.lower() == ci_flag]
            queries = list(dict.fromkeys(group["ngram_query"]))
            for i in range(0, len(queries), BATCH):
                batch = queries[i:i + BATCH]
                params = {"content": ",".join(batch), "year_start": YEAR_START,
                          "year_end": YEAR_END, "corpus": corpus, "smoothing": 0,
                          "case_insensitive": ci_flag}
                body = polite_get(URL, params=params, host_delay=2.5,
                                  cache_dir=RAW / "_cache" / "ngram")
                fname = OUT / f"{corpus}_ci-{ci_flag}_{i // BATCH:03d}.json"
                fname.write_text(json.dumps({"params": params, "response": json.loads(body or "[]")},
                                            ensure_ascii=False), encoding="utf-8")
                got = {}
                for s in json.loads(body or "[]"):
                    if s.get("parent"):
                        continue  # case variants of a case-insensitive query
                    key = s["ngram"].removesuffix(" (All)")
                    got[tokenised(key).lower()] = s["timeseries"]
                for q in batch:
                    ts = got.get(tokenised(q).lower())
                    if ts is None:
                        print(f"  no series: {corpus} {q!r}")
                        continue
                    for year, v in zip(range(YEAR_START, YEAR_END + 1), ts):
                        rows.append((corpus, q, ci_flag == "true", year, v))
                print(f"{corpus} ci={ci_flag} batch {i // BATCH}: {len(batch)} queries", flush=True)
    df = pd.DataFrame(rows, columns=["corpus", "query", "case_insensitive", "year", "freq"])
    df.to_csv(OUT / "ngram_long.csv", index=False)
    print(f"wrote {df['query'].nunique()} queries x {df['corpus'].nunique()} corpora")
    fetch_diagnostics()


# Everyday informal words, not slang: if these rise too, fiction as a whole got
# chattier, and every colloquial word's curve is inflated by that drift.
DIAGNOSTICS = ["yeah", "gonna", "okay", "said"]


def fetch_diagnostics() -> None:
    params = {"content": ",".join(DIAGNOSTICS), "year_start": YEAR_START, "year_end": YEAR_END,
              "corpus": "en-fiction", "smoothing": 0, "case_insensitive": "true"}
    body = polite_get(URL, params=params, host_delay=2.5, cache_dir=RAW / "_cache" / "ngram")
    data = json.loads(body or "[]")
    (OUT / "diagnostics_en-fiction.json").write_text(
        json.dumps({"params": params, "response": data}, ensure_ascii=False), encoding="utf-8")
    rows = []
    for s in data:
        if s.get("parent"):
            continue
        q = s["ngram"].removesuffix(" (All)")
        rows += [(q, y, v) for y, v in zip(range(YEAR_START, YEAR_END + 1), s["timeseries"])]
    pd.DataFrame(rows, columns=["query", "year", "freq"]).to_csv(OUT / "diagnostics_long.csv", index=False)
    print(f"diagnostics: {sorted({r[0] for r in rows})}")


if __name__ == "__main__":
    main()
