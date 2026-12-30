"""Checks the built site before it ships. Run after `npm run build`.

  - nothing under src/ imports $placeholder, and the build never says
    "PLACEHOLDER DATA"
  - the data the page ships is under 1 MB, and what loads before the reader
    scrolls (HTML plus the JavaScript it references) stays small when gzipped
  - no third-party scripts, styles, fonts or requests: the only external URLs
    are links a reader can click
  - no folder starting with "_" (GitHub Pages' Jekyll would drop it), and every
    asset path is under /shakespeare/

Exits non-zero on any failure.
"""

from __future__ import annotations

import gzip
import re
import sys

from common import FRONTEND, ROOT

BUILD = ROOT / "build"
TRACKERS = re.compile(r"googletagmanager|google-analytics|gtag\(|plausible|segment\.io|hotjar|facebook\.net|doubleclick",
                      re.I)
DATA_LIMIT = 1024 * 1024
INITIAL_GZ_LIMIT = 200 * 1024
# The site's own pages and icons, which the story may point to.
SITE_PATHS = {"/", "/favicon.ico", "/favicon.svg", "/apple-touch-icon.png"}


def main() -> int:
    fails: list[str] = []
    notes: list[str] = []

    for f in (ROOT / "src").rglob("*"):
        if f.is_file() and f.suffix in (".svelte", ".js", ".ts") and "$placeholder" in f.read_text(encoding="utf-8"):
            fails.append(f"{f.relative_to(ROOT)} imports $placeholder")

    if not (BUILD / "index.html").exists():
        print("no build/index.html: run npm run build first")
        return 1
    files = [f for f in BUILD.rglob("*") if f.is_file()]
    text_files = [f for f in files if f.suffix in (".html", ".js", ".css", ".json", ".svg")]
    for f in text_files:
        t = f.read_text(encoding="utf-8", errors="replace")
        if "PLACEHOLDER DATA" in t.upper() and "PLACEHOLDER DATA" in t:
            fails.append(f"{f.relative_to(BUILD)} contains PLACEHOLDER DATA")
        if TRACKERS.search(t):
            fails.append(f"{f.relative_to(BUILD)} references a tracker")
        # External URLs may only appear as link targets (href), never as sources.
        for m in re.finditer(r"""(src|url\(|import\(|fetch\()\s*['"]?(https?://[^'")\s]+)""", t):
            fails.append(f"{f.relative_to(BUILD)} loads {m.group(2)}")

    for d in BUILD.rglob("*"):
        if d.name[:1] in ("_", ".", "#", "~"):
            fails.append(f"{d.relative_to(BUILD)} starts with {d.name[0]} (Jekyll would drop it)")

    html = (BUILD / "index.html").read_text(encoding="utf-8")
    for m in re.finditer(r"%[a-z_]+%", html):
        fails.append(f"index.html has an unfilled copy token {m.group(0)}")
    for m in re.finditer(r"""(?:href|src)="(/[^"]*)\"""", html):
        if not m.group(1).startswith("/shakespeare/") and m.group(1) not in SITE_PATHS:
            fails.append(f"index.html points outside /shakespeare/: {m.group(1)}")

    data = sum(f.stat().st_size for f in FRONTEND.glob("*.json"))
    notes.append(f"src/data: {data / 1024:.0f} KB")
    if data > DATA_LIMIT:
        fails.append(f"src/data is {data / 1024:.0f} KB, over 1 MB")

    # What loads up front: the page and every script it references directly.
    initial = [BUILD / "index.html"]
    for rel in sorted(set(re.findall(r"""(app/immutable/[^"'()\s]+\.js)""", html))):
        p = BUILD / rel
        if p.exists():
            initial.append(p)
    gz = sum(len(gzip.compress(p.read_bytes())) for p in dict.fromkeys(initial))
    notes.append(f"initial load: {len(set(initial))} files, {gz / 1024:.0f} KB gzipped")
    if gz > INITIAL_GZ_LIMIT:
        fails.append(f"initial load is {gz / 1024:.0f} KB gzipped, over {INITIAL_GZ_LIMIT // 1024} KB")

    for n in notes:
        print(n)
    for f in fails:
        print("FAIL", f)
    print("ok" if not fails else f"{len(fails)} problem(s)")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
