# Rules - what every change to Recorder Lab must keep true

Moved word for word from `AGENTS.md` (commit 377f2fa) when the repo got a system map; `AGENTS.md` now only routes.
One line is new since the move: the last working agreement, which keeps the map in step with the code.

## Project
A web app for exploring Recorder's JSON backup (see README), hosted as static files on GitHub Pages and
installable on iPhone. Single user. Everything runs in the user's browser. Companion to the Recorder app,
which stays offline and dependency-free. `python/` holds the first version (Streamlit, run locally);
keep it working, but new features go into the web app.

## Stack
- Plain HTML, CSS and JavaScript (ES modules). No framework, no bundler, no build step, no dependencies.
- Logic lives in `lib/` as pure functions with tests; `app.js` only draws and wires up the page.
- Service worker for offline use; on every release bump `VERSION` (with a `RELEASES` note) in `lib/version.js` and the same number in `cacheName` in `sw.js`, and list new files in `assets`.

## Data rules (most important)
- The user's data never leaves their device. The page makes no network request except loading its own
  files (the Content Security Policy in `index.html` enforces this). No telemetry, no cloud services, and
  no AI or API calls with their data, unless the user explicitly asks and agrees to what is sent.
- The backup is kept only in the browser's IndexedDB, and "Forget my backup" must remove it completely.
- Never commit real exports. `data/` and `recorder-*.json` / `recorder-*.csv` stay git-ignored. Tests,
  evals and demos use `lib/sample.js` or small hand-written records.
- Amounts are integer minor units; digits per currency come from `Intl` (`lib/money.js`), never 100.
- Never add amounts of different currencies together.
- Dates are the user's local calendar dates as ISO strings; never shift them through UTC.
- Spending means the amount after any reimbursement received, as in Recorder.
- Read only the backup version in `lib/load.js`; refuse a bad file whole with a clear message. When
  Recorder's backup or CSV format changes, update `load.js` / `csv.js` and their tests.

## Parsers and evaluation
- Ask and Add are rule-based. When a question or entry can't be placed, say so rather than guess.
- `eval/cases.js` labels say what a person would mean. Never change a label to match the parser.
- Dev cases must all pass (`node --test`). Don't tune on held-out cases: if a held-out miss gets
  fixed, move it to dev and write fresh held-out cases. Report dev and held-out scores after parser changes.

## Working agreements
- For anything larger than one module, propose a plan first and wait for approval.
- After changes, run the tests and report what you ran and the result.
- Scratch files and screenshots go outside the repository. Stage files by name, never `git add -A`.
- Do not add dependencies without asking.
- When code changes, update the map cards it cites (`map/`), or mark them `stale`.
