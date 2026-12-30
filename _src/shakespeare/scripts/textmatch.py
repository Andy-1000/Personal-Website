"""Matching a dictionary headword against running text.

Shared by the Folger and EEBO scripts so both sides find the same forms.
"""

from __future__ import annotations

import re

# Inflectional endings tried after a headword, by OED part of speech. Early
# Modern verbs add -eth / -est, and past forms are often printed 'd.
SUFFIXES = {
    "v": ["", "s", "es", "d", "ed", "'d", "’d", "ing", "eth", "th", "est", "st"],
    "n": ["", "s", "es", "'s", "’s"],
}
DEFAULT_SUFFIXES = ["", "s"]


def headword_parts(headword: str) -> list[str]:
    """'eye-ball' -> ['eye', 'ball']; 'tu-whit, tu-whoo' -> ['tu', 'whit', 'tu', 'whoo']."""
    return [p for p in re.split(r"[-\s,]+", headword.lower()) if p]


def _spelling(part: str) -> str:
    """Regex for one part, tolerant of the Folger's American modern spelling.

    OED headwords are British (dishonoured, ravelled); the Folger prints
    dishonored, raveled. So -our- may lose its u, and doubled letters may be single.
    """
    out, i = [], 0
    if part.startswith("over") and len(part) > 5:
        out.append("(?:over|o['’]er)")  # Folger prints o'erpower, o'ergreen
        i = 4
    while i < len(part):
        ch = part[i]
        if part.startswith("ence", i):
            out.append("en[cs]e")  # offenceful / offenseful
            i += 4
            continue
        if part.startswith("gement", i):
            out.append("ge?ment")  # judgement / judgment
            i += 6
            continue
        if part.startswith("grey", i):
            out.append("gr[ae]y")
            i += 4
            continue
        if part.endswith("re", i) and i == len(part) - 2 and i > 2 and part[i - 1] not in "aeiou":
            out.append("(?:re|er)")  # lustre / luster, sepulchre / sepulcher
            i += 2
            continue
        if ch == "l" and (i + 1 >= len(part) or part[i + 1] != "l"):
            out.append("l{1,2}")  # instalment / installment
            i += 1
            continue
        if part.startswith("our", i):
            out.append("ou?r")
            i += 3
            continue
        if i + 1 < len(part) and part[i + 1] == ch and ch.isalpha():
            out.append(re.escape(ch) + "{1,2}")
            i += 2
            continue
        out.append(re.escape(ch))
        i += 1
    return "".join(out)


def headword_regex(headword: str, pos: str) -> re.Pattern:
    """A regex for the headword and its inflections in modern-spelling text.

    Compounds match spaced, hyphenated or joined. A final -e may drop before a
    suffix (caudle -> caudling), and a final consonant may double (bemad ->
    bemadding). A match may sit inside a hyphenated compound (full-acorned,
    bemocked-at) or follow an elision mark ('scrimers), but not inside a longer
    word.
    """
    parts = headword_parts(headword)
    *init, last = parts
    sufs = SUFFIXES.get(pos, DEFAULT_SUFFIXES)
    suf = "(?:" + "|".join(re.escape(s) for s in sorted(sufs, key=len, reverse=True)) + ")"
    if last.endswith("e") and len(last) > 2:
        tail = _spelling(last[:-1]) + "e?" + suf
    elif re.search(r"[^aeiou]y$", last):
        # tardy -> tardied, hurry -> hurries
        tail = _spelling(last[:-1]) + "(?:y" + suf + "|i(?:es|ed|eth|est))"
    elif re.search(r"[^aeiou](?:er|en|el)$", last):
        # an elided vowel before an ending: swagger -> swagg'ring
        tail = (_spelling(last) + re.escape(last[-1]) + "?" + suf + "|"
                + _spelling(last[:-2]) + "['’]" + re.escape(last[-1]) + "(?:ing|d|s)")
        tail = "(?:" + tail + ")"
    elif re.search(r"[bcdfgklmnprstvz]$", last):
        tail = _spelling(last) + re.escape(last[-1]) + "?" + suf
    else:
        tail = _spelling(last) + suf
    body = r"[-\s]?".join([_spelling(p) for p in init] + [tail])
    return re.compile(rf"(?<![\w]){body}(?![\w])", re.IGNORECASE)
