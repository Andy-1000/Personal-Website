"""Third origin pass: alternative sources for terms still without a source
community (QA helper, not part of the pipeline).

Sources, each allowed by its robots.txt (Etymonline, Dictionary.com, Oxford
Learner's and others that block AI crawlers are not used):
- Merriam-Webster's editorial pages (Words We're Watching, Wordplay, Slang &
  Trending), found through its own sitemaps;
- Know Your Meme entries, for internet-era words;
- Wikipedia full-text search, for articles other than the word's own that
  discuss where it came from.

Pages are read only to find the passage that names a community; nothing is
copied into the data. Decisions, each with its source URL and our own note,
are made by hand in data/raw/origins.csv.

Output: data/raw/_cache/origin_research_alt.txt (not committed)
"""

from __future__ import annotations

import gzip
import json
import re

import pandas as pd
from bs4 import BeautifulSoup

from common import CACHE, RAW, FRONTEND, polite_get

ALT = CACHE / "alt"
WIKI = "https://en.wikipedia.org/w/api.php"
MW_SITEMAPS = ["slang", "articles"]

# Sentences that might say who first used a word.
CLUE = re.compile(
    r"black|african|aave|jazz|swing|jive|hip[- ]?hop|rap|drill|campus|college|student|"
    r"school|military|army|navy|soldier|sailor|marine|war\b|prison|underworld|criminal|"
    r"crook|gangster|surf|drug|hippie|counterculture|beat(nik)?s?\b|gay|ballroom|drag|"
    r"lgbt|queer|internet|online|twitter|tumblr|reddit|4chan|gaming|gamer|twitch|stream|"
    r"tiktok|vine|youtube|valley|teen|australia|british|cockney|sport|baseball|boxing|"
    r"basketball|football|wrestl|theat|vaudeville|circus|hollywood|film|movie|television|"
    r"\btv\b|sitcom|show|advertis|comic|cartoon|song|lyric|music|musician|coined|popular",
    re.I)


def sentences(text: str, term: str) -> list[str]:
    out = []
    for s in re.split(r"(?<=[.!?])\s+", text):
        if CLUE.search(s) and (term.lower() in s.lower() or "coined" in s.lower()):
            out.append(s.strip()[:350])
    return out


def mw_pages() -> list[str]:
    urls = []
    for name in MW_SITEMAPS:
        path = ALT / f"mw-{name}.txt"
        if not path.exists():
            raw = polite_get(f"https://www.merriam-webster.com/sitemap-ssl/{name}.xml.gz",
                             host_delay=3.0)
            path.write_text(raw, encoding="utf-8")
        body = path.read_text(encoding="utf-8")
        if body.startswith("\x1f\x8b"):
            body = gzip.decompress(body.encode("latin-1")).decode()
        urls += re.findall(r"https://www\.merriam-webster\.com/[^\s<]+", body)
    return urls


def get(url: str, **kw) -> str:
    """polite_get, but a refused or dropped connection just means no evidence."""
    try:
        return polite_get(url, **kw)
    except Exception as e:  # noqa: BLE001 - a review aid; report and carry on
        print("  skipped", url, type(e).__name__, flush=True)
        return ""


def page_text(url: str, delay: float, sub: str) -> str:
    html = get(url, host_delay=delay, cache_dir=ALT / sub)
    if not html:
        return ""
    soup = BeautifulSoup(html, "lxml")
    for bad in soup.select("script, style, nav, footer, header, aside"):
        bad.decompose()
    main = soup.select_one("main, article, #entry_body, .entry-body") or soup
    return " ".join(p.get_text(" ", strip=True) for p in main.select("p, li, h2, h3"))


def wiki_search(term: str) -> list[tuple[str, str]]:
    body = get(WIKI, host_delay=1.0, cache_dir=ALT / "wiki",
                      params={"action": "query", "list": "search", "format": "json",
                              "srsearch": f'"{term}" slang', "srlimit": 6})
    try:
        hits = json.loads(body)["query"]["search"]
    except (KeyError, ValueError):
        return []
    out = []
    for h in hits:
        text = get(WIKI, host_delay=1.0, cache_dir=ALT / "wiki",
                          params={"action": "query", "prop": "extracts", "explaintext": 1,
                                  "titles": h["title"], "format": "json", "redirects": 1})
        try:
            page = next(iter(json.loads(text)["query"]["pages"].values()))
            out.append((h["title"], page.get("extract", "")))
        except (KeyError, ValueError, StopIteration):
            pass
    return out


def slug(term: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", term.lower()).strip("-")


def main() -> None:
    origins = pd.read_csv(RAW / "origins.csv", dtype=str, keep_default_na=False)
    terms = {t["id"]: t for t in json.loads((FRONTEND / "terms.json").read_text("utf-8"))["terms"]}
    todo = [i for i in origins[(origins.origin_community == "general")
                               & (origins.origin_source == "")].term_id if i in terms]
    mw = mw_pages()
    alias = {"bougie": ["boujee"], "mansplain": ["mansplaining"], "goat": ["goat", "g-o-a-t"]}
    out = []
    for i in todo:
        t = terms[i]
        word = t["term"]
        block = [f"\n### {i} «{word}» first {t['att']} mainstream {round(t['pop'])}"]
        keys = [slug(word)] + alias.get(i, [])
        pat = re.compile(r"(^|[-/])(" + "|".join(map(re.escape, keys)) + r")($|[-/])")
        for url in [u for u in mw if pat.search(u.rsplit("/", 1)[-1])][:3]:
            for s in sentences(page_text(url, 3.0, "mw"), word)[:5]:
                block.append(f"MW {url}\n   {s}")
        if t["pop"] >= 1995:
            for k in keys:
                url = f"https://knowyourmeme.com/memes/{k}"
                for s in sentences(page_text(url, 4.0, "kym"), word)[:5]:
                    block.append(f"KYM {url}\n   {s}")
        for title, text in wiki_search(word):
            for s in sentences(text, word)[:3]:
                block.append(f"WIKI https://en.wikipedia.org/wiki/{title.replace(' ', '_')}\n   {s}")
        out.append("\n".join(block))
        print(i, len(block) - 1, flush=True)
    (CACHE / "origin_research_alt.txt").write_text("\n".join(out), encoding="utf-8")


if __name__ == "__main__":
    main()
