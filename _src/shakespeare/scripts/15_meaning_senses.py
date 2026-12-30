"""Senses for the meaning-shift cards, from Wiktionary, with revision IDs.

The cards in section 6 set the sense Shakespeare used beside the sense the
word has today. Both glosses come from Wiktionary's English definitions (CC
BY-SA 4.0), so each is traceable to a page revision.

Step 1 (this script): fetch the current wikitext of each candidate page and
write every English definition line, numbered, to
data/processed/wiktionary_senses.csv:
  page, revid, timestamp, pos, n, depth, labels, gloss, quotes_shakespeare
(quotes_shakespeare: the sense's own quotation lines name Shakespeare)

Step 2 (by hand): data/raw/meaning_shifts.csv picks a "then" and a "now" sense
for each card by (page, pos, n). 14_export.py joins the two and refuses a card
whose pick no longer matches the stored revision.

Cached responses live in data/raw/_cache/wiktionary/.
"""

from __future__ import annotations

import json
import re

import pandas as pd

from common import CACHE, PROCESSED, polite_get

API = "https://en.wiktionary.org/w/api.php"
PAGES = ["excitement", "advertising", "bedroom", "savagery", "hint", "informal", "rendezvous",
         "uncomfortable", "retirement", "compulsive", "addiction", "fashionable"]
POS = ("Noun", "Verb", "Adjective", "Adverb")


def fetch(pages: list[str]) -> list[dict]:
    params = {"action": "query", "prop": "revisions", "rvprop": "ids|timestamp|content", "rvslots": "main",
              "titles": "|".join(pages), "format": "json", "formatversion": 2}
    r = json.loads(polite_get(API, params=params, host_delay=1.0, cache_dir=CACHE / "wiktionary"))
    return r["query"]["pages"]


def english(wikitext: str) -> str:
    m = re.search(r"^==English==\s*$(.*?)(?=^==[^=]|\Z)", wikitext, re.M | re.S)
    return m.group(1) if m else ""


def clean(line: str) -> tuple[str, str]:
    """Plain text of a definition line, and its context labels ("obsolete")."""
    labels = []
    for m in re.finditer(r"\{\{(?:lb|label)\|en\|([^}]*)\}\}", line):
        labels += [p for p in m.group(1).split("|") if p and p not in ("_", "or", "and")]
    t = re.sub(r"\{\{(?:lb|label)\|en\|[^}]*\}\}", "", line)
    t = re.sub(r"\{\{(?:gloss|gl)\|([^}]*)\}\}", r"(\1)", t)
    t = re.sub(r"\{\{(?:l|m|w|ll)\|[^|}]*\|([^|}]*)(?:\|[^}]*)?\}\}", r"\1", t)
    t = re.sub(r"\{\{[^{}]*\}\}", "", t)
    t = re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]*)\]\]", r"\1", t)
    t = re.sub(r"'''?", "", t)
    t = re.sub(r"<[^>]+>", "", t)
    return re.sub(r"\s+", " ", t).strip(" ;"), ", ".join(labels)


def main() -> None:
    rows = []
    for p in fetch(PAGES):
        if p.get("missing"):
            print("missing:", p["title"])
            continue
        rev = p["revisions"][0]
        text = english(rev["slots"]["main"]["content"])
        pos, n = "", 0
        for line in text.splitlines():
            h = re.match(r"^===+\s*([A-Za-z ]+?)\s*===+\s*$", line)
            if h:
                if h.group(1) in POS:
                    pos, n = h.group(1), 0
                elif h.group(1) not in ("Usage notes",):
                    pos = pos if h.group(1).startswith(("Synonym", "Quotation")) else ""
                continue
            if pos and rows and re.match(r"^#+\*", line) and "Shakespeare" in line:
                rows[-1]["quotes_shakespeare"] = True
            d = re.match(r"^(#+)\s+(?![:*])(.*)$", line)
            if pos and d:
                depth = len(d.group(1))
                if depth == 1:
                    n += 1
                gloss, labels = clean(d.group(2))
                rows.append({"page": p["title"], "revid": rev["revid"], "timestamp": rev["timestamp"],
                             "pos": pos, "n": n, "depth": depth, "labels": labels, "gloss": gloss,
                             "quotes_shakespeare": False})
    out = pd.DataFrame(rows)
    out.to_csv(PROCESSED / "wiktionary_senses.csv", index=False)
    print(f"{len(out)} sense lines from {out['page'].nunique()} pages")


if __name__ == "__main__":
    main()
