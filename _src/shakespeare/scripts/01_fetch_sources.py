"""Download the three bulk sources the pipeline reads, and log each in data/raw/MANIFEST.csv.

  Folger Digital Texts XML (July 2016)   38 plays + Sonnets, Venus and Adonis,
                                         Lucrece, Phoenix and Turtle. CC BY-NC 3.0.
                                         (A Lover's Complaint and The Passionate
                                         Pilgrim are not in this release.)
  Crystal's first-recorded-use lists     CUP supplementary PDF, OED status July 2017.
                                         Copyright; kept out of git, re-fetched here.
  EEBO-TCP Phase I and II, P4 XML        ~3.1 GB of zips from the TCP's public
                                         Dropbox (linked from textpartnership.net/
                                         pages/faq.html). Public domain; the TCP
                                         "impose no restrictions whatever".

The EEBO zips are read in place by later scripts and never unpacked, to keep
disk use near 3 GB.
"""

from __future__ import annotations

import sys

from common import RAW, download

FOLGER = "https://www.folgerdigitaltexts.org/download/xml/FolgerDigitalTexts_XML_Complete.zip"
CRYSTAL = ("https://www.cambridge.org/core/services/aop-file-manager/file/"
           "5bd85f54a207ec54085fe864/65-Complete-FRU-lists.pdf")

DBX = "https://www.dropbox.com/scl/fo/81t1fgq4gfaggt9y4p67i/{key}/{path}?rlkey=2fqe4jvipmmu06vyzurx42guq&dl=1"
EEBO_FILES = {
    # TCP metadata: one line per text, ID and date
    "eebo_phase1/eebo_phase1_IDs_and_dates.txt": "AAvrVjbLJ23Kt9Pcs8d6RMU",
    "eebo_phase2/EEBO_Phase2_IDs_and_dates.txt": "AESsUIrjzrkRZImE3qv6wrA",
    "eebo_phase1/P4_XML_TCP/A0.zip": "ADewbwKGpMerymkeZMOwiVk",
    "eebo_phase1/P4_XML_TCP/A1.zip": "AOaV2Vx7cIQUKXzxQPs7Axc",
    "eebo_phase1/P4_XML_TCP/A2.zip": "ADLlojxdY56cWYg9hO10Ch4",
    "eebo_phase1/P4_XML_TCP/A3.zip": "AJzCiOjUt4jGI2Hr8gKs5WA",
    "eebo_phase1/P4_XML_TCP/A4.zip": "ABOEXOto7ybF-GlTQJ8k5MA",
    "eebo_phase1/P4_XML_TCP/A5.zip": "ADGi5oO3aALGPPSPbpPPj7A",
    "eebo_phase1/P4_XML_TCP/A6.zip": "AG2k-cQyFHQ26VoZMyfFY88",
    "eebo_phase1/P4_XML_TCP/A7.zip": "AHk9M9xP4Vo-Toapl6AmFic",
    "eebo_phase1/P4_XML_TCP/A8.zip": "ADh644ImdPRmmKVR_TligYQ",
    "eebo_phase1/P4_XML_TCP/A9.zip": "AKZwr9yZq4LLQev6LVM1nb0",
    "eebo_phase1/P4_XML_TCP/B0.zip": "AE5MTzyhBSAN4aUT7ZP9bCw",
    "eebo_phase1/P4_XML_TCP/B2.zip": "AC4rWlnePRKrjpCmb_dpivY",
    "eebo_phase1/P4_XML_TCP/B3.zip": "AKFi2hLVCRzxQKSpEBuz0JA",
    "eebo_phase2/P4_XML_TCP_Ph2/A0.zip": "AAw_swS8SgC7TI3KDz_YNlw",
    "eebo_phase2/P4_XML_TCP_Ph2/A1.zip": "AGrjJC7PDzHksirFiDkLtGY",
    "eebo_phase2/P4_XML_TCP_Ph2/A2.zip": "AHwb3QuospNQ5P8EQ9tdHHA",
    "eebo_phase2/P4_XML_TCP_Ph2/A3.zip": "AHH5aciIkK91pbPC5cYN9gA",
    "eebo_phase2/P4_XML_TCP_Ph2/A4.zip": "AO_s5qcgHtFsXmCYQZqpQBE",
    "eebo_phase2/P4_XML_TCP_Ph2/A5.zip": "AFESsoccxdf9IEbU_JbjfGk",
    "eebo_phase2/P4_XML_TCP_Ph2/A6.zip": "ACrnx0EAsGD4-BNxsXCcxnk",
    "eebo_phase2/P4_XML_TCP_Ph2/A7.zip": "AFcf8GVKJQ6IWykYUyY4luU",
    "eebo_phase2/P4_XML_TCP_Ph2/A8.zip": "AA4Gq03K6h05MjBlNaelpEU",
    "eebo_phase2/P4_XML_TCP_Ph2/A9.zip": "ADSH8uPsdbxGUVn628wIO4g",
    "eebo_phase2/P4_XML_TCP_Ph2/B0.zip": "AJ2bdkNR0YOQJICjofhWAo8",
    "eebo_phase2/P4_XML_TCP_Ph2/B1.zip": "AIiACCdB-kGipeCH7j8O7A4",
    "eebo_phase2/P4_XML_TCP_Ph2/B2.zip": "AIpytZs6ssfpLSvftlK_ywk",
    "eebo_phase2/P4_XML_TCP_Ph2/B3.zip": "AHwABMxYxq5s28iiJU7KaxY",
    "eebo_phase2/P4_XML_TCP_Ph2/B4.zip": "ALW99XOBRz9GlwMe72y0_ik",
}


def main(only: str | None = None) -> None:
    if only in (None, "folger"):
        download(FOLGER, RAW / "folger" / "FolgerDigitalTexts_XML_Complete.zip",
                 "Folger Digital Texts XML, July 2016 release")
        print("folger ok", flush=True)
    if only in (None, "crystal"):
        download(CRYSTAL, RAW / "crystal" / "crystal_fru_lists.pdf",
                 "Crystal, Entries in the OED where Shakespeare is the first recorded user")
        print("crystal ok", flush=True)
    if only in (None, "eebo"):
        for path, key in EEBO_FILES.items():
            dest = RAW / "eebo" / path
            download(DBX.format(key=key, path=path), dest, "EEBO-TCP P4 XML (public domain)")
            print(f"eebo {path} {dest.stat().st_size / 1e6:.0f} MB", flush=True)


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else None)
