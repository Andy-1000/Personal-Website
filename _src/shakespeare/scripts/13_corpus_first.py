"""Lens B: how many words does each writer print first, measured the same way for all?

The OED's counts reflect how closely its readers read each author. This is a
measure that doesn't: one rule, one corpus, five writers.

  Corpus   EEBO-TCP texts printed up to 1640, dated by the TCP's year, except
           where data/raw/writer_texts.csv gives the first printing of a work
           whose TCP copy is a later edition.
  Word     the loose spelling key (eebo.py) of an alphabetic token of 3+
           letters, with common inflections stripped (see `stem`), so
           "eie-ball" / "eyeball" and "ransomd" / "ransomed" count as one word.
  First    a word is first in writer A when the earliest year it occurs in the
           corpus is the year of one of A's texts *and* every text containing
           it in that year is one of A's curated texts. Ties with anyone else
           don't count, and a word first seen in an excluded text (apocrypha,
           collaborations, reprints) counts for nobody.
  Names    the word must appear at least once in lower case in A's text, which
           drops most proper nouns (and, as a side effect, a coinage only ever
           printed at the start of a verse line).
  Rate     distinct first words in 20,000 running words drawn from A's curated
           texts as 100 passages of 200 words, repeated 500 times; reported as
           the mean and the middle 95% of the draws.

The raw count is dominated by printing errors ("conguering"), run-together
words ("hisrapier"), untagged Latin and nonce forms, which say more about
printers and orthography than about coinage. So two filtered versions are
reported alongside it:
  still_english  the first word is still an English word today: its key
                 matches the key of a word in wordfreq's English list
                 (Zipf >= 1)
  taken_up       at least two texts to 1700 not credited to A by the
                 catalogue also contain it
A first word that is th' / t' / o' run onto an older word ("thimpartial") is
dropped. Even so, both filtered lists still hold Latin, names and spelling
oddities, so data/manual-review/corpus_first_precision.csv samples 40 words
per writer per measure for a person to classify; the story uses the rates
scaled by that precision.

Which texts count for whom is decided by hand in data/raw/writer_texts.csv,
with a reason for every exclusion (catalogue headers credit Shakespeare and
Marlowe with apocrypha such as The Troublesome Reign and Locrine).

    python scripts/13_corpus_first.py table   # stage 1: one pass, ~10 minutes
    python scripts/13_corpus_first.py rates   # stage 2: about a minute
    python scripts/13_corpus_first.py adjust  # stage 3: scale by reviewed precision

Outputs data/processed/corpus_first_words.csv and corpus_first_rates.csv; the
stage-1 table (data/processed/_corpus_first_table.parquet) is gitignored.
"""

from __future__ import annotations

import random
import re
import sys
import zipfile
from concurrent.futures import ProcessPoolExecutor, as_completed
from pathlib import Path

import pandas as pd

from common import PROCESSED, RAW, REVIEW
from eebo import flatten, loose, tokenisable

EEBO = RAW / "eebo"
TABLE = PROCESSED / "_corpus_first_table.parquet"
MAX_YEAR = 1640      # firsts are looked for in texts to here
UPTAKE_YEAR = 1700   # later use by others is counted to here (the end of EEBO)
WORD = re.compile(r"^[a-z]{3,}$")
SAMPLE_WORDS, PASSAGE, DRAWS = 20_000, 200, 500
WRITERS = {"Shakespeare": "Shakespeare, William", "Marlowe": "Marlowe, Christopher",
           "Jonson": "Jonson, Ben", "Nashe": "Nash, Thomas, 1567", "Spenser": "Spenser, Edmund"}
NAMES = list(WRITERS)
_SUFFIX = re.compile(r"(?:ings|ing|eth|edst|est|ed|es|st|d|s)$")


def stem(k: str) -> str:
    """Strip one inflectional ending from a loose key, keeping a stem of 4+ letters."""
    m = _SUFFIX.search(k)
    if m and m.start() >= 4:
        return k[: m.start()]
    return k


def curated() -> pd.DataFrame:
    w = pd.read_csv(RAW / "writer_texts.csv", dtype=str, keep_default_na=False)
    return w


def text_years() -> dict[str, int]:
    t = pd.read_csv(PROCESSED / "eebo_texts.csv.gz", usecols=["tcp_id", "year"], dtype={"tcp_id": str})
    t = t.dropna(subset=["year"])
    years = dict(zip(t["tcp_id"], t["year"].astype(int)))
    w = curated()
    for tcp, y in zip(w["tcp_id"], w["year_used"]):
        if y:
            years[tcp] = int(y)
    return years


def keys_of(raw: str) -> tuple[list[str], list[str]]:
    T1 = tokenisable(flatten(raw))
    return T1.split(), loose(T1).split()


def writer_flags(author: str) -> list[bool]:
    return [bool(re.search(pat, author)) for pat in WRITERS.values()]


def scan_zip(args) -> dict:
    """Per stem: [first year, first ids, texts to 1700, texts naming each writer]."""
    zpath, years, authors = args
    table: dict[str, list] = {}
    with zipfile.ZipFile(zpath) as z:
        for name in z.namelist():
            if not name.endswith(".xml"):
                continue
            tcp = Path(name).name.split(".")[0]
            year = years.get(tcp)
            if year is None or year > UPTAKE_YEAR:
                continue
            orig, keys = keys_of(z.read(name).decode("utf-8", errors="replace"))
            if len(orig) != len(keys):
                continue
            flags = writer_flags(authors.get(tcp, ""))
            for w in {stem(k) for k in keys if WORD.match(k)}:
                cur = table.get(w)
                if cur is None:
                    cur = table[w] = [9999, [], 0, 0, 0, 0, 0, 0]
                if year <= MAX_YEAR:
                    if year < cur[0]:
                        cur[0], cur[1] = year, [tcp]
                    elif year == cur[0] and len(cur[1]) < 6:
                        cur[1].append(tcp)
                cur[2] += 1
                for i, f in enumerate(flags):
                    if f:
                        cur[3 + i] += 1
    return table


def build_table(workers: int = 10) -> None:
    years = text_years()
    t = pd.read_csv(PROCESSED / "eebo_texts.csv.gz", usecols=["tcp_id", "author"], dtype={"tcp_id": str})
    authors = dict(zip(t["tcp_id"], t["author"].fillna("")))
    zips = sorted(EEBO.glob("eebo_phase*/P4_XML_TCP*/*.zip"), key=lambda p: -p.stat().st_size)
    table: dict[str, list] = {}
    with ProcessPoolExecutor(workers) as ex:
        for f in as_completed([ex.submit(scan_zip, (str(z), years, authors)) for z in zips]):
            for w, v in f.result().items():
                cur = table.get(w)
                if cur is None:
                    table[w] = v
                    continue
                if v[0] < cur[0]:
                    cur[0], cur[1] = v[0], v[1]
                elif v[0] == cur[0] and v[0] != 9999:
                    cur[1] = (cur[1] + v[1])[:6]
                for i in range(2, 8):
                    cur[i] += v[i]
            print(f"  zip done; {len(table):,} stems", flush=True)
    rows = [(w, v[0], " ".join(v[1]), *v[2:]) for w, v in table.items() if v[0] != 9999]
    cols = ["stem", "first_year", "first_ids", "n_texts"] + [f"n_{n}" for n in NAMES]
    pd.DataFrame(rows, columns=cols).to_parquet(TABLE)
    print(f"wrote {len(rows):,} stems first seen by {MAX_YEAR}")


def read_text(tcp: str) -> str:
    for z in EEBO.glob("eebo_phase*/P4_XML_TCP*/" + tcp[:2] + ".zip"):
        with zipfile.ZipFile(z) as zf:
            for n in zf.namelist():
                if n.endswith(f"/{tcp}.P4.xml"):
                    return zf.read(n).decode("utf-8", errors="replace")
    raise KeyError(tcp)


def elided(s: str, table: pd.DataFrame, year: int) -> bool:
    """th' / t' / o' run onto the next word (th'impartial -> "thimpartial")."""
    for pre in ("th", "t", "o"):
        rest = s[len(pre):]
        if s.startswith(pre) and len(rest) >= 4 and rest in table.index and table.at[rest, "first_year"] < year:
            return True
    return False


def modern_stems() -> set[str]:
    from wordfreq import iter_wordlist, zipf_frequency
    out = set()
    for w in iter_wordlist("en"):
        if not w.isalpha():
            continue
        if zipf_frequency(w, "en") < 1.0:
            break
        out.add(stem(loose(w)))
    return out


def bootstrap(flat: list[str], wanted: set[str]) -> tuple[float, int, int]:
    rng = random.Random(20261005)
    draws = []
    for _ in range(DRAWS):
        got = set()
        for _ in range(SAMPLE_WORDS // PASSAGE):
            s = rng.randrange(0, max(1, len(flat) - PASSAGE))
            got.update(k for k in flat[s:s + PASSAGE] if k in wanted)
        draws.append(len(got))
    draws.sort()
    return round(sum(draws) / len(draws), 1), draws[int(0.025 * DRAWS)], draws[int(0.975 * DRAWS)]


def rates() -> None:
    table = pd.read_parquet(TABLE).set_index("stem")
    modern = modern_stems()
    w = curated()
    inc = w[w["decision"] == "include"]
    owner = {}
    for writer, g in inc.groupby("writer"):
        for t in g["tcp_id"]:
            owner.setdefault(t, set()).add(writer)
    years = text_years()
    titles = pd.read_csv(PROCESSED / "eebo_texts.csv.gz", usecols=["tcp_id", "title"], dtype={"tcp_id": str})
    title = dict(zip(titles["tcp_id"], titles["title"].fillna("")))
    words, out = [], []
    for writer, g in inc.groupby("writer"):
        streams, firsts = [], {}
        for tcp in g["tcp_id"]:
            orig, keys = keys_of(read_text(tcp))
            stems = [stem(k) if WORD.match(k) else "" for k in keys]
            streams.append(stems)
            lower = {s for s, o in zip(stems, orig) if s and o[:1].islower()}
            for s in lower:
                if s in firsts or s not in table.index:
                    continue
                y, ids = table.at[s, "first_year"], table.at[s, "first_ids"].split()
                if y == years[tcp] and all(writer in owner.get(i, set()) for i in ids):
                    if elided(s, table, y):
                        continue
                    firsts[s] = tcp
        flat = [s for st in streams for s in st]
        others = {s: int(table.at[s, "n_texts"] - table.at[s, f"n_{writer}"]) for s in firsts}
        still = {s for s in firsts if s in modern}
        taken = {s for s in firsts if others[s] >= 2}
        for s, tcp in sorted(firsts.items()):
            words.append({"writer": writer, "word": s, "tcp_id": tcp, "year": years[tcp],
                          "still_english": s in still, "other_texts_to_1700": others[s],
                          "title": title.get(tcp, "")[:100]})
        row = {"writer": writer, "texts": len(g), "words_in_corpus": len(flat),
               "years": f"{min(years[t] for t in g['tcp_id'])}-{max(years[t] for t in g['tcp_id'])}"}
        for label, wanted in [("raw", set(firsts)), ("still_english", still), ("taken_up", taken)]:
            m, lo, hi = bootstrap(flat, wanted)
            row.update({f"{label}_total": len(wanted), f"{label}_per_20k": m,
                        f"{label}_lo": lo, f"{label}_hi": hi})
        out.append(row)
        print(f"  {writer}: raw {len(firsts):,}, still English {len(still):,}, taken up {len(taken):,}", flush=True)
    wdf = pd.DataFrame(words)
    wdf.to_csv(PROCESSED / "corpus_first_words.csv", index=False, encoding="utf-8")
    # Precision review: 40 random words per writer per filtered measure.
    sheet = []
    for (writer, g) in wdf.groupby("writer"):
        for label, sub in [("still_english", g[g["still_english"]]), ("taken_up", g[g["other_texts_to_1700"] >= 2])]:
            for _, r in sub.sample(min(40, len(sub)), random_state=20261005).iterrows():
                sheet.append({"writer": writer, "measure": label, "word": r["word"], "tcp_id": r["tcp_id"],
                              "year": r["year"], "other_texts_to_1700": r["other_texts_to_1700"],
                              "proposed": "", "verdict": "", "notes": ""})
    REVIEW.mkdir(parents=True, exist_ok=True)
    out_sheet = REVIEW / "corpus_first_precision.csv"
    if not out_sheet.exists():  # never overwrite a sheet a person may have filled in
        pd.DataFrame(sheet).to_csv(out_sheet, index=False, encoding="utf-8")
    out.append(composition_sensitivity())
    print(f"  Shakespeare (composition dates): raw {out[-1]['raw_total']:,}, "
          f"still English {out[-1]['still_english_total']:,}, taken up {out[-1]['taken_up_total']:,}", flush=True)
    r = pd.DataFrame(out).sort_values("still_english_per_20k", ascending=False)
    r.to_csv(PROCESSED / "corpus_first_rates.csv", index=False)
    print(r.to_string(index=False))


# Sensitivity: Shakespeare dated by composition (Crystal's chronology), not print.
FOLIO = "A11954"
FOLIO_ORDER = ["Tem", "TG", "MW", "MM", "CE", "MA", "LL", "MND", "MV", "AY", "TS", "AW", "TN", "WT", "KJ",
               "R2", "1H4", "2H4", "H5", "1H6", "2H6", "3H6", "R3", "H8", "TC", "Cor", "TA", "RJ", "Tim",
               "JC", "Mac", "Ham", "KL", "Oth", "AC", "Cym"]  # Troilus's DIV1 heading is "The Prologue."
QUARTO_PLAY = {"A12045": "VA", "A12035": "Luc", "A10726": "3H6", "A12001": "R3", "A12010": "RJ",
               "A11994": "R2", "A68726": "LL", "A11966": "1H4", "A11989": "MND", "A11991": "MA",
               "A11974": "2H4", "A11975": "H5", "A68931": "2H6", "A68727": "MV", "A11983": "MW",
               "A11959": "Ham", "A11978": "KL", "A12044": "Sonn", "A12021": "TC", "A11992": "Oth"}


def folio_plays(raw: str) -> list[str]:
    """Split the Folio transcription into its 36 plays (each wrapped to flatten like a text)."""
    starts = [m.start() for m in re.finditer(r'<DIV1 TYPE="play"', raw)]
    end = raw.rfind("</BODY>")
    out = []
    for i, a in enumerate(starts):
        b = starts[i + 1] if i + 1 < len(starts) else end
        nxt = raw.find("<DIV1", a + 5)
        if 0 < nxt < b:
            b = nxt
        out.append("<EEBO><TEXT>" + raw[a:b] + "</TEXT></EEBO>")
    if len(out) != len(FOLIO_ORDER):
        raise SystemExit(f"expected {len(FOLIO_ORDER)} Folio plays, found {len(out)}")
    return out


def composition_sensitivity() -> dict:
    """Shakespeare's first words if every play and poem is dated by composition.

    A word in a work composed in year y counts when no text printed before y
    contains it (ties in y with another writer's text don't count). Everyone
    else stays dated by print, so this is an upper bound for Shakespeare.
    """
    table = pd.read_parquet(TABLE).set_index("stem")
    works = pd.read_csv(PROCESSED / "works.csv", dtype=str, keep_default_na=False)
    comp = {k: int(float(v)) for k, v in zip(works["crystal_code"], works["year_start"]) if v}
    inc = curated()
    inc = inc[(inc["decision"] == "include") & (inc["writer"] == "Shakespeare")]
    owner_s = set(inc["tcp_id"])
    pieces = []  # (composition year, orig tokens, keys)
    for tcp in inc["tcp_id"]:
        raw = read_text(tcp)
        if tcp == FOLIO:
            for code, seg in zip(FOLIO_ORDER, folio_plays(raw)):
                pieces.append((comp[code], *keys_of(seg)))
        else:
            pieces.append((comp[QUARTO_PLAY[tcp]], *keys_of(raw)))
    firsts, streams = set(), []
    for year, orig, keys in pieces:
        stems = [stem(k) if WORD.match(k) else "" for k in keys]
        streams.append(stems)
        for st, o in zip(stems, orig):
            if not st or not o[:1].islower() or st in firsts or st not in table.index:
                continue
            f, ids = table.at[st, "first_year"], table.at[st, "first_ids"].split()
            if f > year or (f == year and all(i in owner_s for i in ids)):
                if not elided(st, table, f):
                    firsts.add(st)
    flat = [x for st in streams for x in st]
    modern = modern_stems()
    still = {x for x in firsts if x in modern}
    taken = {x for x in firsts if int(table.at[x, "n_texts"] - table.at[x, "n_Shakespeare"]) >= 2}
    row = {"writer": "Shakespeare (composition dates)", "texts": len(pieces), "words_in_corpus": len(flat)}
    for label, wanted in [("raw", firsts), ("still_english", still), ("taken_up", taken)]:
        m, lo, hi = bootstrap(flat, wanted)
        row.update({f"{label}_total": len(wanted), f"{label}_per_20k": m, f"{label}_lo": lo, f"{label}_hi": hi})
    return row


def wilson(k: int, n: int, z: float = 1.96) -> tuple[float, float, float]:
    if n == 0:
        return 0.0, 0.0, 0.0
    p = k / n
    d = 1 + z * z / n
    c = (p + z * z / (2 * n)) / d
    h = z * ((p * (1 - p) / n + z * z / (4 * n * n)) ** 0.5) / d
    return p, max(0.0, c - h), min(1.0, c + h)


def adjust() -> None:
    """Scale each rate by the share of sampled first words that are genuine.

    Uses `verdict` where a person has filled it and Claude's `proposed` label
    otherwise (the output says which). "unsure" counts as not genuine. The
    range multiplies the rate's 95% draw range by the precision's 95% Wilson
    interval, which is conservative.
    """
    rates_df = pd.read_csv(PROCESSED / "corpus_first_rates.csv")
    sheet = pd.read_csv(REVIEW / "corpus_first_precision.csv", dtype=str, keep_default_na=False)
    sheet["label"] = sheet["verdict"].where(sheet["verdict"] != "", sheet["proposed"])
    basis = "verdicts" if (sheet["verdict"] != "").all() else "Claude's proposed labels (unconfirmed)"
    rows = []
    for _, r in rates_df.iterrows():
        for m in ("still_english", "taken_up"):
            who = "Shakespeare" if r["writer"].startswith("Shakespeare") else r["writer"]
            g = sheet[(sheet["writer"] == who) & (sheet["measure"] == m)]
            p, plo, phi = wilson(int((g["label"] == "genuine").sum()), len(g))
            rows.append({"writer": r["writer"], "measure": m, "sampled": len(g), "precision": round(p, 2),
                         "precision_lo": round(plo, 2), "precision_hi": round(phi, 2),
                         "rate_per_20k": r[f"{m}_per_20k"],
                         "adjusted_per_20k": round(r[f"{m}_per_20k"] * p, 1),
                         "adjusted_lo": round(r[f"{m}_lo"] * plo, 1), "adjusted_hi": round(r[f"{m}_hi"] * phi, 1),
                         "basis": basis})
    out = pd.DataFrame(rows)
    out.to_csv(PROCESSED / "corpus_first_adjusted.csv", index=False)
    print(out.pivot(index="writer", columns="measure", values="adjusted_per_20k").sort_values("taken_up", ascending=False))
    print("basis:", basis)


if __name__ == "__main__":
    stage = sys.argv[1] if len(sys.argv) > 1 else "all"
    if stage in ("table", "all"):
        build_table()
    if stage in ("rates", "all"):
        rates()
    if stage in ("adjust", "all"):
        adjust()
