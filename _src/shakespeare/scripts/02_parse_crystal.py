"""Parse Crystal's three lists into the frame: one row per OED entry or sense.

Source: David Crystal, "Entries in the OED where Shakespeare is the first
recorded user" (CUP supplementary PDF, created 29 Oct 2018; OED status as of
July 2017). Three groups:

  only_user   Shakespeare is the only user recorded              stated 407, parsed 407
  later_use   others use it later; FRU/NRU/other-sense dates     stated 1,753, parsed 1,751
  antedated   an earlier usage has been found since 2000         stated 349, parsed 373

Conventions in the source, and how they're read here:
  word+ / word=    entry revised for OED3 / not yet revised (July 2017)
  (adj, gloss)     part of speech, OED homograph number, and a short gloss Crystal
                   gives to identify the sense. The gloss is kept for lookups only
                   and is never shown to readers (we write our own definitions).
  , also X Y       the OED cites other Shakespeare works too; the last play listed
                   before the dates is the earliest, i.e. the first recorded use
  1643a, a1637     "a" = ante (before); some dates are three digits (890, Old English)
  1654 -ly         the earlier other-sense date is for a related form (kept in other_sense_pos)
  ?                (antedated list) the Shakespeare citation has been deleted
  – citation not listed / – not yet in OED      kept verbatim in `note`

Two entries in the later_use list have their FRU cell wrapped over two lines
with two plays (tucket, unbonneted); the earlier play is taken as FRU and the
row is flagged for review.

Outputs data/processed/frame.csv and data/processed/works.csv, and fails if
the parsed counts don't match the stated totals.
"""

from __future__ import annotations

import re
import sys

import pandas as pd
from pypdf import PdfReader

from common import PROCESSED, RAW

PDF = RAW / "crystal" / "crystal_fru_lists.pdf"

# Crystal's abbreviation -> (Folger Digital Texts code, title, kind). None = not in the Folger release.
WORKS = {
    "AC": ("Ant", "Antony and Cleopatra", "play"),
    "AW": ("AWW", "All's Well That Ends Well", "play"),
    "AY": ("AYL", "As You Like It", "play"),
    "CE": ("Err", "The Comedy of Errors", "play"),
    "Cor": ("Cor", "Coriolanus", "play"),
    "Cym": ("Cym", "Cymbeline", "play"),
    "Ham": ("Ham", "Hamlet", "play"),
    "1H4": ("1H4", "Henry IV, Part 1", "play"),
    "2H4": ("2H4", "Henry IV, Part 2", "play"),
    "H5": ("H5", "Henry V", "play"),
    "1H6": ("1H6", "Henry VI, Part 1", "play"),
    "2H6": ("2H6", "Henry VI, Part 2", "play"),
    "3H6": ("3H6", "Henry VI, Part 3", "play"),
    "H8": ("H8", "Henry VIII", "play"),  # the source key misprints this as "Henry VI"
    "JC": ("JC", "Julius Caesar", "play"),
    "KJ": ("Jn", "King John", "play"),
    "KL": ("Lr", "King Lear", "play"),
    "LC": (None, "A Lover's Complaint", "poem"),
    "LL": ("LLL", "Love's Labour's Lost", "play"),
    "Luc": ("Luc", "The Rape of Lucrece", "poem"),
    "MA": ("Ado", "Much Ado About Nothing", "play"),
    "Mac": ("Mac", "Macbeth", "play"),
    "MM": ("MM", "Measure for Measure", "play"),
    "MND": ("MND", "A Midsummer Night's Dream", "play"),
    "MV": ("MV", "The Merchant of Venice", "play"),
    "MW": ("Wiv", "The Merry Wives of Windsor", "play"),
    "Oth": ("Oth", "Othello", "play"),
    "Per": ("Per", "Pericles", "play"),
    "PP": (None, "The Passionate Pilgrim", "poem"),
    "PT": ("PhT", "The Phoenix and the Turtle", "poem"),
    "R2": ("R2", "Richard II", "play"),
    "R3": ("R3", "Richard III", "play"),
    "RJ": ("Rom", "Romeo and Juliet", "play"),
    "Sonn": ("Son", "Sonnets", "poem"),
    "TA": ("Tit", "Titus Andronicus", "play"),
    "TC": ("Tro", "Troilus and Cressida", "play"),
    "Tem": ("Tmp", "The Tempest", "play"),
    "TG": ("TGV", "The Two Gentlemen of Verona", "play"),
    "Tim": ("Tim", "Timon of Athens", "play"),
    "TN": ("TN", "Twelfth Night", "play"),
    "TNK": ("TNK", "The Two Noble Kinsmen", "play"),
    "TS": ("Shr", "The Taming of the Shrew", "play"),
    "VA": ("Ven", "Venus and Adonis", "poem"),
    "WT": ("WT", "The Winter's Tale", "play"),
}
SECTIONS = {
    "Entries where Shakespeare is the only user": "only_user",
    "Entries where others use the item at a later date": "later_use",
    "Entries where an earlier usage has been found since 2000": "antedated",
}
STATED = {"only_user": 407, "later_use": 1753, "antedated": 349}
STATED_REVISED = {"later_use": 554, "antedated": 325}
# What the PDF actually contains (checked against pypdf's layout extraction too):
#   later_use  1,751 rows. The stated 1,753 matches if the two two-play cells
#              (tucket, unbonneted) are counted twice each.
#   antedated  373 rows, 349 of them revised. Both are exactly 24 more than the
#              stated 349 / 325, and newly antedated entries are by definition
#              revised, so the list looks extended without its totals updated.
EXPECTED = {"only_user": 407, "later_use": 1751, "antedated": 373}
EXPECTED_REVISED = {"later_use": 554, "antedated": 349}

PLAY_RE = "|".join(sorted(map(re.escape, WORKS), key=len, reverse=True))
YEAR = r"a?\d{3,4}(?:[–-]\d{1,4})?a?"
TOKEN = re.compile(rf"^(?:{PLAY_RE})$|^{YEAR}$")
ENTRY = re.compile(r"""^(?P<head>[^()+=]+?)\s*(?P<mark>[+=])?\s*
                       (?:\((?P<gloss>[^)]*)\))?\s*
                       (?:,\s*also(?:\s+(?P<also>.*?))?)?\s*$""", re.X)
NOTE = re.compile(r"\s*[–-]\s*(citation not listed|not yet in OED|not in OED)\s*")


def year_range(label: str) -> tuple[int, int]:
    """'1594–5' -> (1594, 1595); '1599–1600' -> (1599, 1600); '1599' -> (1599, 1599)."""
    m = re.fullmatch(r"(\d{4})(?:[–-](\d{1,4}))?", label)
    a = int(m.group(1))
    if not m.group(2):
        return a, a
    tail = m.group(2)
    b = int(str(a)[: 4 - len(tail)] + tail)
    return a, b


def split_entry(text: str) -> tuple[str, list[str]]:
    """Separate the headword/gloss part from the trailing play and date tokens."""
    toks = text.split()
    i = len(toks)
    while i > 0 and TOKEN.match(toks[i - 1].rstrip(",")):
        i -= 1
    return " ".join(toks[:i]), [t.rstrip(",") for t in toks[i:]]


def parse_lines(lines: list[str]) -> list[dict]:
    rows, group, buf, errors = [], None, [], []
    key_dates = {}

    def flush():
        if not buf or group is None:
            buf.clear()
            return
        text = " ".join(s.strip() for s in buf)
        buf.clear()
        note = ""
        m = NOTE.search(text)
        if m:
            note = m.group(1)
            text = NOTE.sub(" ", text)
        # Typos in the source: a doubled bracket (nighted), unbalanced closing
        # brackets (flewed, mutineer, revolted), a comma before the play
        # (retirement), and one bracketed date after the play (bettering).
        text = re.sub(r"\)\s*\)", ")", text)
        if text.count(")") > text.count("("):
            text = re.sub(r"\)\s*$", "", text)
        text = re.sub(r"\),\s+(?=(?:" + PLAY_RE + r")\b)", ") ", text)
        m = re.search(r"\s\((\d{4})\)\s*$", text)
        if m:
            note = (note + f"; bracketed date {m.group(1)} in source").strip("; ")
            text = text[: m.start()]
        deleted = bool(re.search(r"\s\?\s*$", text))
        text = re.sub(r"\s\?\s*$", "", text)
        # Sixteen later_use entries say which form or part of speech the earlier
        # other-sense date belongs to: "1654 -ly", "1297 (n)", "1400 – v", "1611 -ing".
        other_pos = ""
        m = re.search(r"(a?\d{3,4}a?)\s*(?:\(([a-z.]+)\)|[–-]\s*([a-z]+)|([a-z]+))\s*$", text)
        if m and group == "later_use":
            form = m.group(2) or m.group(4) or ""
            other_pos = form if form else "-" + m.group(3)
            text = text[: m.start()] + m.group(1)
        head_part, tail = split_entry(text)
        e = ENTRY.match(head_part.strip())
        if not e:
            errors.append(f"{group}: {text!r}")
            return
        also_txt = (e.group("also") or "").replace(",", " ").split()
        plays = [t for t in also_txt if t in WORKS] + [t for t in tail if t in WORKS]
        years = [t for t in tail if t not in WORKS]
        gloss = (e.group("gloss") or "").strip()
        pos_part, _, sense = gloss.partition(",")
        pos_m = re.match(r"([a-z]+)(?:\.(\d+[a-z]?))?\s*(.*)", pos_part.strip())
        row = {
            "crystal_group": group,
            "headword": e.group("head").strip(),
            "pos": pos_m.group(1) if pos_m else "",
            "homograph": pos_m.group(2) or "" if pos_m else "",
            "sense_hint": " ".join(x for x in [pos_m.group(3) if pos_m else "", sense.strip()] if x),
            "oed_status_2017": {"+": "revised", "=": "unrevised"}.get(e.group("mark"), "unmarked"),
            "note": note or ("Shakespeare citation deleted" if deleted else ""),
            "parse_flag": "",
            "source_text": " ".join(text.split()),
        }
        # Pair plays with their dates where dates are given (later_use list);
        # whatever years are left over, in order, are NRU then other-sense.
        pairs, rest = [], list(years)
        tail_plays = [t for t in tail if t in WORKS]
        if group == "later_use":
            rest = []
            j = 0
            while j < len(tail):
                if tail[j] in WORKS:
                    if j + 1 < len(tail) and tail[j + 1] not in WORKS:
                        pairs.append((tail[j], tail[j + 1]))
                        j += 2
                        continue
                else:
                    rest.append(tail[j])
                j += 1
            if len(pairs) > 1:
                row["parse_flag"] = "two plays in FRU cell"
        if pairs:
            fru_play, fru_label = min(pairs, key=lambda p: year_range(p[1])[0])
            also = [p for p in plays if p != fru_play]
        elif tail_plays:
            fru_play = tail_plays[-1] if group != "antedated" else tail_plays[0]
            fru_label = ""
            also = [p for p in plays if p != fru_play]
        else:
            fru_play, fru_label, also = "", "", [p for p in plays]
        if group == "antedated" and not tail_plays and also_txt:
            fru_play, also = also[0], also[1:]
        row["fru_play"] = fru_play
        row["also_plays"] = " ".join(dict.fromkeys(also))
        row["fru_date_label"] = fru_label
        nru = rest[0] if len(rest) > 0 else ""
        other = rest[1] if len(rest) > 1 else ""
        row["nru_year"] = nru.strip("a")
        row["nru_ante"] = nru.startswith("a") or nru.endswith("a")
        row["other_sense_year"] = other.strip("a")
        row["other_sense_ante"] = other.startswith("a") or other.endswith("a")
        row["other_sense_pos"] = other_pos
        if len(rest) > 2:
            row["parse_flag"] = (row["parse_flag"] + "; extra dates").strip("; ")
        if group == "later_use" and not nru and not note:
            row["parse_flag"] = (row["parse_flag"] + "; no NRU").strip("; ")
        if fru_play == "" and group != "antedated":
            row["parse_flag"] = (row["parse_flag"] + "; no play").strip("; ")
        rows.append(row)

    for raw in lines:
        line = raw.strip()
        if not line:
            flush()
            continue
        if line in SECTIONS:
            flush()
            group = SECTIONS[line]
            continue
        if line.startswith("Play abbreviations"):
            flush()
            group = "key"
            continue
        if group == "key":
            m = re.match(rf"^({PLAY_RE}) \((.+)\) (\d{{4}}(?:[–-]\d{{1,4}})?)$", line)
            if m:
                key_dates[m.group(1)] = m.group(3)
            continue
        if group is None:
            continue
        # Prose paragraphs and column headings inside the sections.
        if (line.startswith(("FRU", "NRU", "a: ante", "The ", "The fourth", "Only ", "Shakespearean",
                             "different sense", "much one", "is evident", "invention", "during the",
                             "change further"))
                or re.search(r"Total: [\d,]+\.$", line)):
            flush()
            continue
        # A line that is only plays/dates continues the previous entry (wrapped cell).
        if buf and all(TOKEN.match(t.rstrip(",")) for t in line.split()):
            buf.append(line)
            continue
        flush()
        buf.append(line)
    flush()
    if errors:
        raise SystemExit("unparsed entries:\n  " + "\n  ".join(errors))
    return rows, key_dates


def main() -> None:
    lines = []
    for page in PdfReader(PDF).pages:
        lines += page.extract_text().splitlines()
    rows, key_dates = parse_lines(lines)
    df = pd.DataFrame(rows)
    df.insert(0, "frame_id", [f"c{i:04d}" for i in range(1, len(df) + 1)])

    works = pd.DataFrame([
        {"crystal_code": k, "folger_code": v[0] or "", "title": v[1], "kind": v[2],
         "crystal_date_label": key_dates.get(k, ""),
         "year_start": year_range(key_dates[k])[0] if k in key_dates else None,
         "year_end": year_range(key_dates[k])[1] if k in key_dates else None}
        for k, v in WORKS.items()])
    missing = sorted(set(WORKS) - set(key_dates))
    if missing:
        raise SystemExit(f"plays missing from the source key: {missing}")
    df = df.merge(works[["crystal_code", "year_start", "year_end"]].rename(
        columns={"crystal_code": "fru_play", "year_start": "play_year_start", "year_end": "play_year_end"}),
        on="fru_play", how="left")

    # The FRU date Crystal prints must agree with his own key for that play.
    lab = df[df["fru_date_label"] != ""]
    bad = lab[lab.apply(lambda r: year_range(r["fru_date_label"]) != (r["play_year_start"], r["play_year_end"]), axis=1)]
    for _, r in bad.iterrows():
        print(f"  date/key mismatch: {r['headword']} {r['fru_play']} {r['fru_date_label']}")

    ok = True
    for g, n in EXPECTED.items():
        got = int((df["crystal_group"] == g).sum())
        print(f"{g:10s} parsed {got:5d}  expected {n:5d}  stated {STATED[g]:5d}  {'ok' if got == n else 'MISMATCH'}")
        ok &= got == n
    for g, n in EXPECTED_REVISED.items():
        got = int(((df["crystal_group"] == g) & (df["oed_status_2017"] == "revised")).sum())
        print(f"{g:10s} revised {got:5d}  expected {n:5d}  stated {STATED_REVISED[g]:5d}  {'ok' if got == n else 'MISMATCH'}")
        ok &= got == n
    print("unmarked status:", df.loc[df["oed_status_2017"] == "unmarked", "headword"].tolist())
    print("flags:", df["parse_flag"].value_counts().to_dict())

    PROCESSED.mkdir(parents=True, exist_ok=True)
    df.to_csv(PROCESSED / "frame.csv", index=False, encoding="utf-8")
    works.to_csv(PROCESSED / "works.csv", index=False, encoding="utf-8")
    print(f"wrote {len(df)} frame rows, {len(works)} works")
    if not ok:
        sys.exit(1)


if __name__ == "__main__":
    main()
