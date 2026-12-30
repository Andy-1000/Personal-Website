"""The OED's public factsheets for every core entry: revision status and earliest evidence.

OED Online's search results and each entry's "Factsheet" tab are open to
everyone. They give, for the entry as a whole:
  - its revision status ("Revised 2014", or not yet fully revised)
  - "OED's earliest evidence for eyeball is from 1575, in the writing of
    William Patten, author."
  - a 0-8 frequency band for modern use
The quotations behind each *sense* ("Meaning & use") need a subscription, so a
claim about a new sense of an older word can't be settled here: those rows are
marked `needs_sense_check` for the signed-in pass.

Requests are spaced 3 seconds apart. Pages are cached in data/raw/_cache/oed/
(gitignored: OUP copyright); only the extracted facts are written out, to
data/processed/oed_factsheets.csv.
"""

from __future__ import annotations

import datetime as dt
import hashlib
import json
import re
import time
from html import unescape
from urllib.parse import quote

import pandas as pd
import requests

from common import CACHE, PROCESSED

BASE = "https://www.oed.com"
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0 Safari/537.36"
DELAY = 3.0
CACHE_DIR = CACHE / "oed"
_session = requests.Session()
_session.headers["User-Agent"] = UA
_last = [0.0]


def get(path: str) -> str:
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    f = CACHE_DIR / (hashlib.sha1(path.encode()).hexdigest()[:16] + ".html")
    if f.exists():
        return f.read_text(encoding="utf-8")
    for attempt in range(4):
        wait = _last[0] + DELAY - time.time()
        if wait > 0:
            time.sleep(wait)
        r = _session.get(BASE + path, timeout=60, allow_redirects=True)
        _last[0] = time.time()
        if r.status_code in (429, 503):
            time.sleep(60 * (attempt + 1))
            continue
        break
    if r.status_code == 404:
        return ""
    r.raise_for_status()
    f.write_text(r.text, encoding="utf-8")
    return r.text


def text(s: str) -> str:
    return re.sub(r"\s+", " ", unescape(re.sub(r"<[^>]+>", "", s))).strip()


def search(q: str) -> list[dict]:
    page = get(f"/search/dictionary/?scope=Entries&q={quote(q)}")
    items = []
    for block in re.findall(r'<div class="resultsSetItem">(.*?)View entry</a>', page, re.S):
        slug = re.search(r'id="([^"]+)"', block)
        hw = re.search(r'<h3 class="resultTitle"[^>]*>(.*?)</h3>', block, re.S)
        date = re.search(r'<span class="dateRange">(.*?)</span>', block, re.S)
        freq = re.search(r'aria-valuenow="(\d)"', block)
        if slug and hw:
            items.append({"slug": slug.group(1), "label": text(hw.group(1)),
                          "dates": text(date.group(1)) if date else "",
                          "freq_band": int(freq.group(1)) if freq else None})
    return items


def squash(s: str) -> str:
    s = s.lower().replace("’", "'")
    s = re.sub(r"[\s\-',.]", "", s)
    return s.replace("our", "or").replace("re", "er")


def choose(items: list[dict], head: str, pos: str, homograph: str, play_end: str) -> tuple[dict | None, str]:
    want = squash(head)
    same = [it for it in items if squash(it["label"].rsplit(",", 1)[0]) == want]
    if not same:
        return None, "no entry with this headword"
    if pos:
        exact = [it for it in same if it["slug"].endswith(f"_{pos}{homograph}")] if homograph else []
        if exact:
            return exact[0], "exact"
        by_pos = [it for it in same if re.search(rf"_{pos}\d*$", it["slug"])]
        if len(by_pos) == 1:
            return by_pos[0], "part of speech"
        if by_pos:
            same = by_pos
    if len(same) == 1:
        return same[0], "headword only"
    # Several homographs: take the one whose first date is nearest the play.
    def start(it):
        m = re.search(r"(\d{3,4})", it["dates"])
        return int(m.group(1)) if m else 9999
    target = int(float(play_end)) if play_end else 1600
    best = min(same, key=lambda it: abs(start(it) - target))
    return best, "ambiguous: nearest date"


# The author clause is missing when the source is anonymous ("is from 1610.").
EARLIEST = re.compile(r"OED's earliest evidence for (.+?) is from (.+?)(?:, (?:in|by) (?:the writing of )?(.+?))?\.\s*$")


def factsheet(slug: str) -> dict:
    page = get(f"/dictionary/{slug}?tab=factsheet")
    status = re.search(r'<span class="entry-status">(.*?)<button', page, re.S)
    paras = re.findall(r'<div class="earliest-known-use">(.*?)</div>', page, re.S)
    sentences = [text(p) for p in re.findall(r"<p>(.*?)</p>", paras[0], re.S)] if paras else []
    ev = next((s for s in sentences if s.startswith("OED's earliest evidence")), "")
    out = {"entry_status": text(status.group(1)) if status else "", "earliest_sentence": ev,
           "earliest_when": "", "earliest_year": "", "earliest_author": ""}
    m = EARLIEST.search(ev)
    if m:
        out["earliest_when"] = m.group(2)
        y = re.search(r"(\d{3,4})", m.group(2))
        out["earliest_year"] = y.group(1) if y else ""
        out["earliest_author"] = m.group(3) or ""
    return out


def main() -> None:
    core = pd.read_csv(PROCESSED / "core_candidates.csv", dtype=str, keep_default_na=False)
    get("/?tl=true")  # sets the session cookies
    rows = []
    for n, r in enumerate(core.itertuples(index=False), 1):
        head = r.headword.replace("’", "'")
        items = search(head)
        chosen, how = choose(items, head, r.pos, r.homograph, r.play_year_end) if items else (None, "no results")
        row = {"core_id": r.core_id, "kind": r.kind, "headword": r.headword, "pos": r.pos,
               "homograph": r.homograph, "candidates": json.dumps(items[:8], ensure_ascii=False),
               "oed_slug": chosen["slug"] if chosen else "", "oed_label": chosen["label"] if chosen else "",
               "oed_dates": chosen["dates"] if chosen else "", "freq_band": chosen["freq_band"] if chosen else "",
               "match": how, "fetched_on": dt.date.today().isoformat()}
        if chosen:
            row.update(factsheet(chosen["slug"]))
            if not row["earliest_year"]:
                # No earliest-use sentence on the page: fall back to the entry's date range.
                y = re.search(r"(\d{3,4})", chosen["dates"])
                row["earliest_year"] = y.group(1) if y else ""
                row["earliest_when"] = chosen["dates"].rstrip("–") + " (entry date range)"
        rows.append(row)
        if n % 25 == 0:
            print(f"  oed {n}/{len(core)}", flush=True)
    df = pd.DataFrame(rows)
    st = df.get("entry_status", pd.Series(dtype=str)).fillna("")
    df["revised_year"] = st.str.extract(r"Revised (\d{4})")[0]
    df["shakespeare_earliest"] = df.get("earliest_author", pd.Series(dtype=str)).fillna("").str.contains("Shakespeare")
    df.to_csv(PROCESSED / "oed_factsheets.csv", index=False, encoding="utf-8")
    w = df[df["kind"] == "word"]
    print(f"words: {len(w)}; matched to an entry: {(w['oed_slug'] != '').sum()}; "
          f"Shakespeare earliest for the entry: {w['shakespeare_earliest'].sum()}")
    p = df[df["kind"] == "phrase"]
    print(f"phrases: {len(p)}; with their own entry: {(p['oed_slug'] != '').sum()}")
    print(df["match"].value_counts().to_string())


if __name__ == "__main__":
    main()
