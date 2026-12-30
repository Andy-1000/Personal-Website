"""Fifth origin pass: full-text search of the Internet Archive's digitised
books for what slang dictionaries say about each remaining word (QA helper,
not part of the pipeline). For each word, keeps only hits from books whose
title marks them as dictionaries or histories of slang or words, and prints
the passage around the word, for review; decisions are made by hand in
data/raw/origins.csv.

Output: data/raw/_cache/origin_research_fts.txt (not committed)
"""

from __future__ import annotations

import json
import re

from common import CACHE, polite_get

API = "https://archive.org/services/search/beta/page_production/"
REFERENCE = re.compile(r"slang|words|dictionary|lexicon|vocabulary|jargon|argot|lingo|thesaurus|idiom|phrase", re.I)

# term_id: (phrase to search, pattern to find it in the passage)
WORDS: dict[str, tuple[str, str]] = {
    "hooey": ('"hooey"', r"hooey"),
    "jalopy": ('"jalopy"', r"jalop"),
    "flip-your-lid": ('"flip one\'s lid" OR "flip your lid"', r"flip\w* (one'?s|your|his) lid"),
    "go-ape": ('"go ape"', r"go(ing|ne)? ape"),
    "buddy": ('"buddy" slang', r"\bbuddy\b"),
    "bump-off": ('"bump off"', r"bump(ed)? off"),
    "blind-date": ('"blind date"', r"blind date"),
    "uptight": ('"uptight" slang', r"up-?tight"),
    "hang-out": ('"hang out" slang', r"hang out"),
    "giggle-water": ('"giggle water"', r"giggle[ -]water"),
    "mellow-out": ('"mellow out"', r"mellow out"),
    "boss": ('"boss" slang excellent', r"\bboss\b"),
    "savage": ('"savage" slang', r"\bsavage\b"),
    "cooked": ('"cooked" slang', r"\bcooked\b"),
    "cringey": ('"cringey" OR "cringy"', r"cringe?y"),
    "lousy": ('"lousy" slang', r"\blousy\b"),
}


def search(q: str, n: int = 100) -> list[dict]:
    body = polite_get(API, host_delay=2.0, cache_dir=CACHE / "ia_fts",
                      params={"user_query": q, "service_backend": "fts",
                              "hits_per_page": n, "page": 1})
    try:
        return json.loads(body)["response"]["body"]["hits"]["hits"]
    except (KeyError, ValueError, TypeError):
        return []


def main() -> None:
    out = []
    for tid, (q, pat) in WORDS.items():
        word = re.compile(pat, re.I)
        block = [f"\n### {tid}"]
        for h in search(q):
            f = h.get("fields", {})
            if not REFERENCE.search(str(f.get("title", ""))):
                continue
            frags = [re.sub(r"\s+", " ", s).replace("{{{", "").replace("}}}", "")
                     for s in h.get("highlight", {}).get("text", [])]
            frags = [s for s in frags if word.search(s)]
            if frags:
                block.append(f"{f.get('year')} {f.get('identifier')} | {str(f.get('title'))[:80]}")
                block += [f"    - {s[:300]}" for s in frags[:3]]
        out.append("\n".join(block))
        print(tid, len(block) - 1, flush=True)
    (CACHE / "origin_research_fts.txt").write_text("\n".join(out), encoding="utf-8")


if __name__ == "__main__":
    main()
