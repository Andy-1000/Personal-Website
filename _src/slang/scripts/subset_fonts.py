"""Subset the two web fonts to the characters the story uses.

Fraunces (display), Source Serif 4 (body) and Bricolage Grotesque (the
title's "bussin'") are all SIL Open Font License 1.1 with no Reserved Font Name, so modified copies may be shipped, with the
licence, under a different family name. Readers on slow phones download
about 75 KB instead of about 170 KB.

  Fraunces        characters subset; the optical-size axis pinned at 72 (the
                  story sets Fraunces almost only at display sizes); weight,
                  SOFT and WONK axes kept, as the era type cues use them.
  Source Serif 4  characters subset; all axes kept.

The character set is everything in the copy file and the term data, plus a
few typographic marks. Re-run after editing either (npm run fonts); the test
suite fails if the copy uses a character the fonts lack.

Output: src/lib/fonts/*.woff2, charset.txt and the licences beside them.
"""

from __future__ import annotations

import shutil
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "src" / "lib" / "fonts"
NM = ROOT / "node_modules" / "@fontsource-variable"
EXTRA = "0123456789–—‘’“”…·×←→↓†*% "


def charset() -> str:
    text = (ROOT / "src/lib/copy/story.aml").read_text(encoding="utf-8")
    text += (ROOT / "src/data/terms.json").read_text(encoding="utf-8")
    text += (ROOT / "src/data/events.json").read_text(encoding="utf-8")
    return "".join(sorted({c for c in text + EXTRA if ord(c) >= 32}))


def build(src: Path, dest: Path, family: str, limits: dict | None, text: str | None = None) -> None:
    font = TTFont(src, recalcTimestamp=False)
    if limits:
        font = instancer.instantiateVariableFont(font, limits)
    opts = subset.Options()
    opts.flavor = "woff2"
    opts.layout_features = ["*"]
    opts.name_IDs = ["*"]
    opts.notdef_outline = True
    opts.recalc_timestamp = False  # same input, same bytes: no churn in git
    sub = subset.Subsetter(opts)
    sub.populate(text=text or charset())
    sub.subset(font)
    # A modified font gets its own family name (OFL condition 3 in spirit).
    for rec in font["name"].names:
        if rec.nameID in (1, 4, 16):
            rec.string = family
        elif rec.nameID == 6:
            rec.string = family.replace(" ", "")
    font.flavor = "woff2"
    font.save(dest)
    print(f"{dest.name}: {dest.stat().st_size / 1024:.1f} KB")


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    build(NM / "fraunces/files/fraunces-latin-full-normal.woff2",
          OUT / "fraunces-story.woff2", "Fraunces Story", {"opsz": 72})
    build(NM / "source-serif-4/files/source-serif-4-latin-wght-normal.woff2",
          OUT / "source-serif-story.woff2", "Source Serif Story", None)
    # The tests check every character the story uses against this list.
    (OUT / "charset.txt").write_text(charset(), encoding="utf-8")
    # The title's "bussin'": Bricolage Grotesque, extra-bold and condensed,
    # pinned to that one instance and to the letters it needs.
    build(NM / "bricolage-grotesque/files/bricolage-grotesque-latin-wdth-normal.woff2",
          OUT / "bricolage-story.woff2", "Bricolage Story", {"wght": 800, "wdth": 75},
          text="Bbusin'’")
    shutil.copy(NM / "bricolage-grotesque/LICENSE", OUT / "OFL-BricolageGrotesque.txt")
    shutil.copy(NM / "fraunces/LICENSE", OUT / "OFL-Fraunces.txt")
    shutil.copy(NM / "source-serif-4/LICENSE", OUT / "OFL-SourceSerif4.txt")
    # The licences ship with the site, beside the fonts they cover.
    shipped = ROOT / "static" / "fonts"
    shipped.mkdir(parents=True, exist_ok=True)
    for lic in OUT.glob("OFL-*.txt"):
        shutil.copy(lic, shipped / lic.name)


if __name__ == "__main__":
    main()
