"""Reading EEBO-TCP P4 XML and normalising Early Modern spelling.

Flattening a text (see `flatten`)
  - Only the transcription is read (<EEBO> minus the <IDG> catalogue block).
  - Elements whose LANG attribute doesn't include "eng" (Latin, French,
    Greek...) are dropped with their contents.
  - <GAP> (illegible or missing letters) becomes "•", so a word with a gap stays
    one token and can be counted as a possible miss.
  - TCP marks words broken across a line with ¦ or ∣ ("mu∣ste"); these are
    removed so the word is rejoined.
  - Block-level tags become spaces; inline tags (HI, SUP, ABBR, PB...) don't, so
    "y<SUP>e</SUP>" reads "ye" and a page break can't split a word.

Two spelling keys (see `loose` and `strict`), applied to whole strings so the
token count never changes:
  strict   lower case; long s -> s; vv -> w; v -> u; j -> i; hyphens and
           apostrophes inside a word removed. Counts as a match.
  loose    strict, plus y -> i, macron vowels expanded (ō -> on), -ck at word
           end -> -c, z -> s, doubled letters collapsed (not ii), and a final -e dropped
           (words of 3+ letters). Finds candidates only; a person reviews them.
"""

from __future__ import annotations

import re

from lxml import etree

INLINE = r"(?:HI|SUP|SUB|ABBR|EXPAN|SEG|C|G|PB|REF|ORIG|REG|SIC|CORR|Q|NAME|DATE|TERM|EMPH|UNCLEAR|ADD|DEL)"
_BLOCK_TAG = re.compile(rf"<(?!/?{INLINE}\b)")
_GAP = re.compile(r"<GAP\b[^>]*/>")
_PARSER = etree.XMLParser(recover=True, huge_tree=True, resolve_entities=False,
                          no_network=True, load_dtd=False)

_STRICT_TRANS = str.maketrans({"ſ": "s", "v": "u", "j": "i"})
_LOOSE_TRANS = str.maketrans({
    "ſ": "s", "v": "u", "j": "i", "y": "i", "z": "s",
    "ā": "an", "ē": "en", "ī": "in", "ō": "on", "ū": "un", "ñ": "nn", "ẽ": "en", "õ": "on",
    "æ": "ae", "œ": "oe", "à": "a", "á": "a", "â": "a", "è": "e", "é": "e", "ê": "e",
    "ì": "i", "í": "i", "î": "i", "ò": "o", "ó": "o", "ô": "o", "ù": "u", "ú": "u", "û": "u",
})
_INNER_MARK = re.compile(r"(?<=[\w•])['’\-]+(?=[\w•])")
_EDGE_MARK = re.compile(r"(?<!\S)['’\-]+|['’\-]+(?!\S)")
_NON_TOKEN = re.compile(r"[^\w•'’\-]")


def header(raw: str) -> dict:
    """Author, title, imprint date and STC/ESTC numbers from the TCP header."""
    head = raw[: raw.find("<EEBO>")]
    src = head[head.find("<SOURCEDESC>"):] or head
    def first(pat: str, text: str = src) -> str:
        m = re.search(pat, text, re.S)
        return re.sub(r"\s+", " ", m.group(1)).strip() if m else ""
    authors = [re.sub(r"\s+", " ", a).strip() for a in re.findall(r"<AUTHOR>(.*?)</AUTHOR>", src, re.S)]
    return {
        "author": "; ".join(dict.fromkeys(authors)),
        "title": first(r"<TITLE\b[^>]*>(.*?)</TITLE>")[:300],
        "imprint_date": first(r"<PUBLICATIONSTMT>.*?<DATE>(.*?)</DATE>"),
        "stc": "; ".join(re.findall(r'<IDNO TYPE="stc">(.*?)</IDNO>', head)),
    }


def flatten(raw: str) -> str:
    start, end = raw.find("<EEBO>"), raw.rfind("</EEBO>")
    if start < 0:
        return ""
    body = raw[start: end + 7 if end > 0 else len(raw)]
    body = _GAP.sub("•", body)
    body = _BLOCK_TAG.sub(" <", body)
    root = etree.fromstring(body.encode("utf-8"), _PARSER)
    if root is None:
        return ""
    for el in root.xpath("//IDG | //FIGDESC | //*[@LANG and not(contains(translate(@LANG,'ENG','eng'),'eng'))]"):
        parent = el.getparent()
        if parent is None:
            continue
        tail = el.tail or ""
        prev = el.getprevious()
        if prev is not None:
            prev.tail = (prev.tail or "") + " " + tail
        else:
            parent.text = (parent.text or "") + " " + tail
        parent.remove(el)
    text = "".join(root.itertext())
    return text.replace("¦", "").replace("∣", "")


def tokenisable(text: str) -> str:
    """Punctuation to spaces, character for character, so offsets still line up with `text`."""
    t = _NON_TOKEN.sub(" ", text)
    return _EDGE_MARK.sub(lambda m: " " * len(m.group()), t)


def strict(s: str) -> str:
    s = s.lower().replace("vv", "w").translate(_STRICT_TRANS)
    return _INNER_MARK.sub("", s)


def loose(s: str) -> str:
    s = s.lower().replace("vv", "w").translate(_LOOSE_TRANS)
    s = _INNER_MARK.sub("", s)
    s = re.sub(r"ck(?![\w•])", "c", s)
    s = re.sub(r"([^\Wi])\1+", r"\1", s)  # not ii: y -> i would make "dying" look like "ding"
    s = re.sub(r"(?<=\w\w)e(?![\w•])", "", s)
    return s
