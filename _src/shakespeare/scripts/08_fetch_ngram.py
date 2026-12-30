"""Yearly frequencies, 1800-2022, from the Google Books Ngram Viewer (July 2024 dataset).

Before 1800 Ngram can't be audited (misdated reprints, long-s OCR; see PLAN.md
§3.2), so the 1600s come from EEBO-TCP instead and the two are never joined.

Queries, all case-insensitive, corpus "en", unsmoothed:
  words     the base form only (no inflections). British and American spellings
            are fetched separately and summed (lacklustre + lackluster).
            Compounds use the solid form when wordfreq knows it (eyeball),
            otherwise the hyphenated one (be-all).
  phrases   the first search form in phrase_search_terms.csv with no apostrophe
            and at most five words. The JSON endpoint can't parse possessives
            ("mind's eye" comes back as "mind ' s eye", a near-zero series), so a
            phrase with no apostrophe-free form gets no curve.

Raw responses are kept in data/raw/ngram/ (the Viewer's data "may be freely
used for any purpose"), and data/processed/ngram_long.csv is the tidy result.
"""

from __future__ import annotations

import json
import re

import pandas as pd

from common import CACHE, PROCESSED, RAW, polite_get

URL = "https://books.google.com/ngrams/json"
YEAR_START, YEAR_END = 1800, 2022
BATCH = 8
OUT = RAW / "ngram"


def tokenised(q: str) -> str:
    q = re.sub(r"\s*-\s*", " - ", q)
    return re.sub(r"\s+", " ", q).strip().lower()


def us_variants(word: str) -> list[str]:
    out = [word]
    for pat, rep in [(r"our", "or"), (r"([^aeiou])re$", r"\1er"), (r"ise$", "ize"), (r"grey", "gray")]:
        v = re.sub(pat, rep, word)
        if v not in out:
            out.append(v)
    return out


def queries_for(row) -> list[str]:
    if row["kind"] == "phrase":
        alts = [a for a in row["search"].split("|") if "'" not in a and len(a.split()) <= 5]
        return alts[:1]
    head = row["headword"].replace("’", "'")
    if "'" in head or "[" in head:
        return []
    parts = [p for p in re.split(r"[-\s]+", head.lower()) if p]
    if len(parts) == 1:
        base = parts[0]
    elif float(row["zipf"] or 0) > 0 and row["zipf_form"]:
        base = row["zipf_form"]
    else:
        base = "-".join(parts)
    return us_variants(base)


def main() -> None:
    core = pd.read_csv(PROCESSED / "core_candidates.csv", dtype=str, keep_default_na=False)
    wf = pd.read_csv(PROCESSED / "wordfreq.csv", dtype=str, keep_default_na=False)
    ph = pd.read_csv(RAW / "phrase_search_terms.csv", dtype=str, keep_default_na=False)
    core = core.merge(wf[["headword", "zipf_form"]], on="headword", how="left").fillna("")
    core["zipf"] = core["zipf"].replace("", "0")
    core = core.merge(ph[["phrase", "search"]].rename(columns={"phrase": "headword"}), on="headword", how="left").fillna("")
    plan = [(r["core_id"], q) for _, r in core.iterrows() for q in queries_for(r)]
    qmap = pd.DataFrame(plan, columns=["core_id", "query"])
    qmap.to_csv(PROCESSED / "ngram_queries.csv", index=False)
    queries = list(dict.fromkeys(q for _, q in plan))
    OUT.mkdir(parents=True, exist_ok=True)
    rows, missing = [], []
    for i in range(0, len(queries), BATCH):
        batch = queries[i:i + BATCH]
        params = {"content": ",".join(batch), "year_start": YEAR_START, "year_end": YEAR_END,
                  "corpus": "en", "smoothing": 0, "case_insensitive": "true"}
        body = polite_get(URL, params=params, host_delay=2.5, cache_dir=CACHE / "ngram")
        data = json.loads(body or "[]")
        (OUT / f"en_{i // BATCH:03d}.json").write_text(json.dumps({"params": params, "response": data}), encoding="utf-8")
        got = {tokenised(s["ngram"].removesuffix(" (All)")): s["timeseries"] for s in data if not s.get("parent")}
        for q in batch:
            ts = got.get(tokenised(q))
            if ts is None:
                missing.append(q)
                continue
            rows += [(q, y, v) for y, v in zip(range(YEAR_START, YEAR_END + 1), ts)]
        print(f"  ngram batch {i // BATCH + 1}/{-(-len(queries) // BATCH)}", flush=True)
    df = pd.DataFrame(rows, columns=["query", "year", "freq"])
    df.to_csv(PROCESSED / "ngram_long.csv.gz", index=False)
    print(f"{len(queries)} queries; {df['query'].nunique()} with a series; no series for {len(missing)}")
    if missing:
        print("  (zero in the corpus, or not returned):", ", ".join(missing[:40]))


if __name__ == "__main__":
    main()
