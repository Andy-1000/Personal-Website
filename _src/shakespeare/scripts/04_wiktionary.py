"""Wiktionary as the open, secondary source: etymology notes and phrase leads.

For every frame headword, plus every page Wiktionary itself links to
Shakespeare, fetch the current wikitext (50 pages per API request) and keep:
  revid, timestamp            so each note can be traced to a revision
  mentions_shakespeare        the English etymology names Shakespeare
  wikt_first_year             a year from "first attested (in) 1599"-style wording
  snippet                     up to 300 characters around the mention (CC BY-SA,
                              internal only; never shown on the page verbatim)

Leads come from Category:English terms coined by William Shakespeare and from
full-text searches. Multiword pages whose English etymology names Shakespeare
become phrase leads. They are leads, not sources: each still needs the OED.

Outputs data/processed/wiktionary.csv and data/processed/phrase_leads.csv.
Raw API responses are cached in data/raw/_cache/wiktionary/.
"""

from __future__ import annotations

import json
import re

import pandas as pd

from common import CACHE, PROCESSED, polite_get

API = "https://en.wiktionary.org/w/api.php"
SEARCHES = ['"first attested" Shakespeare', '"coined by William Shakespeare"', '"coined by Shakespeare"',
            '"popularized by Shakespeare"', '"from William Shakespeare\'s"']
CATEGORY = "Category:English terms coined by William Shakespeare"


def api(params: dict) -> dict:
    params = {"format": "json", "formatversion": 2, **params}
    return json.loads(polite_get(API, params=params, host_delay=1.0, cache_dir=CACHE / "wiktionary"))


def leads() -> dict[str, str]:
    found: dict[str, str] = {}
    r = api({"action": "query", "list": "categorymembers", "cmtitle": CATEGORY, "cmlimit": 500})
    for m in r["query"]["categorymembers"]:
        found.setdefault(m["title"], "category")
    for q in SEARCHES:
        off = 0
        while True:
            r = api({"action": "query", "list": "search", "srsearch": q, "srnamespace": 0,
                     "srlimit": 500, "sroffset": off})
            for m in r["query"]["search"]:
                found.setdefault(m["title"], f"search: {q}")
            if "continue" in r and off < 2000:
                off = r["continue"]["sroffset"]
            else:
                break
    return found


def english_etymology(wikitext: str) -> str:
    m = re.search(r"^==English==\s*$(.*?)(?=^==[^=]|\Z)", wikitext, re.M | re.S)
    if not m:
        return ""
    eng = m.group(1)
    parts = re.findall(r"^===+\s*Etymology[^=]*===+\s*$(.*?)(?=^===|\Z)", eng, re.M | re.S)
    return "\n".join(parts)


def summarise(title: str, page: dict) -> dict:
    row = {"title": title, "exists": False, "revid": "", "timestamp": "",
           "mentions_shakespeare": False, "wikt_first_year": "", "snippet": ""}
    if page.get("missing") or "revisions" not in page:
        return row
    rev = page["revisions"][0]
    ety = english_etymology(rev["slots"]["main"]["content"])
    row.update(exists=True, revid=rev["revid"], timestamp=rev["timestamp"])
    m = re.search(r"Shakespeare", ety)
    if m:
        row["mentions_shakespeare"] = True
        s = re.sub(r"\s+", " ", ety[max(0, m.start() - 150): m.start() + 150])
        row["snippet"] = s
    y = re.search(r"first attested[^.\n]{0,40}?\b(1[2-8]\d\d)\b", ety)
    if y:
        row["wikt_first_year"] = y.group(1)
    return row


def fetch(titles: list[str]) -> list[dict]:
    rows = []
    for i in range(0, len(titles), 50):
        batch = titles[i:i + 50]
        r = api({"action": "query", "prop": "revisions", "rvprop": "ids|timestamp|content",
                 "rvslots": "main", "titles": "|".join(batch)})
        norm = {n["from"]: n["to"] for n in r["query"].get("normalized", [])}
        pages = {p["title"]: p for p in r["query"]["pages"]}
        for t in batch:
            rows.append(summarise(t, pages.get(norm.get(t, t), {"missing": True})))
        print(f"  wiktionary {i + len(batch)}/{len(titles)}", flush=True)
    return rows


def main() -> None:
    frame = pd.read_csv(PROCESSED / "frame.csv", dtype=str, keep_default_na=False)
    lead_src = leads()
    heads = [h.replace("’", "'") for h in frame["headword"].unique()]
    titles = list(dict.fromkeys(heads + sorted(lead_src)))
    df = pd.DataFrame(fetch(titles))
    df["in_frame"] = df["title"].isin(heads)
    df["lead_source"] = df["title"].map(lead_src).fillna("")
    df.to_csv(PROCESSED / "wiktionary.csv", index=False, encoding="utf-8")

    phrases = df[(df["title"].str.contains(" ")) & df["mentions_shakespeare"] & (df["lead_source"] != "")]
    phrases = phrases[["title", "revid", "timestamp", "lead_source", "wikt_first_year", "snippet"]]
    phrases.to_csv(PROCESSED / "phrase_leads.csv", index=False, encoding="utf-8")

    f = df[df["in_frame"]]
    print(f"frame headwords with a Wiktionary page: {f['exists'].sum()} of {len(f)}")
    print(f"  whose etymology names Shakespeare:    {f['mentions_shakespeare'].sum()}")
    print(f"leads not in the frame: {((df['lead_source'] != '') & ~df['in_frame']).sum()}")
    print(f"phrase leads (multiword, etymology names Shakespeare): {len(phrases)}")


if __name__ == "__main__":
    main()
