"""Run the whole pipeline in order. Network fetches hit the cache after the first run.

usage: python run_all.py            # everything
       python run_all.py --offline  # skip 01-04 (use committed raw data)
"""

from __future__ import annotations

import runpy
import sys
from pathlib import Path

HERE = Path(__file__).parent
FETCH = ["01_lookup_gdos.py", "01b_gdos_citations.py", "02_lookup_mw.py", "03_fetch_ngram.py", "04_fetch_wiktionary.py"]
PROCESS = ["05_import_trends.py", "06_normalise.py", "07_curve_metrics.py", "08_build_terms.py",
           "09_survival.py", "10_validate.py", "11_export.py", "12_summary.py"]

if __name__ == "__main__":
    steps = PROCESS if "--offline" in sys.argv else FETCH + PROCESS
    for name in steps:
        print(f"\n=== {name}")
        sys.argv = [name]
        runpy.run_path(str(HERE / name), run_name="__main__")
