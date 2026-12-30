"""Gather origin evidence for terms with no source community (QA helper).

For every term whose origin is unassigned or 'general', fetch the English
etymology section from Wiktionary (CC BY-SA; only read here, never copied into
the data) and the lead of a matching Wikipedia article where one exists, and
write them to a local review file. Decisions, each with its source URL, are
made by hand in data/raw/origins.csv.

Output: data/raw/_cache/origin_research.txt (not committed)
"""

from __future__ import annotations

import json
import re

import pandas as pd

from common import CACHE, PROCESSED, RAW, load_seed, polite_get

WIKT = "https://en.wiktionary.org/w/api.php"
WIKI = "https://en.wikipedia.org/w/api.php"
DELAY = 1.0


def wikitext(api: str, title: str) -> str:
    body = polite_get(api, host_delay=DELAY, cache_dir=CACHE / "wiki",
                      params={"action": "parse", "page": title, "prop": "wikitext",
                              "format": "json", "redirects": 1})
    try:
        return json.loads(body)["parse"]["wikitext"]["*"]
    except (KeyError, ValueError):
        return ""


def english_etymology(text: str) -> str:
    m = re.search(r"==English==(.*?)(\n==[^=]|\Z)", text, re.S)
    eng = m.group(1) if m else ""
    parts = re.findall(r"===\s*Etymology[^=]*===(.*?)(?=\n===)", eng, re.S)
    return "\n".join(p.strip() for p in parts)[:1500]


def wiki_lead(title: str) -> str:
    body = polite_get(WIKI, host_delay=DELAY, cache_dir=CACHE / "wiki",
                      params={"action": "query", "prop": "extracts", "exintro": 1,
                              "explaintext": 1, "titles": title, "format": "json",
                              "redirects": 1})
    try:
        pages = json.loads(body)["query"]["pages"]
        return next(iter(pages.values())).get("extract", "")[:900]
    except (KeyError, ValueError, StopIteration):
        return ""


def main() -> None:
    seed = load_seed().set_index("id")
    terms = pd.read_csv(PROCESSED / "terms.csv", dtype=str, keep_default_na=False)
    ids = terms[terms["origin_community"].isin(["", "general"])]["id"]
    out = []
    for i in ids:
        title = seed.loc[i, "wikt_title"] or seed.loc[i, "term"]
        ety = english_etymology(wikitext(WIKT, title))
        lead = wiki_lead(f"{seed.loc[i, 'term']} (slang)") or wiki_lead(seed.loc[i, "term"])
        out.append(f"\n### {i}  «{seed.loc[i, 'term']}»  wikt={title}\nWIKT: {ety}\nWIKI: {lead}")
        print(i, len(ety), len(lead), flush=True)
    (CACHE / "origin_research.txt").write_text("".join(out), encoding="utf-8")


if __name__ == "__main__":
    main()


def mw_etymologies() -> None:
    """Second pass: Merriam-Webster's etymology and usage notes for terms
    still without a source community. Appends to the same review file."""
    import importlib.util
    from bs4 import BeautifulSoup
    from pathlib import Path
    from urllib.parse import quote

    spec = importlib.util.spec_from_file_location("mw", Path(__file__).with_name("02_lookup_mw.py"))
    mw = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mw)
    seed = load_seed().set_index("id")
    origins = pd.read_csv(RAW / "origins.csv", dtype=str, keep_default_na=False)
    terms = pd.read_csv(PROCESSED / "terms.csv", dtype=str, keep_default_na=False)
    left = set(origins[origins["origin_community"].isin(["", "general"])]["term_id"]) & set(terms["id"])
    out = []
    for i in sorted(left):
        slug = mw.headword(seed.loc[i, "term"])
        html = polite_get("https://www.merriam-webster.com/dictionary/" + quote(slug), host_delay=3.0,
                          cache_dir=CACHE / "mw_full")
        soup = BeautifulSoup(html, "lxml")
        bits = [s.get_text(" ", strip=True) for s in soup.select(
            ".etymology-content-section p, .et, .usage-paragraph, .wotw-content p, .word-history-section p")]
        out.append(f"\n### {i} «{seed.loc[i, 'term']}» mw={slug}\n" + "\n".join(b[:400] for b in bits[:6]))
        print(i, len(bits), flush=True)
    (CACHE / "origin_research_mw.txt").write_text("".join(out), encoding="utf-8")
