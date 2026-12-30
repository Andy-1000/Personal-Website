"""Step 2 summary: what the dataset holds, where it came from, and what's missing.

Writes docs/STEP2_SUMMARY.md and data/processed/entries_per_work.csv. Every
EEBO figure here is an unreviewed candidate count, not a finding.
"""

from __future__ import annotations

import pandas as pd

from common import PROCESSED, ROOT


def md(df: pd.DataFrame) -> str:
    cols = [str(c) for c in df.columns]
    lines = ["| " + " | ".join(cols) + " |", "|" + "|".join("---" for _ in cols) + "|"]
    for _, r in df.iterrows():
        lines.append("| " + " | ".join("" if pd.isna(v) else str(v) for v in r.values) + " |")
    return "\n".join(lines)


def main() -> None:
    frame = pd.read_csv(PROCESSED / "frame.csv", dtype=str, keep_default_na=False)
    works = pd.read_csv(PROCESSED / "works.csv", dtype=str, keep_default_na=False)
    loc = pd.read_csv(PROCESSED / "frame_locations.csv", dtype=str, keep_default_na=False)
    wf = pd.read_csv(PROCESSED / "wordfreq.csv", dtype=str, keep_default_na=False)
    wk = pd.read_csv(PROCESSED / "wiktionary.csv", dtype=str, keep_default_na=False)
    core = pd.read_csv(PROCESSED / "core_candidates.csv", dtype=str, keep_default_na=False)
    oed = pd.read_csv(PROCESSED / "oed_factsheets.csv", dtype=str, keep_default_na=False)
    met = pd.read_csv(PROCESSED / "curve_metrics.csv", dtype=str, keep_default_na=False)
    texts = pd.read_csv(PROCESSED / "eebo_texts.csv.gz", dtype={"tcp_id": str})
    counts = pd.read_parquet(PROCESSED / "eebo_counts.parquet")
    out = []

    # 1. The frame
    g = pd.crosstab(frame["crystal_group"], frame["oed_status_2017"], margins=True, margins_name="total")
    out += ["## 1. The frame (Crystal's lists, OED as of July 2017)", "",
            md(g.reset_index().rename(columns={"crystal_group": "group"})), ""]

    # 2. Entries per work
    f = frame.copy()
    fill = loc.set_index("frame_id")["filled_fru_play"]
    f["work"] = f["fru_play"].where(f["fru_play"] != "", f["frame_id"].map(fill))
    per = pd.crosstab(f["work"], f["crystal_group"])
    per["entries"] = per.sum(axis=1)
    w = works.set_index("crystal_code")
    per["title"] = w["title"]
    per["dates"] = w["crystal_date_label"]
    per["lines"] = pd.to_numeric(w["lines"], errors="coerce")
    per["per_1000_lines"] = (per["entries"] / per["lines"] * 1000).round(1)
    per["core"] = core[core["kind"] == "word"].groupby("fru_play").size()
    per = per.reset_index().rename(columns={"work": "code"})
    per["start"] = per["code"].map(pd.to_numeric(w["year_start"], errors="coerce"))
    per = per.sort_values(["start", "code"])
    per.to_csv(PROCESSED / "entries_per_work.csv", index=False)
    per.loc[per["code"].isna() | (per["code"] == ""), "title"] = "(no play given by Crystal)"
    show = per[["title", "dates", "entries", "only_user", "later_use", "antedated", "lines", "per_1000_lines", "core"]]
    out += ["## 2. Entries per work, in Crystal's date order", "",
            "`lines` counts spoken lines in the Folger text; *A Lover's Complaint* and "
            "*The Passionate Pilgrim* aren't in the Folger release, so they have no rate.", "",
            md(show.fillna("").astype({"entries": int})), ""]

    # 3. Status today
    hw = frame.drop_duplicates("headword").merge(wf, on="headword", how="left")
    st = pd.crosstab(hw["crystal_group"], hw["status_auto"], margins=True, margins_name="total")
    out += ["## 3. How common the words are today (headwords; wordfreq, data to 2021)", "",
            "Rates the *form*; for new senses of old words the manual review rates the sense.", "",
            md(st.reset_index().rename(columns={"crystal_group": "group"})), ""]

    # 4. Source coverage for the core
    words = core[core["kind"] == "word"]
    phr = core[core["kind"] == "phrase"]
    o = oed.set_index("core_id")
    ow = o.loc[o.index.isin(words["core_id"])]
    op = o.loc[o.index.isin(phr["core_id"])]
    wk_pages = set(wk.loc[wk["exists"] == "True", "title"])
    has_wk = words["headword"].str.replace("’", "'").isin(wk_pages)
    mets = met.set_index("core_id")
    yr = pd.to_numeric(texts.set_index("tcp_id")["year"], errors="coerce")
    shak = texts.set_index("tcp_id")["is_shakespeare"].astype(str) == "True"
    c = counts.assign(year=counts["tcp_id"].map(yr), shak=counts["tcp_id"].map(shak))
    c = c[~c["shak"].fillna(False)]
    tgt = core.assign(target=core.apply(lambda r: ("p:" if r["kind"] == "phrase" else "h:") + r["headword"], axis=1))
    # Several core rows share a headword (one per sense); phrases carry only a
    # play code. Take each target's earliest play date from the works table.
    work_start = pd.to_numeric(works.set_index("crystal_code")["year_start"], errors="coerce")
    tgt["start"] = tgt["fru_play"].map(work_start)
    start = tgt.groupby("target")["start"].min()
    c["play_start"] = c["target"].map(start)
    early = c[c["year"] < c["play_start"]]
    early_strict = early[early["n_strict"] > 0].groupby("target")["tcp_id"].nunique()
    early_loose = early.groupby("target")["tcp_id"].nunique()
    tw = tgt[tgt["kind"] == "word"]
    rows = [
        ("Core entries", len(words), len(phr)),
        ("Located in the Folger text", int((pd.to_numeric(words["n_hits"], errors="coerce") > 0).sum()), "84 (wording checked)"),
        ("Wiktionary page exists", int(has_wk.sum()), ""),
        ("OED entry matched (public factsheet)", int((ow["oed_slug"] != "").sum()), int((op["oed_slug"] != "").sum())),
        ("  OED earliest evidence is Shakespeare", int((ow["shakespeare_earliest"] == "True").sum()),
         int((op["shakespeare_earliest"] == "True").sum())),
        ("  OED earliest evidence is someone else", int(((ow["shakespeare_earliest"] == "False") & (ow["earliest_author"] != "")).sum()),
         int(((op["shakespeare_earliest"] == "False") & (op["earliest_author"] != "")).sum())),
        ("  entry revised for OED3", int((ow["revised_year"] != "").sum()), int((op["revised_year"] != "").sum())),
        ("Ngram curve 1800-2022", int(words["core_id"].isin(mets.index[mets["trajectory"] != "no curve"]).sum()),
         int(phr["core_id"].isin(mets.index[mets["trajectory"] != "no curve"]).sum())),
        ("EEBO candidate before the play's date: strict spelling (unreviewed)",
         int(tw["target"].isin(early_strict.index).sum()),
         int(tgt[tgt["kind"] == "phrase"]["target"].isin(early_strict.index).sum())),
        ("EEBO candidate before the play's date: loose spelling (unreviewed)",
         int(tw["target"].isin(early_loose.index).sum()), ""),
    ]
    out += ["## 4. Source coverage for the core (400 entries)", "",
            md(pd.DataFrame(rows, columns=["", "words", "phrases"])), ""]

    traj = met.groupby(["kind", "trajectory"]).size().unstack(fill_value=0)
    out += ["## 5. Trajectories from the Ngram curves (core)", "", md(traj.reset_index()), ""]

    tx = texts.dropna(subset=["year"])
    out += ["## 6. EEBO-TCP as indexed", "",
            f"{len(texts):,} texts, {int(texts['tokens'].sum()):,} words "
            f"({int(texts['gap_tokens'].sum()):,} with an illegible letter). "
            f"{int((tx['year'] < 1616).sum()):,} texts printed before 1616; "
            f"{int(texts['is_shakespeare'].astype(str).eq('True').sum())} credited to Shakespeare (excluded from antedating counts).", ""]

    lens = PROCESSED / "corpus_first_rates.csv"
    if lens.exists():
        r = pd.read_csv(lens)
        r["still English"] = r.apply(lambda x: f"{x['still_english_per_20k']} ({x['still_english_lo']}-{x['still_english_hi']})", axis=1)
        r["taken up"] = r.apply(lambda x: f"{x['taken_up_per_20k']} ({x['taken_up_lo']}-{x['taken_up_hi']})", axis=1)
        r["raw"] = r.apply(lambda x: f"{x['raw_per_20k']} ({x['raw_lo']}-{x['raw_hi']})", axis=1)
        out += ["## 7. Writers compared in EEBO-TCP (preliminary, not for publication)", "",
                "Distinct words each writer printed first, per 20,000 of their words (middle 95% of 500 draws). "
                "Raw counts are mostly printing errors, run-together words and Latin; the filtered "
                "counts still need the precision review in `data/manual-review/corpus_first_precision.csv`.", "",
                md(r[["writer", "texts", "words_in_corpus", "years", "raw", "still English", "taken up"]].fillna("")), ""]
    adj = PROCESSED / "corpus_first_adjusted.csv"
    if adj.exists():
        a = pd.read_csv(adj)
        a["cell"] = a.apply(lambda x: f"{x['adjusted_per_20k']} ({x['adjusted_lo']}-{x['adjusted_hi']}); precision {x['precision']}", axis=1)
        piv = a.pivot(index="writer", columns="measure", values="cell").reset_index()
        piv = piv.rename(columns={"still_english": "still English, adjusted", "taken_up": "taken up, adjusted"})
        order = a[a["measure"] == "taken_up"].sort_values("adjusted_per_20k", ascending=False)["writer"].tolist()
        piv = piv.set_index("writer").loc[order].reset_index()
        out += ["Scaled by the share of 40 sampled first words per writer and measure that are genuine "
                f"words (basis: {a['basis'].iloc[0]}). \"Shakespeare (composition dates)\" dates his plays "
                "by Crystal's chronology instead of printing, leaving everyone else dated by print: an upper "
                "bound for him.", "", md(piv), ""]

    (ROOT / "docs" / "STEP2_SUMMARY.md").write_text(
        "# Step 2: dataset summary\n\nGenerated by `scripts/11_summary.py`.\n\n" + "\n".join(out), encoding="utf-8")
    print("\n".join(out))


if __name__ == "__main__":
    main()
