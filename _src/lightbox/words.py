"""Builds lightbox/words.js: every word the board accepts, and the everyday ones it uses for hints.

Spellings come from the US and Australian Hunspell dictionaries that ship with RStudio.
How common a word is comes from wordfreq (installed in shakespeare-story/.venv), so run it with:

    C:/Users/andys/Downloads/Personal/Projects/shakespeare-story/.venv/Scripts/python.exe _src/lightbox/words.py

Add --show to print the short words instead of writing the file.
"""
import re, sys
from pathlib import Path
from wordfreq import zipf_frequency

DIC = Path(r"C:/Program Files/RStudio/resources/app/resources/dictionaries")
HERE = Path(__file__).resolve().parent
OUT = HERE.parent.parent / "lightbox" / "words.js"
LONGEST = 7
ROMAN = re.compile("m{0,3}(cm|cd|d?c{0,3})(xc|xl|l?x{0,3})(ix|iv|v?i{0,3})")
RUDE = re.compile("fuck|shit|cunt|nigg|fag[gs]|fagot|whor[ei]|slut|wank|piss|porn|bitch|retard|vagin|penis|orgas|erotic|sexe|sexi|sexy|sexu|sexp|sexl|lynch|incest|molest|tranny|motherf|goddam")


def rules(aff):
    out = {}
    for line in aff.read_text("latin-1").splitlines():
        p = line.split()
        if len(p) >= 5 and p[0] in ("PFX", "SFX") and not (p[2] in "YN" and p[3].isdigit() and len(p) == 4):
            kind, flag, strip, add, cond = p[:5]
            add = add.split("/")[0]
            out.setdefault(flag, []).append((kind, "" if strip == "0" else strip, "" if add == "0" else add, cond))
    return out


def spell(name):
    """Every form of every lower-case word in one dictionary, and the ones it marks as offensive."""
    aff, good, rude = rules(DIC / f"{name}.aff"), set(), set()
    for line in (DIC / f"{name}.dic").read_text("latin-1").splitlines()[1:]:
        word, _, flags = line.split("\t")[0].strip().partition("/")
        if not re.fullmatch("[a-z]+", word):
            continue
        forms = {word}
        stems = {word}
        for f in flags:
            for kind, strip, add, cond in aff.get(f, []):
                if kind == "PFX" and word.startswith(strip) and re.match(cond, word):
                    stems.add(add + word[len(strip):])
        for f in flags:
            for kind, strip, add, cond in aff.get(f, []):
                if kind == "SFX" and word.endswith(strip) and re.search(f"(?:{cond})$", word):
                    for s in stems:
                        forms.add(s[: len(s) - len(strip)] + add)
        forms |= stems
        (rude if "!" in flags and name == "en_US" else good).update(forms)
    return good, rude


good, rude = set(), set()
for d in ("en_US", "en_AU"):
    g, r = spell(d)
    good |= g
    rude |= r

listed = lambda f: set(re.sub(r"#.*", "", (HERE / f).read_text("utf-8")).split()) if (HERE / f).exists() else set()
add, drop = listed("add.txt"), listed("drop.txt")
words = {w for w in good | add if re.fullmatch("[a-z]{3,%d}" % LONGEST, w)}
words -= rude | drop
words = {w for w in words if not RUDE.match(w) and (w == "mix" or not ROMAN.fullmatch(w))}
z = {w: zipf_frequency(w, "en") for w in words}
words = {w for w in words if w in add or z[w] >= (2.0 if len(w) == 3 else 1.3)}

if __name__ == "__main__":
    for n in range(3, LONGEST + 1):
        print(n, sum(len(w) == n for w in words), "everyday", sum(len(w) == n and z[w] >= 3.5 for w in words))
    if "--show" in sys.argv:
        for n in (3, 4):
            print(n, " ".join(sorted((w for w in words if len(w) == n), key=lambda w: (-z[w]))))
    else:
        rows = []
        for n in range(3, LONGEST + 1):
            a = "".join(sorted(w for w in words if len(w) == n and z[w] >= 3.5))
            b = "".join(sorted(w for w in words if len(w) == n and z[w] < 3.5))
            rows.append(f"  [{n}, '{a}', '{b}'],")
        OUT.write_text("// Made by _src/lightbox/words.py. Each row: word length, everyday words, the rest.\nexport default [\n" + "\n".join(rows) + "\n];\n", "utf-8", newline="\n")
        print(OUT, OUT.stat().st_size // 1024, "KB")
