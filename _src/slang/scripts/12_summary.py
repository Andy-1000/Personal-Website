"""Write a plain-language summary of the dataset to data/processed/summary.md:
term counts per generation, source coverage, curve quality, origins and gaps.
"""

from __future__ import annotations

import json

import pandas as pd

from common import PROCESSED, RAW, load_seed

GEN_ORDER = ["older", "lost", "greatest", "silent", "boomers", "genx", "millennials", "genz", "genalpha"]
GEN_NAME = {"older": "Born before 1883", "lost": "Lost Generation", "greatest": "Greatest Generation",
            "silent": "Silent Generation", "boomers": "Baby Boomers", "genx": "Gen X",
            "millennials": "Millennials", "genz": "Gen Z", "genalpha": "Gen Alpha"}


def table(df: pd.DataFrame) -> str:
    cols = list(df.columns)
    out = ["| " + " | ".join(cols) + " |", "|" + "|".join("---" for _ in cols) + "|"]
    for _, r in df.iterrows():
        out.append("| " + " | ".join(str(r[c]) for c in cols) + " |")
    return "\n".join(out)


def main() -> None:
    seed = load_seed()
    t = pd.read_csv(PROCESSED / "terms.csv", keep_default_na=False)
    surv = json.loads((PROCESSED / "survival.json").read_text(encoding="utf-8"))
    lines = ["# Dataset summary", "",
             f"{len(t)} terms with a sourced first attestation, out of {len(seed)} candidates.", ""]

    g = t.groupby("associated_generation").agg(
        terms=("id", "size"),
        curve_from_data=("popularised_basis", lambda s: int((s == "curve").sum())),
        estimated=("popularised_basis", lambda s: int(s.isin(["citations", "lag"]).sum())),
        examples=("term", lambda s: ", ".join(list(s)[:4])))
    g = g.reindex([x for x in GEN_ORDER if x in g.index]).reset_index()
    g["associated_generation"] = g["associated_generation"].map(GEN_NAME)
    g.columns = ["Generation", "Terms", "Mainstream year from a curve", "Estimated", "Examples"]
    lines += ["## Terms per generation", "", table(g), "",
              "Generation = the cohort aged about 15-24 in the year a word went mainstream. "
              "'Estimated' years are a best guess for words with no usable curve: the 20th percentile of Green's citation years, else first attestation plus the median lag.", ""]

    a = t["attestation_basis"].value_counts().rename_axis("First attestation from").reset_index(name="Terms")
    lines += ["## Source coverage", "", table(a), ""]
    c = (t.assign(curve=t["curve_source"].replace("", "none") + " / " + t["curve_quality"])
         ["curve"].value_counts().rename_axis("Primary curve / quality").reset_index(name="Terms"))
    lines += [table(c), ""]
    o = (t.assign(o=t["origin_community"].replace("", "not assigned").str.split("|").str[0])
         .groupby("o").agg(Terms=("id", "size"),
                           documented=("origin_confidence", lambda s: int((s == "documented").sum())),
                           likely=("origin_confidence", lambda s: int((s == "likely").sum())))
         .sort_values("Terms", ascending=False).reset_index().rename(columns={"o": "Origin community"}))
    lines += ["## Origins", "", table(o), ""]
    s = t["status"].value_counts().rename_axis("Status").reset_index(name="Terms")
    lines += ["## Status", "", table(s), ""]

    rows = []
    for k, label in (("books", "raw"), ("books_adj", "informality-adjusted")):
        for cohort, v in surv[k].items():
            rows.append({"Curves": label, "Popularised": cohort, "Words": v["n"], "Fell below 25%": v["fallen"],
                         "Median years above 25% of peak": v["median_years_above_quarter"] or "not reached",
                         "Median rise (years)": v["median_rise_years"]})
    lines += ["## Is slang dying faster? (books, English Fiction)", "", table(pd.DataFrame(rows)), ""]
    on = surv.get("online") or {}
    if on:
        lines += [f"Online (Trends/Wiktionary lookups): {on['n']} words, median "
                  f"{on['median_years_above_quarter']} years above a quarter of peak. Lookups measure "
                  "novelty, not use, so this is not comparable with the book figures.", ""]

    dropped = sorted(set(seed["id"]) - set(t["id"]))
    lines += ["## Gaps", "",
              f"- Dropped for lack of a dated, sourced first attestation ({len(dropped)}): {', '.join(dropped)}.",
              f"- No usable frequency curve: {int((t['curve_source'] == '').sum())} terms (polysemous or too rare).",
              f"- General slang (no single source community on record): {int(t['origin_community'].isin(['', 'general']).sum())} terms.",
              "- Recent slang (2020s) is thin in dictionaries, so the newest generation is under-represented.", ""]
    (PROCESSED / "summary.md").write_text("\n".join(lines), encoding="utf-8")
    print("\n".join(lines))


if __name__ == "__main__":
    main()
