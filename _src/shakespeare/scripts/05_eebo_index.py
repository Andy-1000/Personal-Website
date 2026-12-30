"""One pass over EEBO-TCP: text metadata, match counts and keyword-in-context lines.

Targets are every frame headword (with its inflections) and every phrase in
data/raw/phrase_search_terms.csv. Matching uses the loose spelling key from
eebo.py; each hit is also tested against the strict key, so later steps can
report the two tiers separately. Nothing here is a verified antedating: these
are candidates for a person to read.

Outputs (data/processed/)
  eebo_texts.csv.gz     one row per TCP text: id, phase, year, author, title,
                        imprint, STC/ESTC, tokens, tokens with a gap, Shakespeare flag
  eebo_counts.parquet   (text, target) -> loose and strict match counts
  eebo_kwic.parquet     context lines for hits in texts dated up to 1640, at most
                        5 per target per text, then the earliest 400 per target
  eebo_decades.csv      target x decade: matches, decade tokens, per million

Run time is roughly 15-20 minutes on 10 processes; the zips are read in place.
"""

from __future__ import annotations

import re
import sys
import zipfile
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor, as_completed
from pathlib import Path

import pandas as pd

from common import PROCESSED, RAW
from eebo import flatten, header, loose, strict, tokenisable
from textmatch import headword_parts

EEBO = RAW / "eebo"
PARTS = PROCESSED / "_eebo_parts"  # gitignored, deleted after merging
KWIC_MAX_YEAR = 1640
KWIC_PER_TEXT = 5
KWIC_PER_TARGET = 400
CONTEXT_CHARS = 160

VERB_SUFFIXES = ["s", "es", "d", "ed", "ing", "eth", "est", "th", "st"]
NOUN_SUFFIXES = ["s", "es"]


def inflect(word: str, pos_set: set[str]) -> set[str]:
    """Modern-spelling surface forms of one word for the parts of speech given."""
    forms = {word}
    sufs = set()
    if "v" in pos_set:
        sufs |= set(VERB_SUFFIXES)
    if "n" in pos_set:
        sufs |= set(NOUN_SUFFIXES)
    for s in sufs:
        forms.add(word + s)
        if word.endswith("e"):
            forms.add(word[:-1] + s)
        if re.search(r"[^aeiou]y$", word) and s in ("es", "ed", "eth", "est"):
            forms.add(word[:-1] + "i" + s)
        if re.search(r"[^aeiou][aeiou][bdgklmnprt]$", word) and s[0] in "ei":
            forms.add(word + word[-1] + s)
    return forms


def build_targets() -> dict[str, list[list[str]]]:
    """target_id -> list of token sequences (modern spelling) to look for."""
    frame = pd.read_csv(PROCESSED / "frame.csv", dtype=str, keep_default_na=False)
    targets: dict[str, list[list[str]]] = {}
    for head, g in frame.groupby("headword"):
        if "[" in head:
            continue
        pos_set = set(g["pos"])
        parts = [p.replace("’", "'") for p in headword_parts(head)]
        seqs = [[f] for f in inflect("".join(parts), pos_set)]
        if len(parts) > 1:
            seqs += [parts[:-1] + [f] for f in inflect(parts[-1], pos_set)]
        targets[f"h:{head}"] = seqs
    phrases = pd.read_csv(RAW / "phrase_search_terms.csv", dtype=str, keep_default_na=False)
    for _, r in phrases.iterrows():
        targets[f"p:{r['phrase']}"] = [alt.split() for alt in r["search"].split("|")]
    return targets


def compile_targets(targets):
    single, multi, strict_forms = defaultdict(set), defaultdict(list), defaultdict(set)
    for tid, seqs in targets.items():
        for seq in seqs:
            lkeys = tuple(loose(t) for t in seq)
            if any(not k for k in lkeys):
                continue
            strict_forms[tid].add(" ".join(strict(t) for t in seq))
            if len(lkeys) == 1:
                single[lkeys[0]].add(tid)
            else:
                multi[lkeys[0]].append((lkeys, tid))
    for k in multi:
        multi[k] = list(dict.fromkeys(multi[k]))
    return dict(single), dict(multi), dict(strict_forms)


def load_dates() -> dict[str, int]:
    dates = {}
    for f in [EEBO / "eebo_phase1" / "eebo_phase1_IDs_and_dates.txt",
              EEBO / "eebo_phase2" / "EEBO_Phase2_IDs_and_dates.txt"]:
        for line in f.read_text(encoding="utf-8", errors="replace").splitlines():
            parts = line.split("\t")
            if len(parts) >= 2 and re.fullmatch(r"\d{4}", parts[1].strip()):
                dates[parts[0].strip()] = int(parts[1].strip())
    return dates


_G = {}


def _init(single, multi, strict_forms, dates):
    _G.update(single=single, multi=multi, strict_forms=strict_forms, dates=dates,
              trigger=set(single) | set(multi))


def process_zip(zpath: str) -> str:
    single, multi, sforms = _G["single"], _G["multi"], _G["strict_forms"]
    trigger, dates = _G["trigger"], _G["dates"]
    zp = Path(zpath)
    phase = "1" if "phase1" in zp.parts[-3] else "2"
    texts, counts, kwic = [], [], []
    with zipfile.ZipFile(zp) as z:
        for name in z.namelist():
            if not name.endswith(".xml"):
                continue
            tcp = Path(name).name.split(".")[0]
            raw = z.read(name).decode("utf-8", errors="replace")
            meta = header(raw)
            year = dates.get(tcp)
            T = flatten(raw)
            T1 = tokenisable(T)
            orig = T1.split()
            toks = loose(T1).split()
            if len(orig) != len(toks):
                print(f"  token mismatch in {tcp}; skipped", flush=True)
                continue
            texts.append({"tcp_id": tcp, "phase": phase, "year": year, **meta,
                          "tokens": len(toks), "gap_tokens": sum("•" in t for t in toks),
                          "is_shakespeare": "shakespeare" in meta["author"].lower()})
            hits = defaultdict(list)  # target -> [(start, length)]
            for i in (i for i, t in enumerate(toks) if t in trigger):
                t = toks[i]
                for tid in single.get(t, ()):
                    hits[tid].append((i, 1))
                for seq, tid in multi.get(t, ()):
                    n = len(seq)
                    if tuple(toks[i:i + n]) == seq:
                        hits[tid].append((i, n))
            if not hits:
                continue
            spans = None
            for tid, hs in hits.items():
                n_strict = 0
                ok_list = []
                for i, n in hs:
                    ok = " ".join(strict(x) for x in orig[i:i + n]) in sforms[tid]
                    n_strict += ok
                    ok_list.append(ok)
                counts.append((tcp, tid, len(hs), n_strict))
                if year is not None and year <= KWIC_MAX_YEAR:
                    if spans is None:
                        spans = [m.span() for m in re.finditer(r"\S+", T1)]
                    for (i, n), ok in list(zip(hs, ok_list))[:KWIC_PER_TEXT]:
                        a, b = spans[i][0], spans[i + n - 1][1]
                        left = " ".join(T[max(0, a - CONTEXT_CHARS):a].split())
                        right = " ".join(T[b:b + CONTEXT_CHARS].split())
                        kwic.append((tcp, year, tid, i, " ".join(T[a:b].split()), ok, left, right))
    PARTS.mkdir(parents=True, exist_ok=True)
    stem = f"p{phase}_{zp.stem}"
    pd.DataFrame(texts).to_parquet(PARTS / f"{stem}_texts.parquet")
    pd.DataFrame(counts, columns=["tcp_id", "target", "n_loose", "n_strict"]).to_parquet(PARTS / f"{stem}_counts.parquet")
    pd.DataFrame(kwic, columns=["tcp_id", "year", "target", "token_index", "form", "strict", "left", "right"]
                 ).to_parquet(PARTS / f"{stem}_kwic.parquet")
    return f"{stem}: {len(texts)} texts, {len(counts)} count rows, {len(kwic)} kwic rows"


def merge() -> None:
    texts = pd.concat([pd.read_parquet(p) for p in sorted(PARTS.glob("*_texts.parquet"))], ignore_index=True)
    counts = pd.concat([pd.read_parquet(p) for p in sorted(PARTS.glob("*_counts.parquet"))], ignore_index=True)
    kwic = pd.concat([pd.read_parquet(p) for p in sorted(PARTS.glob("*_kwic.parquet"))], ignore_index=True)
    texts = texts.drop_duplicates("tcp_id")
    texts.to_csv(PROCESSED / "eebo_texts.csv.gz", index=False, encoding="utf-8")
    counts.to_parquet(PROCESSED / "eebo_counts.parquet")
    kwic = kwic.sort_values(["target", "year", "tcp_id", "token_index"])
    kwic = kwic.groupby("target", group_keys=False).head(KWIC_PER_TARGET)
    kwic.to_parquet(PROCESSED / "eebo_kwic.parquet")

    t = texts.dropna(subset=["year"]).copy()
    t["decade"] = (t["year"] // 10 * 10).astype(int)
    dec_tokens = t.groupby("decade")["tokens"].sum()
    c = counts.merge(t[["tcp_id", "decade", "is_shakespeare"]], on="tcp_id")
    dec = c.groupby(["target", "decade"]).agg(n_loose=("n_loose", "sum"), n_strict=("n_strict", "sum"),
                                              n_texts=("tcp_id", "nunique")).reset_index()
    dec["decade_tokens"] = dec["decade"].map(dec_tokens)
    dec["loose_per_million"] = dec["n_loose"] / dec["decade_tokens"] * 1e6
    dec["strict_per_million"] = dec["n_strict"] / dec["decade_tokens"] * 1e6
    dec.to_csv(PROCESSED / "eebo_decades.csv", index=False, encoding="utf-8")
    pd.DataFrame({"decade": dec_tokens.index, "tokens": dec_tokens.values,
                  "texts": t.groupby("decade").size().reindex(dec_tokens.index).values}
                 ).to_csv(PROCESSED / "eebo_decade_tokens.csv", index=False)
    print(f"texts {len(texts):,}; tokens {texts['tokens'].sum():,}; count rows {len(counts):,}; kwic rows {len(kwic):,}")


def main(workers: int = 10) -> None:
    targets = build_targets()
    single, multi, sforms = compile_targets(targets)
    dates = load_dates()
    print(f"{len(targets)} targets; {len(single)} single keys; {len(multi)} multiword triggers; {len(dates):,} dated texts")
    zips = sorted(EEBO.glob("eebo_phase*/P4_XML_TCP*/*.zip"), key=lambda p: -p.stat().st_size)
    with ProcessPoolExecutor(workers, initializer=_init, initargs=(single, multi, sforms, dates)) as ex:
        futs = [ex.submit(process_zip, str(z)) for z in zips]
        for f in as_completed(futs):
            print(" ", f.result(), flush=True)
    merge()


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "merge":
        merge()
    else:
        main()
