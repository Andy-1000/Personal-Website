"""Shared paths and a polite, caching HTTP getter for the pipeline scripts."""

from __future__ import annotations

import hashlib
import time
from pathlib import Path

import pandas as pd
import requests

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
CACHE = RAW / "_cache"  # gitignored: copyrighted pages, kept only to avoid refetching
PROCESSED = ROOT / "data" / "processed"
FRONTEND = ROOT / "src" / "data"

USER_AGENT = "slang-story-research/0.1 (+https://andysansness.com/slang)"
_last_request: dict[str, float] = {}


def load_seed() -> pd.DataFrame:
    seed = pd.read_csv(RAW / "terms_seed.csv", dtype=str, keep_default_na=False)
    dupes = seed["id"][seed["id"].duplicated()]
    if len(dupes):
        raise SystemExit(f"duplicate ids in terms_seed.csv: {sorted(set(dupes))}")
    return seed


def polite_get(url: str, *, host_delay: float, cache_dir: Path | None = None,
               params: dict | None = None, timeout: float = 40) -> str:
    """GET a URL at most once per `host_delay` seconds per host, caching the body.

    The cache key is the full URL including params, so reruns of a script never
    hit the network for anything already fetched.
    """
    req = requests.Request("GET", url, params=params).prepare()
    full_url = req.url
    if cache_dir is not None:
        cache_dir.mkdir(parents=True, exist_ok=True)
        key = hashlib.sha1(full_url.encode()).hexdigest()[:16]
        path = cache_dir / f"{key}.txt"
        if path.exists():
            return path.read_text(encoding="utf-8")
    host = requests.utils.urlparse(full_url).netloc
    wait = _last_request.get(host, 0) + host_delay - time.time()
    if wait > 0:
        time.sleep(wait)
    for attempt in range(4):
        resp = requests.get(full_url, headers={"User-Agent": USER_AGENT}, timeout=timeout)
        _last_request[host] = time.time()
        if resp.status_code == 429 or resp.status_code >= 500:
            time.sleep(host_delay * (attempt + 2) * 3)
            continue
        break
    if resp.status_code == 404:
        body = ""
    else:
        resp.raise_for_status()
        body = resp.text
    if cache_dir is not None:
        path.write_text(body, encoding="utf-8")
    return body
