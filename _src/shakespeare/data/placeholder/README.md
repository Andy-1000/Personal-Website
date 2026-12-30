# Placeholder data

Development-only data lives here while a chart waits for real data. Nothing in
this folder may ship: `scripts/18_validate_build.py` fails the build check if
any file under `src/` imports `$placeholder`, or if the built site contains the
words "PLACEHOLDER DATA".

Empty since step 6: the meaning-shift cards now quote Wiktionary senses
(`data/raw/meaning_shifts.csv`).
