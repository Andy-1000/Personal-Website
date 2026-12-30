"""Fourth origin pass: targeted searches for the words still without a source
community (QA helper, not part of the pipeline).

For each word, a few hand-written leads: Wikipedia full-text searches for the
community or medium it may have come from or spread through, Wikipedia
articles that may discuss it, and Know Your Meme entries. Prints only the
sentences that mention the word, for review; decisions are made by hand in
data/raw/origins.csv.

Output: data/raw/_cache/origin_research_deep.txt (not committed)
"""

from __future__ import annotations

import json
import re

from bs4 import BeautifulSoup

from common import CACHE, polite_get

ALT = CACHE / "alt"
WIKI = "https://en.wikipedia.org/w/api.php"

# term_id: (word as written in sources, [search queries], [article titles], [KYM slugs])
LEADS: dict[str, tuple[str, list[str], list[str], list[str]]] = {
    "bees-knees": ("bee's knees", ['"bee\'s knees" flapper slang'], ["Flapper"], []),
    "giggle-water": ("giggle water", ['"giggle water" Prohibition slang'], ["Flapper", "Speakeasy"], []),
    "baloney": ("baloney", ['"baloney" slang Al Smith', '"baloney" nonsense slang origin'], ["Al Smith"], []),
    "hooey": ("hooey", ['"hooey" slang nonsense 1920s'], [], []),
    "applesauce": ("applesauce", [], ["Tad Dorgan"], []),
    "jalopy": ("jalopy", ['"jalopy" slang origin'], ["Jalopy racing"], []),
    "big-cheese": ("big cheese", ['"big cheese" slang origin'], ["Big cheese"], []),
    "doozy": ("doozy", ['"doozy" Duesenberg'], ["Duesenberg"], []),
    "spiffy": ("spiffy", ['"spiffy" slang origin'], [], []),
    "nifty": ("nifty", ['"nifty" slang theatre', '"nifty" Bret Harte'], [], []),
    "scram": ("scram", ['"scram" slang 1920s gangster', '"scram" underworld slang'], [], []),
    "kiddo": ("kiddo", ['"kiddo" slang'], [], []),
    "attaboy": ("attaboy", ['"attaboy" baseball slang', '"atta boy" baseball'], [], []),
    "phony": ("phony", ['"fawney" swindle ring', '"phony" etymology fawney'], ["Fawney rig"], []),
    "bump-off": ("bump off", ['"bump off" gangster slang', '"bumped off" underworld slang'], [], []),
    "sugar-daddy": ("sugar daddy", ['"sugar daddy" Spreckels', '"sugar daddy" origin term 1920s'],
                    ["Adolph B. Spreckels", "Sugar dating"], []),
    "gold-digger": ("gold digger", ['"The Gold Diggers" Hopwood play slang'], ["The Gold Diggers (play)", "Gold digger"], []),
    "blind-date": ("blind date", ['"blind date" 1920s college slang'], ["Blind date"], []),
    "skidoo": ("skidoo", [], ["23 skidoo"], []),
    "killer-diller": ("killer-diller", ['"killer-diller" swing jazz', '"killer diller" slang'], [], []),
    "eager-beaver": ("eager beaver", ['"eager beaver" World War II slang', '"eager beaver" army slang'], [], []),
    "a-gas": ("a gas", ['"a gas" jazz slang', '"it\'s a gas" slang'], [], []),
    "chick": ("chick", ['"chick" slang woman jazz', '"chick" young woman slang origin'], [], []),
    "bread": ("bread", ['"bread" slang money jazz', '"bread" money beatnik slang'], [], []),
    "jeepers-creepers": ("jeepers creepers", ['"Jeepers Creepers" song 1938 phrase'], ["Jeepers Creepers (song)"], []),
    "flip-your-lid": ("flip your lid", ['"flip your lid" slang', '"flipped his lid"'], [], []),
    "go-ape": ("go ape", ['"go ape" slang', '"went ape" slang'], [], []),
    "living-end": ("living end", ['"the living end" slang jazz', '"living end" beat slang'], [], []),
    "rat-fink": ("rat fink", ['"rat fink" slang informer'], ["Rat Fink", "Ed Roth"], []),
    "for-kicks": ("for kicks", ['"for kicks" slang thrill', '"kicks" slang thrill jazz'], [], []),
    "right-on": ("right on", ['"right on" Black Power slang', '"right on" Black Panther slogan'], [], []),
    "uptight": ("uptight", ['"uptight" slang 1960s', '"Uptight (Everything\'s Alright)" slang'],
                ["Uptight (Everything's Alright)"], []),
    "fuzz": ("fuzz", ['"the fuzz" police slang origin'], ["List of police-related slang terms"], []),
    "boss": ("boss", ['"boss" slang excellent 1960s', '"boss" slang Black'], [], []),
    "mellow-out": ("mellow out", ['"mellow out" slang', '"mellow" slang 1970s California'], [], []),
    "foxy": ("foxy", ['"foxy" slang attractive Black'], [], []),
    "duh": ("duh", ['"duh" exclamation slang origin'], [], []),
    "veg-out": ("veg out", ['"veg out" slang', '"veg out" Valley'], ["Valley girl"], []),
    "to-the-max": ("to the max", [], ["Valley girl", "Valley Girl (song)"], []),
    "word": ("word", ['"Word up" slang hip hop', '"word" slang agreement hip hop'], ["Word Up! (song)"], ["word"]),
    "homie": ("homie", ['"homie" Chicano slang', '"homeboy" Chicano'], ["Chicano English", "Homies (toy)"], []),
    "off-the-chain": ("off the chain", ['"off the chain" slang'], [], ["off-the-chain"]),
    "benjamins": ("Benjamins", ['"Benjamins" slang hundred dollar'], ["It's All About the Benjamins"], []),
    "boo": ("boo", ['"boo" term of endearment slang', '"boo" boyfriend slang AAVE'], [], ["boo"]),
    "booyah": ("booyah", ['"boo-yah" Stuart Scott', '"booyah" exclamation'], ["Stuart Scott", "Hooah"], ["booyah"]),
    "epic-fail": ("fail", [], ["Fail (Internet slang)"], ["fail", "epic-fail"]),
    "frenemy": ("frenemy", ['"frenemy" Sex and the City', '"frenemies" popularized'], ["Frenemy"], []),
    "totes": ("totes", ['"totes" slang totally', '"totes" internet slang'], [], ["totes", "totes-mcgotes"]),
    "fierce": ("fierce", ['"fierce" slang ballroom'], [], []),
    "savage": ("savage", ['"savage" slang ruthless meme'], [], ["savage"]),
    "sus": ("sus", [], ["Among Us"], []),
    "situationship": ("situationship", [], ["Situationship (slang term)"], ["situationship"]),
    "goat": ("GOAT", [], ["GOAT (sports culture)"], []),
    "deadass": ("deadass", ['"deadass" New York slang'], [], ["deadass"]),
    "ghosting": ("ghosting", [], ["Ghosting (behavior)"], ["ghosting"]),
    "cooked": ("cooked", ['"cooked" slang doomed'], [], ["cooked", "were-cooked", "are-we-cooked"]),
    "slaps": ("slaps", ['"this slaps" slang', '"slaps" music slang Bay Area'], [], ["this-slaps", "slaps"]),
    "cringe": ("cringe", [], ["Cringe comedy", "Cringe culture"], ["cringe", "cringe-compilations"]),
    "cringey": ("cringey", ['"cringey" OR "cringy" slang'], [], ["cringe"]),
    "hangry": ("hangry", ['"hangry" word'], [], ["hangry"]),
    "photobomb": ("photobomb", [], ["Photobombing"], ["photobomb", "photobombing"]),
    "poser": ("poser", ['"poser" punk subculture', '"poseur" subculture'], ["Poseur"], []),
    "buddy": ("buddy", ['"buddy" World War I soldiers slang', '"buddy" doughboys'], [], []),
    "hang-out": ("hang out", ['"hang out" slang origin'], [], []),
    "lousy": ("lousy", ['"lousy" slang soldiers lice'], [], []),
}


def get(url: str, **kw) -> str:
    try:
        return polite_get(url, **kw)
    except Exception as e:  # noqa: BLE001 - a review aid; report and carry on
        print("  skipped", url, type(e).__name__, flush=True)
        return ""


def wiki_extract(title: str) -> str:
    body = get(WIKI, host_delay=1.0, cache_dir=ALT / "wiki",
               params={"action": "query", "prop": "extracts", "explaintext": 1,
                       "titles": title, "format": "json", "redirects": 1})
    try:
        page = next(iter(json.loads(body)["query"]["pages"].values()))
        return page.get("extract", "") or ""
    except (KeyError, ValueError, StopIteration):
        return ""


def wiki_search(q: str) -> list[str]:
    body = get(WIKI, host_delay=1.0, cache_dir=ALT / "wiki",
               params={"action": "query", "list": "search", "format": "json",
                       "srsearch": q, "srlimit": 5})
    try:
        return [h["title"] for h in json.loads(body)["query"]["search"]]
    except (KeyError, ValueError):
        return []


def kym(slug: str) -> str:
    html = get(f"https://knowyourmeme.com/memes/{slug}", host_delay=4.0, cache_dir=ALT / "kym")
    if not html:
        return ""
    soup = BeautifulSoup(html, "lxml")
    body = soup.select_one("section.bodycopy, #entry_body") or soup
    return " ".join(p.get_text(" ", strip=True) for p in body.select("p"))


def mentions(text: str, word: str, n: int = 4) -> list[str]:
    pat = re.compile(re.escape(word).replace(r"\ ", r"[\s-]"), re.I)
    out = []
    for s in re.split(r"(?<=[.!?])\s+", text):
        if pat.search(s):
            out.append(re.sub(r"\s+", " ", s).strip()[:420])
        if len(out) >= n:
            break
    return out


def main() -> None:
    out = []
    for tid, (word, queries, titles, slugs) in LEADS.items():
        block = [f"\n### {tid} «{word}»"]
        seen = set()
        for title in titles + [t for q in queries for t in wiki_search(q)[:4]]:
            if title in seen:
                continue
            seen.add(title)
            for s in mentions(wiki_extract(title), word, 3):
                block.append(f"WIKI {title}: {s}")
        for slug in slugs:
            for s in mentions(kym(slug), word, 4):
                block.append(f"KYM {slug}: {s}")
        out.append("\n".join(block))
        print(tid, len(block) - 1, flush=True)
    (CACHE / "origin_research_deep.txt").write_text("\n".join(out), encoding="utf-8")


if __name__ == "__main__":
    main()
