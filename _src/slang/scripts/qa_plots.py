"""Render every term's curves as small multiples for visual QA (not part of the pipeline).

Writes data/qa/ngram_NN.png: per term, English Fiction (solid) and all-English
(dotted) per-million frequency, 5-year centred mean, 1850-2022, each scaled to
its own peak. A vertical line marks the first Green's citation of the chosen
sense once data/raw/sense_picks.csv exists.
"""

from __future__ import annotations

import math

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd

from common import RAW, ROOT, load_seed

QA = ROOT / "data" / "qa"
PER_PAGE = 30


def main() -> None:
    QA.mkdir(parents=True, exist_ok=True)
    seed = load_seed()
    ng = pd.read_csv(RAW / "ngram" / "ngram_long.csv")
    ng = ng[ng["year"] >= 1850]
    picks = {}
    pick_path = RAW / "sense_picks.csv"
    if pick_path.exists():
        p = pd.read_csv(pick_path, dtype=str, keep_default_na=False)
        senses = pd.read_csv(RAW / "gdos" / "senses.csv", dtype=str, keep_default_na=False)
        first = senses.set_index("key")["first_year"].to_dict()
        for _, r in p.iterrows():
            ys = [int(float(first[k])) for k in r["gdos_keys"].split("|") if first.get(k)]
            if ys:
                picks[r["term_id"]] = min(ys)
    terms = seed[seed["ngram_query"] != ""].reset_index(drop=True)
    pages = math.ceil(len(terms) / PER_PAGE)
    for page in range(pages):
        chunk = terms.iloc[page * PER_PAGE:(page + 1) * PER_PAGE]
        fig, axes = plt.subplots(6, 5, figsize=(20, 15), sharex=True)
        for ax, (_, t) in zip(axes.flat, chunk.iterrows()):
            for corpus, style in (("en-fiction", "-"), ("en", ":")):
                s = ng[(ng["query"] == t["ngram_query"]) & (ng["corpus"] == corpus)].set_index("year")["freq"]
                if s.empty:
                    continue
                sm = s.rolling(5, center=True, min_periods=3).mean()
                ax.plot(sm.index, sm / sm.max(), style, lw=1.4 if corpus == "en-fiction" else 1)
                if corpus == "en-fiction":
                    ax.text(0.02, 0.9, f"pk {int(sm.idxmax())}  {sm.max() * 1e6:.2g}/M",
                            transform=ax.transAxes, fontsize=7)
            if t["id"] in picks:
                ax.axvline(picks[t["id"]], color="red", lw=0.8)
            ax.set_title(f"{t['id']}  [{t['ngram_query']}]", fontsize=8)
            ax.set_ylim(0, 1.05)
            ax.tick_params(labelsize=7)
        for ax in list(axes.flat)[len(chunk):]:
            ax.axis("off")
        fig.tight_layout()
        fig.savefig(QA / f"ngram_{page:02d}.png", dpi=70)
        plt.close(fig)
        print(f"wrote ngram_{page:02d}.png ({len(chunk)} terms)")


if __name__ == "__main__":
    main()
