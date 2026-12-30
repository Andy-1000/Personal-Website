"""Compact JSON for the front end, written to src/data/.

  works.json        plays and poems: dates, length, entries by Crystal group
  formation.json    section 4: entries per formation group, with examples (the
                    full columnar frame is data/processed/frame_export.json)
  core.json         the 400 core entries, only the fields the page uses (the full
                    records are data/processed/core_full.json)
  counts.json       published counts of Shakespeare's first citations, with sources
  comparison.json   OED counts by author (published) and the EEBO-TCP corpus measure
  antedating.json   the reviewed step-3 examples, with the earlier passage and a
                    hand-checked citation (data/raw/antedating_display.csv)
  shifts.json       meaning-shift cards: the line, and "then"/"now" senses from
                    Wiktionary by revision (data/raw/meaning_shifts.csv)
  curves.json       Ngram (1820-2022, every 2nd year) and EEBO (decades) per core entry
  lexicon.json      forms for the paste tool: only entries whose claim is safe to match

Attribution status for a core entry (PLAN.md section 4.3, using what we have
until the signed-in OED pass):
  antedated            a reviewed EEBO match in the same sense before the play,
                       or the OED's earliest evidence is another writer dated
                       before the play's start, for a claim a form can test
  first_in_shakespeare the OED's earliest evidence is Shakespeare and no
                       reviewed earlier use exists
  disputed_dating      the OED's earlier evidence falls inside or after the
                       play's composition range but no later than 1623, the
                       last date Shakespeare's text could have been printed
                       (OED dates by printing). Later than that, the OED entry
                       can't be about Shakespeare's use, so it's unresolved
  disputed_sense       the OED's earlier evidence is for the entry, but the
                       claim is a sense of an older word, so it may be another sense
  possible_antedating  a reviewed EEBO match earlier than the OED's own
                       Shakespeare citation: shown as unconfirmed until the
                       OED's quotations are checked
  unresolved           no OED entry matched and no reviewed EEBO evidence

The formation type (section 4 of the story) is assigned by rule from the
headword's shape and is labelled `formation_auto` everywhere.
"""

from __future__ import annotations

import json
import re
import unicodedata

import pandas as pd

from common import FRONTEND, PROCESSED, RAW, REVIEW

FOLIO = 1623  # the latest any of Shakespeare's text was first printed
GROUP_CODE = {"only_user": 0, "later_use": 1, "antedated": 2}
PREFIXES = ["counter", "under", "over", "fore", "out", "dis", "mis", "un", "be", "en", "em", "re", "up", "in", "im"]
SUFFIXES = ["less", "ness", "ment", "ful", "ship", "hood", "dom", "able", "ible", "ish", "ous", "ive", "ity",
            "ance", "ence", "ize", "ise", "ly", "er", "ed", "ing", "y"]


def formation(head: str, pos: str, other_sense: str) -> str:
    h = head.lower().replace("’", "'")
    if re.search(r"[-\s]", h):
        return "compound"
    pre = next((p for p in PREFIXES if h.startswith(p) and len(h) - len(p) >= 4), None)
    suf = next((s for s in SUFFIXES if h.endswith(s) and len(h) - len(s) >= 4), None)
    if pre and suf:
        return "prefix+suffix"
    if pre:
        return "prefix"
    if suf:
        return "suffix"
    if other_sense:
        return "conversion" if pos == "v" else "new sense"
    return "other"


def plain(t: str) -> str:
    t = "".join(c for c in unicodedata.normalize("NFKD", t) if not unicodedata.combining(c))
    return " ".join(re.sub(r"[^a-z' ]", " ", t.lower().replace("’", "'").replace("-", " ")).split())


def num(x) -> float | None:
    try:
        v = float(x)
        return None if v != v else v
    except (TypeError, ValueError):
        return None


def older_homograph(candidates: str, slug: str, start: int | None) -> bool:
    """Another OED entry with the same spelling dated before the play ("cow, n." for "cow, v.")."""
    try:
        items = json.loads(candidates) if candidates else []
    except ValueError:
        return False
    base = slug.rsplit("_", 1)[0] + "_" if slug else None
    for it in items:
        if not base or it["slug"] == slug or not it["slug"].startswith(base):
            continue
        d = it["dates"]
        year = 1000 if "Old English" in d else 1300 if "Middle English" in d else None
        m = re.search(r"(\d{3,4})", d)
        if m:
            year = int(m.group(1))
        if year is not None and year < (start or 9999):
            return True
    return False


def main() -> None:
    FRONTEND.mkdir(parents=True, exist_ok=True)
    frame = pd.read_csv(PROCESSED / "frame.csv", dtype=str, keep_default_na=False)
    works = pd.read_csv(PROCESSED / "works.csv", dtype=str, keep_default_na=False)
    loc = pd.read_csv(PROCESSED / "frame_locations.csv", dtype=str, keep_default_na=False)
    core = pd.read_csv(PROCESSED / "core_candidates.csv", dtype=str, keep_default_na=False)
    oed = pd.read_csv(PROCESSED / "oed_factsheets.csv", dtype=str, keep_default_na=False)
    wf = pd.read_csv(PROCESSED / "wordfreq.csv", dtype=str, keep_default_na=False)
    met = pd.read_csv(PROCESSED / "curve_metrics.csv", dtype=str, keep_default_na=False)
    lines = pd.read_csv(PROCESSED / "folger_lines.csv.gz", dtype=str, keep_default_na=False)
    phrases = pd.read_csv(RAW / "phrase_search_terms.csv", dtype=str, keep_default_na=False)
    # Both review sheets: step 3's 30 terms, and the scaled pass (16_scale_review.py)
    sample = pd.concat([pd.read_csv(REVIEW / f, dtype=str, keep_default_na=False)
                        for f in ("antedating_sample.csv", "antedating_scale.csv")], ignore_index=True)
    texts = pd.read_csv(PROCESSED / "eebo_texts.csv.gz", dtype={"tcp_id": str},
                        usecols=["tcp_id", "author", "title", "imprint_date"])

    w = works.set_index("crystal_code")
    w["title"] = w["title"].str.replace("'", "’", regex=False)  # typographic apostrophes in titles
    title = w["title"].to_dict()
    start = {k: int(float(v)) for k, v in w["year_start"].items() if v}
    end = {k: int(float(v)) for k, v in w["year_end"].items() if v}
    fill = loc.set_index("frame_id")["filled_fru_play"].to_dict()

    # works.json (first printings: data/raw/first_printings.csv, from the EEBO-TCP catalogue)
    fp = pd.read_csv(RAW / "first_printings.csv", dtype=str, keep_default_na=False).set_index("code")
    f = frame.assign(work=frame.apply(lambda r: r["fru_play"] or fill.get(r["frame_id"], ""), axis=1))
    by = f.groupby(["work", "crystal_group"]).size().unstack(fill_value=0)
    out_works = []
    for code, r in w.iterrows():
        c = by.loc[code] if code in by.index else {}
        out_works.append({"code": code, "title": r["title"], "kind": r["kind"], "dates": r["crystal_date_label"],
                          "start": start.get(code), "end": end.get(code), "lines": int(num(r["lines"]) or 0) or None,
                          "only": int(c.get("only_user", 0)), "later": int(c.get("later_use", 0)),
                          "antedated": int(c.get("antedated", 0)),
                          "printed": int(fp.loc[code, "printed"]) if code in fp.index else None})
    out_works.sort(key=lambda x: (x["start"] or 9999, x["code"]))
    dump("works.json", out_works)

    # the full frame, columnar, for reference (not shipped)
    f["formation"] = f.apply(lambda r: formation(r["headword"], r["pos"], r["other_sense_year"]), axis=1)
    (PROCESSED / "frame_export.json").write_text(json.dumps(
        {"headword": f["headword"].tolist(), "work": f["work"].tolist(),
         "group": [GROUP_CODE[g] for g in f["crystal_group"]], "formation_auto": f["formation"].tolist(),
         "pos": f["pos"].tolist()}, ensure_ascii=False), encoding="utf-8")

    # formation.json: section 4's groups, with five examples each that show the
    # pattern the copy names (-less, un-...), spread through the list. Not be-:
    # "beetle" is not be + etle.
    shows = {"suffix": r"(less|ful|ment|ness|able)$", "prefix": r"^(un|dis|out|over)", "compound": "-"}
    groups_out = []
    for k in ["suffix", "prefix", "prefix+suffix", "compound", "conversion", "new sense", "other"]:
        heads = f.loc[f["formation"] == k, "headword"].tolist()
        fit = [h for h in heads if re.search(shows[k], h)] if k in shows else heads
        every = max(1, len(fit) // 5)
        groups_out.append({"key": k, "n": len(heads), "examples": [h for j, h in enumerate(fit) if j % every == 0][:5]})
    dump("formation.json", {"total": len(f), "groups": groups_out})

    # Folger line for each core entry
    by_ref = {(a, b): t for a, b, t in zip(lines["folger_code"], lines["ref"], lines["text"])}
    full = {c: g for c, g in lines.groupby("folger_code")}

    def first_ref(refs: str) -> tuple[str, str, str]:
        if not refs:
            return "", "", ""
        code, ref = refs.split(";")[0].strip().split(" ", 1)
        fc = w.loc[code, "folger_code"] if code in w.index else ""
        return code, ref, by_ref.get((fc, ref), "")

    def phrase_ref(code: str, wording: str) -> tuple[str, str]:
        fc = w.loc[code, "folger_code"] if code in w.index else ""
        if fc not in full:
            return "", ""
        g = full[fc]
        want = plain(wording)
        texts_ = g["text"].tolist()
        refs = g["ref"].tolist()
        forms = g["form"].tolist()
        for i in range(len(texts_)):
            if want in plain(texts_[i]):
                return refs[i], texts_[i]
            if i + 1 < len(texts_) and want in plain(texts_[i] + " " + texts_[i + 1]) and want not in plain(texts_[i + 1]):
                # a slash marks a verse line break; prose runs on
                verse = forms[i] in ("verse", "short") and forms[i + 1] in ("verse", "short")
                return refs[i], texts_[i] + (" / " if verse else " ") + texts_[i + 1]
        return "", ""

    reviewed = sample[sample["verdict"] == "same"].merge(texts, on="tcp_id", how="left", suffixes=("", "_t"))
    reviewed["year"] = reviewed["year"].astype(int)
    earliest_same = reviewed.sort_values("year").groupby("core_id").head(1).set_index("core_id")
    reviewed_terms = set(sample["core_id"])

    # Who and what for each reviewed earlier use come from a hand-checked sheet: TCP
    # catalogue author fields list every name on a title page ("Cicero ... Tiptoft ... Scrope").
    disp = pd.read_csv(RAW / "antedating_display.csv", dtype=str, keep_default_na=False).set_index("tcp")
    o = oed.set_index("core_id")
    zipf = wf.set_index("headword")["zipf"].to_dict()
    m = met.set_index("core_id")
    out_core = []
    for _, r in core.iterrows():
        cid, kind = r["core_id"], r["kind"]
        # Popular-list words outside Crystal's list have no play of their own; take
        # it from the Folger reference ("H5 1.1.57").
        play = r["fru_play"] or (r["refs"].split(";")[0].strip().split(" ")[0] if r["refs"] else "")
        ps, pe = start.get(play), end.get(play)
        if kind == "phrase":
            ph = phrases[phrases["phrase"] == r["headword"]].iloc[0]
            ref, line = phrase_ref(play, ph["shakespeare_wording"])
        else:
            _, ref, line = first_ref(r["refs"])
        od = o.loc[cid] if cid in o.index else None
        oy = num(od["earliest_year"]) if od is not None else None
        o_author = od["earliest_author"] if od is not None else ""
        shak = bool(od is not None and od["shakespeare_earliest"] == "True")
        # A new sense of an older word: Crystal gives a sense gloss, or records a use
        # in another sense *before* the play (a later other-sense use doesn't count).
        other = num(r["other_sense_year"])
        sense_claim = bool(r["sense_hint"]) or (other is not None and ps is not None and other < ps)
        has_oed = od is not None and bool(od["oed_slug"]) and oy is not None
        e_year = int(earliest_same.loc[cid, "year"]) if cid in earliest_same.index else None
        if e_year is not None and has_oed and shak:
            # Our reviewed EEBO match beats the OED's own Shakespeare citation:
            # not claimed until checked against the OED's quotations (QUT sign-in).
            status = "possible_antedating"
        elif e_year is not None:
            status = "antedated"
        elif has_oed:
            if shak:
                status = "first_in_shakespeare"
            elif ps is not None and oy < ps:
                status = "disputed_sense" if sense_claim else "antedated"
            elif "(entry date range)" in od["earliest_when"]:
                status = "unresolved"  # a date with no author could be Shakespeare's own
            elif oy > FOLIO:
                status = "unresolved"  # "cold fish", 1941: the factsheet is for another sense
            else:
                status = "disputed_dating"
        elif cid in reviewed_terms:
            status = "first_in_shakespeare" if kind == "phrase" else "unresolved"
        else:
            status = "unresolved"
        e = earliest_same.loc[cid] if cid in earliest_same.index else None
        mm = m.loc[cid] if cid in m.index else None
        out_core.append({
            "id": cid, "term": r["headword"], "kind": kind, "pos": r["pos"], "stratum": r["stratum"],
            "play": play, "playTitle": title.get(play, ""), "playStart": ps, "playEnd": pe,
            "ref": ref, "line": line, "group": r["crystal_group"],
            "oed": None if od is None or not od["oed_slug"] else {
                "entry": od["oed_label"], "status": od["entry_status"], "earliest": od["earliest_when"],
                "author": o_author, "shakespeare": shak, "freqBand": num(od["freq_band"])},
            "eebo": None if e is None else {"year": int(disp.loc[e["tcp_id"], "year"]), "who": disp.loc[e["tcp_id"], "who"],
                                             "work": disp.loc[e["tcp_id"], "work"], "tcp": e["tcp_id"],
                                             "left": e["left"][-140:], "match": e["match"], "right": e["right"][:140]},
            "status": status,
            "statusToday": r["status_auto"] if kind == "word" else (mm["status_auto_phrase"] if mm is not None else ""),
            "zipf": num(zipf.get(r["headword"])),
            "trajectory": mm["trajectory"] if mm is not None else "no curve",
            "formation_auto": formation(r["headword"], r["pos"], r["other_sense_year"]) if kind == "word" else "phrase",
            "senseClaim": sense_claim,
            "formAmbiguous": bool(od is not None and older_homograph(od["candidates"], od["oed_slug"], ps)),
        })
    # formClaim: the claim is for the word itself, so its spelling can stand for it
    # (no new sense of an older word, no older homograph, no participle of an older
    # verb, not a name, not on the hand-kept exclusion list). Used by every view that
    # treats a form as Shakespeare's: survivors, what survives, the paste tool.
    excluded = set(pd.read_csv(RAW / "paste_tool_exclude.csv", dtype=str)["term"])
    for c in out_core:
        c["formClaim"] = bool(
            c["kind"] == "word" and not c["senseClaim"] and not c["formAmbiguous"]
            and not (re.search(r"(?:ed|ing)$", c["term"]) and c["pos"] in ("adj", "n"))
            and c["term"] not in excluded and not c["term"][:1].isupper())
    # The page gets only the fields it uses; the full records stay in data/processed.
    (PROCESSED / "core_full.json").write_text(json.dumps(out_core, ensure_ascii=False, indent=1), encoding="utf-8")
    keep = ["id", "term", "kind", "play", "playTitle", "playStart", "ref", "line", "status", "statusToday",
            "zipf", "trajectory", "formClaim"]
    dump("core.json", [{**{k: c[k] for k in keep},
                        "oed": None if not c["oed"] else {k: c["oed"][k] for k in ("earliest", "author", "shakespeare")},
                        "eebo": None if not c["eebo"] else {k: c["eebo"][k] for k in ("year", "who")}}
                       for c in out_core])

    # counts.json and comparison.json
    pc = pd.read_csv(RAW / "published_counts.csv", dtype=str, keep_default_na=False)
    dump("counts.json", [{**r, "year": int(r["year"]), "value": int(r["value"])} for r in pc.to_dict("records")])
    ac = pd.read_csv(RAW / "oed_author_counts.csv", dtype=str, keep_default_na=False)
    adj = pd.read_csv(PROCESSED / "corpus_first_adjusted.csv")
    dump("comparison.json", {
        "oed": [{**r, "value": int(r["value"]), "approx": r["approx"] == "true"} for r in ac.to_dict("records")],
        "corpus": adj.to_dict("records")})

    # antedating.json: one example per reviewed term with a same-sense earlier use
    ex = []
    for cid, e in earliest_same.iterrows():
        c = next(x for x in out_core if x["id"] == cid)
        d = disp.loc[e["tcp_id"]]  # KeyError here means a new example needs a display row
        ex.append({"id": cid, "term": c["term"], "kind": c["kind"], "status": c["status"], "play": c["play"],
                   "playTitle": c["playTitle"], "playStart": c["playStart"], "ref": c["ref"], "line": c["line"],
                   "year": int(d["year"]), "who": d["who"], "work": d["work"], "imprint": d["imprint"],
                   "estc": d["estc"], "stc": d["stc"], "feature": d["feature"] == "yes", "note": d["note"],
                   "tcp": e["tcp_id"], "left": e["left"][-160:], "match": e["match"], "right": e["right"][:160],
                   "uses_before_play": int((sample[(sample["core_id"] == cid)]["verdict"] == "same").sum()),
                   "oedEarliest": (c["oed"] or {}).get("earliest", ""), "oedAuthor": (c["oed"] or {}).get("author", "")})
    ex.sort(key=lambda x: x["playStart"] - x["year"], reverse=True)
    for x in ex:
        if x["year"] >= x["playStart"]:
            raise SystemExit(f"{x['term']}: checked date {x['year']} is not before the play")
    dump("antedating.json", ex)

    # shifts.json: a gloss for the sense in Shakespeare's line and today's main
    # sense, both quoted from Wiktionary at a stored revision (CC BY-SA 4.0)
    senses = pd.read_csv(PROCESSED / "wiktionary_senses.csv", dtype=str, keep_default_na=False)
    senses = senses[senses["depth"] == "1"].set_index(["page", "pos", "n"])
    picks = pd.read_csv(RAW / "meaning_shifts.csv", dtype=str, keep_default_na=False)
    cards = []
    for _, r in picks.iterrows():
        c = next(x for x in out_core if x["id"] == r["core_id"])
        then = senses.loc[(r["page"], r["then_pos"], r["then_n"])]
        now = senses.loc[(r["page"], r["now_pos"], r["now_n"])]
        assert c["line"], f"{c['term']}: no Folger line"
        cards.append({"id": c["id"], "term": c["term"], "play": c["play"], "playTitle": c["playTitle"],
                      "ref": c["ref"], "line": c["line"], "status": c["status"],
                      "then": then["gloss"], "thenLabel": then["labels"], "now": now["gloss"],
                      "page": r["page"], "revid": int(then["revid"]), "reading": r["reading"]})
    dump("shifts.json", cards)

    # curves.json
    ng = pd.read_csv(PROCESSED / "curves_ngram.csv.gz")
    ng = ng[(ng["year"] >= 1820) & (ng["year"] % 2 == 0)]
    eb = pd.read_csv(PROCESSED / "curves_eebo.csv")
    eb = eb[eb["decade"].between(1550, 1700)]
    curves = {}
    for cid, g in ng.groupby("core_id"):
        curves[cid] = {"ngram": [round(v, 4) if v == v else None for v in g["smoothed"]]}
    for cid, g in eb.groupby("core_id"):
        curves.setdefault(cid, {})["eebo"] = {int(d): round(v, 3) for d, v in zip(g["decade"], g["strict_per_million"])}
    dump("curves.json", {"ngramYears": [1820, 2022, 2], "series": curves})

    # lexicon.json: paste tool, only claims that a form can safely stand for
    # The paste tool must never credit Shakespeare with an everyday old word
    # (end, film, cow) because the claim is about one of its senses, so a word
    # qualifies only if the OED still gives it to him or its earliest evidence is
    # from 1550 on (new around his time).
    def oed_year(c) -> int:
        m_ = re.search(r"\d{4}", (c["oed"] or {}).get("earliest", "") or "")
        return int(m_.group(0)) if m_ else 0

    lex = {}
    for c in out_core:
        if not c["formClaim"] or c["status"] not in ("first_in_shakespeare", "antedated", "possible_antedating"):
            continue
        if c["status"] == "antedated" and oed_year(c) < 1550:
            continue
        if c["statusToday"] not in ("common", "uncommon"):
            continue
        base = c["term"].lower().replace("-", "")
        forms = {base, base + "s"}
        if c["pos"] == "v":
            forms |= {base + "ed", base + "d", base + "ing", (base[:-1] + "ing") if base.endswith("e") else base + "ing"}
        if c["pos"] == "adj":
            forms |= {base + "ly"} if not base.endswith("ly") else set()
        for fm in forms:
            lex.setdefault(fm, c["id"])
    phrase_lex = {plain(c["term"]): c["id"] for c in out_core if c["kind"] == "phrase" and c["status"] != "unresolved"}
    dump("lexicon.json", {"words": lex, "phrases": phrase_lex})

    sizes = {p.name: p.stat().st_size for p in FRONTEND.glob("*.json")}
    print({k: f"{v / 1024:.0f} KB" for k, v in sizes.items()}, f"total {sum(sizes.values()) / 1024:.0f} KB")
    print(pd.Series([c["status"] for c in out_core]).value_counts().to_dict())


def dump(name: str, obj) -> None:
    (FRONTEND / name).write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


if __name__ == "__main__":
    main()
