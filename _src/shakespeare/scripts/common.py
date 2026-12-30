"""Shared paths, a polite caching HTTP getter, and the download manifest."""

from __future__ import annotations

import csv
import datetime as dt
import hashlib
import time
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
CACHE = RAW / "_cache"  # gitignored
PROCESSED = ROOT / "data" / "processed"
REVIEW = ROOT / "data" / "manual-review"
FRONTEND = ROOT / "src" / "data"
MANIFEST = RAW / "MANIFEST.csv"

USER_AGENT = "shakespeare-story-research/0.1 (+https://andysansness.com/shakespeare)"
_last_request: dict[str, float] = {}


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def record_download(path: Path, url: str, note: str = "") -> None:
    """Add or replace the manifest row for `path` (relative to data/raw)."""
    rel = path.relative_to(RAW).as_posix()
    rows = []
    if MANIFEST.exists():
        with MANIFEST.open(encoding="utf-8", newline="") as f:
            rows = [r for r in csv.DictReader(f) if r["path"] != rel]
    rows.append({"path": rel, "url": url, "fetched": dt.date.today().isoformat(),
                 "bytes": path.stat().st_size, "sha256": sha256(path), "note": note})
    rows.sort(key=lambda r: r["path"])
    with MANIFEST.open("w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=["path", "url", "fetched", "bytes", "sha256", "note"])
        w.writeheader()
        w.writerows(rows)


def download(url: str, dest: Path, note: str = "", retries: int = 4) -> Path:
    """Stream a file to disk (skipping it if already present) and log it in the manifest."""
    if dest.exists() and dest.stat().st_size > 0:
        return dest
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_suffix(dest.suffix + ".part")
    for attempt in range(retries):
        try:
            with requests.get(url, headers={"User-Agent": USER_AGENT}, stream=True,
                              timeout=120, allow_redirects=True) as r:
                r.raise_for_status()
                with tmp.open("wb") as f:
                    for chunk in r.iter_content(1 << 20):
                        f.write(chunk)
            tmp.replace(dest)
            record_download(dest, url, note)
            return dest
        except (requests.RequestException, OSError) as e:
            print(f"  retry {attempt + 1} for {dest.name}: {e}", flush=True)
            time.sleep(10 * (attempt + 1))
    raise SystemExit(f"failed to download {url}")


def polite_get(url: str, *, host_delay: float, cache_dir: Path | None = None,
               params: dict | None = None, timeout: float = 40) -> str:
    """GET a URL at most once per `host_delay` seconds per host, caching the body."""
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
