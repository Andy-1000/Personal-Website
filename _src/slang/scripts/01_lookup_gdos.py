"""Look every seed term up in Green's Dictionary of Slang (GDoS).

For each term, the first query in `gdos_query` (alternatives separated by "|")
that returns results is used. Every matching entry is fetched and split into
senses, with the dates and regions of each sense's quotations.

Outputs
  data/raw/gdos/senses.csv  committed: ids, sense numbers, short usage labels,
                            first/last citation year, citation counts, regions.
                            No definitions or quotations: those are GDoS's text.
  data/raw/_cache/gdos_review.txt
                            local only: the same rows with GDoS's definitions,
                            used to choose the right sense for each term.

Requests are spaced 1 s apart (one at a time) and cached, so a rerun costs nothing.
"""

from __future__ import annotations

import re
import sys
from collections import Counter

import pandas as pd
from bs4 import BeautifulSoup

from common import CACHE, RAW, load_seed, polite_get

BASE = "https://greensdictofslang.com"
DELAY = 1.0
HTML_CACHE = CACHE / "gdos"


def norm_hw(s: str) -> str:
    s = s.lower().replace("’", "'").replace("'", "")
    s = re.sub(r"^the\s+|,\s*the$", "", s.strip())
    return " ".join(re.sub(r"[^a-z0-9 ]+", " ", s).split())


def search(query: str) -> list[tuple[str, str]]:
    """Entry links for a query, keeping only those whose headword (or phrase
    sub-headword) matches it. Common words return up to 30 results, mostly
    compounds; if nothing matches exactly, the first five results are kept."""
    html = polite_get(f"{BASE}/search/basic", params={"q": query},
                      host_delay=DELAY, cache_dir=HTML_CACHE)
    soup = BeautifulSoup(html, "lxml")
    links, matched = [], []
    for a in soup.select("#searchresults a.srlink"):
        href = a.get("href", "")
        m = re.match(r"/entry/([a-z0-9]+)(?:#([a-z0-9]+))?", href)
        if not m:
            continue
        link = (m.group(1), m.group(2) or "")
        links.append(link)
        hw = a.select_one(".subhw") or a.select_one(".srhead .hw")
        if hw is not None and norm_hw(hw.get_text(" ", strip=True).rstrip(",!")) == norm_hw(query):
            matched.append(link)
    links = matched or links[:5]
    # A single exact hit can redirect straight to the entry page.
    if not links:
        canon = soup.select_one("article.entry")
        if canon is not None:
            raise RuntimeError(f"search for {query!r} returned an entry page; handle redirect")
    return links


def first_year(text: str) -> int | None:
    m = re.search(r"\b(1[5-9]\d\d|20[0-2]\d)\b", text or "")
    return int(m.group(1)) if m else None


def parse_definition_block(block, *, entry_id, sub_id, headword, pos, homonym, subhw):
    rows = []
    current = None
    for el in block.descendants:
        if getattr(el, "name", None) == "p" and (el.get("id") or "").startswith("sn"):
            text = el.get_text(" ", strip=True)
            sense_no = (el.get("id") or "sn")[2:] or "1"
            label = ""
            body = re.sub(r"^\s*[\d]+\s*\.?\s*", "", text)
            m = re.match(r"^\(([^)]{1,60})\)\s*", body)
            if m:
                label = m.group(1).strip()
                body = body[m.end():]
            current = dict(entry_id=entry_id, sub_id=sub_id, headword=headword, pos=pos,
                           homonym=homonym, subheadword=subhw, sense_no=sense_no,
                           label=label, definition=body, years=[], regions=Counter())
            rows.append(current)
        elif getattr(el, "name", None) == "tr" and "quotation" in (el.get("class") or []):
            if current is None:
                continue
            y = first_year(el.get("data-dates", "")) or first_year(el.get_text(" ", strip=True)[:12])
            if y:
                current["years"].append(y)
            flag = el.select_one("td.flag img")
            if flag is not None:
                current["regions"][flag.get("alt", "").strip("[]")] += 1
    return rows


def parse_entry(entry_id: str) -> tuple[list[dict], str]:
    html = polite_get(f"{BASE}/entry/{entry_id}", host_delay=DELAY, cache_dir=HTML_CACHE)
    soup = BeautifulSoup(html, "lxml")
    art = soup.select_one("article.entry")
    if art is None:
        return [], ""
    head = art.select_one("h2.head")
    headword = head.select_one(".hw").get_text(strip=True) if head else ""
    pos = head.select_one(".pos").get_text(strip=True) if head and head.select_one(".pos") else ""
    hom = head.select_one(".homonym").get_text(strip=True) if head and head.select_one(".homonym") else ""
    ety = art.select_one("section.etymology")
    etymology = ety.get_text(" ", strip=True) if ety else ""
    rows = []
    for block in art.find_all("section", class_="definition", recursive=False):
        rows += parse_definition_block(block, entry_id=entry_id, sub_id="", headword=headword,
                                       pos=pos, homonym=hom, subhw="")
    for sub in art.select("article.subentry"):
        subhw = sub.select_one(".subhw").get_text(" ", strip=True) if sub.select_one(".subhw") else ""
        for block in sub.find_all("section", class_="definition", recursive=False):
            rows += parse_definition_block(block, entry_id=entry_id, sub_id=sub.get("id", ""),
                                           headword=headword, pos=pos, homonym=hom, subhw=subhw)
    # Sense ids inside sub-entries are not unique (several senses can all be
    # "sn1"), so key every sense by its position within its entry or sub-entry.
    seen: Counter = Counter()
    for r in rows:
        seen[r["sub_id"]] += 1
        r["k"] = seen[r["sub_id"]]
    return rows, etymology


def main(only: list[str] | None = None) -> None:
    seed = load_seed()
    if only:
        seed = seed[seed["id"].isin(only)]
    out, review = [], []
    for _, term in seed.iterrows():
        queries = [q.strip() for q in term["gdos_query"].split("|") if q.strip()]
        used, links = "", []
        for q in queries:
            links = search(q)
            if links:
                used = q
                break
        review.append(f"\n### {term['id']}  «{term['term']}»  query={used!r}  ({len(links)} results)")
        seen_entries = []
        for entry_id, anchor in links:
            if entry_id not in seen_entries:
                seen_entries.append(entry_id)
        phrase = used.lower().replace("'", "’") if used else ""
        for entry_id in seen_entries:
            rows, etymology = parse_entry(entry_id)
            if rows:
                r0 = rows[0]
                review.append(f"  [{entry_id}] {r0['headword']} {r0['pos']}{r0['homonym']}  ety: {etymology[:160]}")
            for r in rows:
                if r["sub_id"]:
                    sub = r["subheadword"].lower().replace("'", "’")
                    words = [w for w in re.split(r"\W+", phrase) if len(w) > 2]
                    if not any(w in sub for w in words):
                        continue
                yrs = sorted(r["years"])
                key = f"{entry_id}" + (f"#{r['sub_id']}" if r["sub_id"] else "") + f"/{r['k']}"
                rec = dict(term_id=term["id"], key=key, query=used, entry_id=entry_id, sub_id=r["sub_id"],
                           headword=r["headword"], pos=r["pos"], homonym=r["homonym"],
                           subheadword=r["subheadword"], sense_no=r["sense_no"], label=r["label"],
                           first_year=yrs[0] if yrs else None, last_year=yrs[-1] if yrs else None,
                           n_quotes=len(yrs),
                           regions=";".join(f"{k}:{v}" for k, v in r["regions"].most_common()),
                           url=f"{BASE}/entry/{entry_id}" + (f"#{r['sub_id']}" if r["sub_id"] else f"#sn{r['sense_no']}"))
                out.append(rec)
                where = f"#{r['sub_id']} {r['subheadword']}" if r["sub_id"] else ""
                review.append(f"    {key:<22} {where} s{r['sense_no']:<3} {rec['first_year']}–{rec['last_year']} n={len(yrs):<3}"
                              f" ({r['label']}) {r['definition'][:110]}  [{rec['regions']}]")
        print(f"{term['id']:<28} {used!r:<24} {len(links)} links", flush=True)
    df = pd.DataFrame(out)
    (RAW / "gdos").mkdir(parents=True, exist_ok=True)
    target = RAW / "gdos" / ("senses.csv" if not only else "senses_partial.csv")
    df.to_csv(target, index=False)
    (CACHE / "gdos_review.txt").write_text("\n".join(review), encoding="utf-8")
    print(f"wrote {len(df)} sense rows to {target}")


if __name__ == "__main__":
    main(sys.argv[1:] or None)
