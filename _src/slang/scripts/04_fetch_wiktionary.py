"""Fetch monthly English Wiktionary pageviews for every seed term.

Pageviews measure people *looking a word up*, not people using it. For slang
that makes them a proxy for the moment a word reaches people who don't already
know it: the "what does that mean?" stage of the cringe pipeline.

Coverage starts July 2015 (the Wikimedia pageviews API's first month), so
anything that peaked before then is left-censored. Only `agent=user` traffic
is used, which excludes self-identified bots; unannounced bots still leak in
and show up as one-month spikes, handled in 05_normalise.py.

Titles are resolved through the MediaWiki API first (following redirects and
trying a lower-case first letter), and the resolved title is recorded.
"""

from __future__ import annotations

import json
from urllib.parse import quote

import pandas as pd

from common import RAW, load_seed, polite_get

API = "https://en.wiktionary.org/w/api.php"
PV = ("https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/"
      "en.wiktionary/all-access/user/{title}/monthly/2015070100/2026093000")
OUT = RAW / "wiktionary"


def resolve(title: str) -> str | None:
    candidates = [title, title[:1].lower() + title[1:], title.lower()]
    for cand in dict.fromkeys(candidates):
        body = polite_get(API, params={"action": "query", "titles": cand, "redirects": 1,
                                       "format": "json", "formatversion": 2},
                          host_delay=0.5, cache_dir=RAW / "_cache" / "wikt_api")
        pages = json.loads(body)["query"]["pages"]
        if pages and not pages[0].get("missing"):
            return pages[0]["title"]
    return None


def main() -> None:
    seed = load_seed()
    OUT.mkdir(parents=True, exist_ok=True)
    rows, titles = [], []
    for _, t in seed.iterrows():
        if not t["wikt_title"]:
            continue
        title = resolve(t["wikt_title"])
        titles.append((t["id"], t["wikt_title"], title or ""))
        if not title:
            print(f"  no Wiktionary page: {t['id']} ({t['wikt_title']!r})")
            continue
        body = polite_get(PV.format(title=quote(title.replace(" ", "_"), safe="")),
                          host_delay=0.3, cache_dir=RAW / "_cache" / "wikt_pv")
        items = json.loads(body).get("items", []) if body else []
        for it in items:
            rows.append((t["id"], title, it["timestamp"][:4] + "-" + it["timestamp"][4:6], it["views"]))
        print(f"{t['id']:<28} {title!r:<30} {len(items)} months", flush=True)
    pd.DataFrame(titles, columns=["term_id", "seed_title", "resolved_title"]).to_csv(
        OUT / "titles.csv", index=False)
    pd.DataFrame(rows, columns=["term_id", "title", "month", "views"]).to_csv(
        OUT / "pageviews_monthly.csv", index=False)
    print(f"wrote {len(rows)} month rows for {len({r[0] for r in rows})} terms")


if __name__ == "__main__":
    main()
