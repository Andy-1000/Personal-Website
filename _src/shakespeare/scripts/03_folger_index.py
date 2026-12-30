"""Index the Folger texts by line, measure each work, and locate every frame entry.

Reads the Folger Digital Texts XML zip (July 2016 release; CC BY-NC 3.0). Each
spoken word carries its reference in @n: act.scene.line in the plays,
sonnet.line in the Sonnets, line in the other poems. Stage directions ("SD")
and speaker names are left out, because they're the editors' words, not
Shakespeare's.

Outputs
  data/processed/folger_lines.csv.gz   one row per line: work, ref, text, form
                                       (form: prose or verse, from the line's
                                       milestone, so quotations can mark line
                                       breaks only in verse)
  data/processed/works.csv             adds words and lines per work
  data/processed/frame_locations.csv   for each frame entry, every line in its
                                       first-recorded-use work where the headword
                                       (or an inflection) occurs

Where a headword occurs more than once in its work, all lines are listed; a
person picks the right one for the core in the manual review. Entries Crystal
gives without a play are searched across all works and filled only when the
word occurs in exactly one.
"""

from __future__ import annotations

import io
import unicodedata
import zipfile
from collections import defaultdict

import pandas as pd
from lxml import etree

from common import PROCESSED, RAW
from textmatch import headword_regex

ZIP = RAW / "folger" / "FolgerDigitalTexts_XML_Complete.zip"
TEI = "{http://www.tei-c.org/ns/1.0}"


def read_work(xml: bytes) -> tuple[dict[str, str], int, dict[str, str]]:
    """Return {ref: line text} in document order, the number of spoken words, and
    {ref: "prose" | "verse"}."""
    root = etree.parse(io.BytesIO(xml)).getroot()
    lines: dict[str, list[str]] = defaultdict(list)
    forms = {m.get("n"): (m.get("ana") or "").lstrip("#")
             for m in root.iter(f"{TEI}milestone") if m.get("unit") == "ftln"}
    words = 0
    for el in root.iter(f"{TEI}w", f"{TEI}c", f"{TEI}pc"):
        n = el.get("n")
        if not n or n.startswith("SD"):
            continue
        lines[n].append(el.text or "")
        if el.tag == f"{TEI}w":
            words += 1
    return {ref: " ".join("".join(parts).split()) for ref, parts in lines.items()}, words, forms


def plain(text: str) -> str:
    """Folger marks a sounded -ed with a grave accent (armèd); match without it."""
    return "".join(ch for ch in unicodedata.normalize("NFKD", text)
                   if not unicodedata.combining(ch)).replace("’", "'")


def main() -> None:
    works = pd.read_csv(PROCESSED / "works.csv", dtype={"folger_code": str}, keep_default_na=False)
    rows, measures = [], {}
    with zipfile.ZipFile(ZIP) as z:
        for name in z.namelist():
            if not name.endswith(".xml") or "__MACOSX" in name:
                continue
            code = name.rsplit("/", 1)[-1][:-4]
            lines, words, forms = read_work(z.read(name))
            measures[code] = (words, len(lines))
            rows += [(code, ref, text, forms.get(ref, "")) for ref, text in lines.items()]
    lines_df = pd.DataFrame(rows, columns=["folger_code", "ref", "text", "form"])
    lines_df.to_csv(PROCESSED / "folger_lines.csv.gz", index=False, encoding="utf-8")

    works["words"] = works["folger_code"].map(lambda c: measures.get(c, (None, None))[0])
    works["lines"] = works["folger_code"].map(lambda c: measures.get(c, (None, None))[1])
    missing = works.loc[(works["folger_code"] != "") & works["words"].isna(), "folger_code"].tolist()
    if missing:
        raise SystemExit(f"works missing from the Folger zip: {missing}")
    works.to_csv(PROCESSED / "works.csv", index=False, encoding="utf-8")

    frame = pd.read_csv(PROCESSED / "frame.csv", dtype=str, keep_default_na=False)
    code_of = dict(zip(works["crystal_code"], works["folger_code"]))
    lines_df["plain"] = lines_df["text"].map(plain)
    by_work = {c: g for c, g in lines_df.groupby("folger_code")}
    out = []
    for _, r in frame.iterrows():
        rx = headword_regex(r["headword"], r["pos"])
        if r["fru_play"]:
            targets = [r["fru_play"]]
            searched = "fru_play"
        else:
            targets = [k for k, v in code_of.items() if v]
            searched = "all works"
        hits = []
        for crystal_code in targets:
            fc = code_of.get(crystal_code, "")
            if not fc:
                continue
            g = by_work[fc]
            for ref, text in zip(g["ref"], g["plain"]):
                m = rx.search(text)
                if m:
                    hits.append((crystal_code, ref, m.group(0)))
        works_hit = sorted({h[0] for h in hits})
        filled = ""
        if searched == "all works" and len(works_hit) == 1:
            filled = works_hit[0]
        out.append({
            "frame_id": r["frame_id"], "headword": r["headword"], "searched": searched,
            "folger_available": bool(code_of.get(r["fru_play"], "")) if r["fru_play"] else True,
            "n_hits": len(hits), "works_hit": " ".join(works_hit), "filled_fru_play": filled,
            "refs": "; ".join(f"{w} {ref}" for w, ref, _ in hits[:40]),
            "forms": "; ".join(sorted({f.lower() for _, _, f in hits})),
        })
    loc = pd.DataFrame(out)
    loc.to_csv(PROCESSED / "frame_locations.csv", index=False, encoding="utf-8")

    found = loc[loc["folger_available"]]
    print(f"works indexed: {len(measures)}; lines: {len(lines_df):,}; words: {sum(w for w, _ in measures.values()):,}")
    print(f"frame entries with a Folger text: {len(found)} of {len(loc)}")
    print(f"  located once:      {(found['n_hits'] == 1).sum()}")
    print(f"  located 2+ times:  {(found['n_hits'] > 1).sum()}")
    print(f"  not located:       {(found['n_hits'] == 0).sum()}")
    print(f"  play filled from text (Crystal gave none): {(loc['filled_fru_play'] != '').sum()}")


if __name__ == "__main__":
    main()
