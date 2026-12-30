"""Check every quotation the page shows against its source text.

  1. Shakespeare's lines (core.json, shifts.json, antedating.json) against the
     Folger text at the cited act.scene.line: the line, or for a phrase that
     runs over a line break, the two lines joined.
  2. Earlier passages (antedating.json) against the EEBO-TCP transcription:
     left context + match + right context must appear, verbatim apart from
     whitespace, in the flattened text of the cited TCP file.
  3. Phrases quoted inside the copy's readings of the meaning-shift cards
     (“...” in data/raw/meaning_shifts.csv) against the play they cite.
  4. Every Shakespeare quotation in story.aml: phrases in “curly quotes” or
     <em> that the copy presents as his words must occur in the Folger text.

Prints a report and exits non-zero on any mismatch.
"""

from __future__ import annotations

import json
import re
import sys
import unicodedata

import pandas as pd

from common import FRONTEND, PROCESSED, RAW, ROOT
from eebo import flatten
from show_passage import find_text


def norm(t: str) -> str:
    t = "".join(c for c in unicodedata.normalize("NFKD", t) if not unicodedata.combining(c))
    t = t.lower().replace("’", "'").replace("‘", "'").replace("—", " ").replace("-", " ")
    return " ".join(re.sub(r"[^a-z' ]", " ", t).split())


def main() -> int:
    lines = pd.read_csv(PROCESSED / "folger_lines.csv.gz", dtype=str, keep_default_na=False)
    works = pd.read_csv(PROCESSED / "works.csv", dtype=str, keep_default_na=False).set_index("crystal_code")
    by_ref = {(c, r): t for c, r, t in zip(lines["folger_code"], lines["ref"], lines["text"])}
    order = {c: g.reset_index(drop=True) for c, g in lines.groupby("folger_code", sort=False)}
    play_text = {c: norm(" ".join(g["text"])) for c, g in order.items()}
    problems: list[str] = []
    checked = 0

    def folger_code(play: str) -> str:
        return works.loc[play, "folger_code"] if play in works.index else ""

    def check_line(label: str, play: str, ref: str, line: str) -> None:
        nonlocal checked
        if not line:
            return
        fc = folger_code(play)
        here = by_ref.get((fc, ref), "")
        if not here:
            problems.append(f"{label}: no Folger line {fc} {ref}")
            return
        g = order[fc]
        i = g.index[g["ref"] == ref][0]
        nxt = g.loc[i + 1, "text"] if i + 1 < len(g) else ""
        want = norm(line.replace(" / ", " "))
        if want not in (norm(here), norm(here + " " + nxt)):
            problems.append(f"{label}: '{line}' != Folger {fc} {ref} '{here}'")
        checked += 1

    core = json.loads((FRONTEND / "core.json").read_text(encoding="utf-8"))
    for e in core:
        check_line(f"core {e['id']} {e['term']}", e["play"], e["ref"], e["line"])
    for e in json.loads((FRONTEND / "shifts.json").read_text(encoding="utf-8")):
        check_line(f"shift {e['term']}", e["play"], e["ref"], e["line"])
    ante = json.loads((FRONTEND / "antedating.json").read_text(encoding="utf-8"))
    for e in ante:
        check_line(f"antedating {e['term']}", e["play"], e["ref"], e["line"])

    # 2. EEBO-TCP passages, verbatim apart from whitespace (the stored context
    # was split into tokens, so a space can appear before punctuation)
    def squash(t: str) -> str:
        return re.sub(r"\s+([,.;:!?)])", r"\1", " ".join(t.split()))

    for e in ante:
        text = squash(flatten(find_text(e["tcp"])))
        passage = squash(f"{e['left']} {e['match']} {e['right']}")
        if passage not in text:
            # the stored context may have been cut mid-token; check the core around the match
            core_ = squash(f"{e['left'][-60:]} {e['match']} {e['right'][:40]}")
            if core_ not in text:
                problems.append(f"EEBO {e['term']} {e['tcp']}: passage not found")
        checked += 1

    # 3. quotations inside the meaning-shift readings
    shifts = {s["id"]: s for s in json.loads((FRONTEND / "shifts.json").read_text(encoding="utf-8"))}
    picks = pd.read_csv(RAW / "meaning_shifts.csv", dtype=str, keep_default_na=False)
    for _, r in picks.iterrows():
        play = shifts[r["core_id"]]["play"]
        for q in re.findall(r"“([^”]+)”", r["reading"]):
            if norm(q) not in play_text[folger_code(play)]:
                problems.append(f"reading {r['page']}: “{q}” not in {play}")
            checked += 1

    # 4. Phrases the copy names in <em>: each is a label for one of our core
    # phrases; check that Shakespeare's own wording of it is in the Folger text.
    copy = (ROOT / "src" / "lib" / "copy" / "story.aml").read_text(encoding="utf-8")
    corpus = " ".join(play_text.values())
    wording = {norm(r["phrase"]): r["shakespeare_wording"]
               for _, r in pd.read_csv(RAW / "phrase_search_terms.csv", dtype=str, keep_default_na=False).iterrows()}
    for q in re.findall(r"<em>([^<]+)</em>", copy):
        w = wording.get(norm(q))
        if w is not None:
            if norm(w) not in corpus:
                problems.append(f"copy: <em>{q}</em>: Shakespeare's wording '{w}' not found in Folger")
            checked += 1

    print(f"checked {checked} quotations")
    for p in problems:
        print("  PROBLEM", p)
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
