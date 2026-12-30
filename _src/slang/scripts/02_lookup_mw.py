"""Look every seed term up on Merriam-Webster for its "First Known Use".

Merriam-Webster is the cross-check on Green's: a second, independently
researched first-use date. Only the date line and the sense it refers to are
committed (data/raw/mw/first_known_use.csv). Definitions are kept in the
gitignored cache for choosing the matching sense.

Pages are fetched one every 3 s; robots.txt allows /dictionary/. Only the
relevant sections are cached, because each page is ~700 KB.
"""

from __future__ import annotations

import json
import re
import sys
import time
from urllib.parse import quote

import pandas as pd
import requests
from bs4 import BeautifulSoup

from common import CACHE, RAW, USER_AGENT, load_seed

BASE = "https://www.merriam-webster.com/dictionary/"
DELAY = 3.0
PAGE_CACHE = CACHE / "mw"


def headword(term: str) -> str:
    t = re.sub(r"\s*\(.*?\)\s*", "", term)          # "dig (understand)" -> "dig"
    t = re.sub(r"^the\s+", "", t, flags=re.I)        # "the bee's knees" -> "bee's knees"
    return t.strip(" !")


def fetch(slug: str) -> dict:
    PAGE_CACHE.mkdir(parents=True, exist_ok=True)
    path = PAGE_CACHE / (re.sub(r"[^\w-]+", "_", slug) + ".json")
    if path.exists():
        return json.loads(path.read_text(encoding="utf-8"))
    time.sleep(DELAY)
    url = BASE + quote(slug)
    resp = requests.get(url, headers={"User-Agent": USER_AGENT}, timeout=40, allow_redirects=True)
    data = {"slug": slug, "url": url, "status": resp.status_code, "final_url": resp.url,
            "entries": [], "fku": []}
    if resp.ok and "/dictionary/" in resp.url:
        soup = BeautifulSoup(resp.text, "lxml")
        for ent in soup.select("div[id^=dictionary-entry-]"):
            hw = ent.select_one(".hword")
            fl = ent.select_one(".fl, .parts-of-speech")
            defs = [d.get_text(" ", strip=True)[:120] for d in ent.select("span.dtText")][:8]
            data["entries"].append({"id": ent.get("id"), "hw": hw.get_text(" ", strip=True) if hw else "",
                                    "pos": fl.get_text(" ", strip=True) if fl else "", "defs": defs})
        for p in soup.select(".first-known-content-section p.ety-sl"):
            data["fku"].append({"entry": p.get("data-entry-id"), "text": p.get_text(" ", strip=True)})
    path.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    return data


def main(only: list[str] | None = None) -> None:
    seed = load_seed()
    if only:
        seed = seed[seed["id"].isin(only)]
    rows, review = [], []
    for _, t in seed.iterrows():
        slug = headword(t["term"])
        d = fetch(slug)
        review.append(f"\n### {t['id']} «{t['term']}» mw={slug!r} status={d['status']} -> {d['final_url']}")
        for e in d["entries"]:
            review.append(f"  [{e['id']}] {e['hw']} ({e['pos']}): " + " | ".join(e["defs"][:5]))
        for f in d["fku"]:
            m = re.search(r"\b(1[2-9]\d\d|20[0-2]\d)\b", f["text"])
            century = re.search(r"(\d{1,2})(?:st|nd|rd|th) century", f["text"])
            year = int(m.group(1)) if m else None
            rows.append(dict(term_id=t["id"], mw_slug=slug, entry=f["entry"], text=f["text"],
                             year=year, century=int(century.group(1)) if century and not year else None,
                             url=d["final_url"]))
            review.append(f"    FKU entry {f['entry']}: {f['text']}")
        print(f"{t['id']:<28} {slug!r:<26} {d['status']} {len(d['fku'])} dates", flush=True)
    (RAW / "mw").mkdir(parents=True, exist_ok=True)
    target = RAW / "mw" / ("first_known_use.csv" if not only else "first_known_use_partial.csv")
    pd.DataFrame(rows).to_csv(target, index=False)
    (CACHE / "mw_review.txt").write_text("\n".join(review), encoding="utf-8")
    print(f"wrote {len(rows)} rows to {target}")


if __name__ == "__main__":
    main(sys.argv[1:] or None)
