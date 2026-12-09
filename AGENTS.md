# AGENTS.md

## Project
A local data science dashboard over Recorder's JSON backup (see README). Single user, runs on the
user's own computer. Companion to the Recorder app, which stays offline and dependency-free.

## Stack
- Python 3.11+, pandas, Streamlit (Altair charts come with it), pytest.
- Logic lives in `recorder_lab/` as pure functions with tests; `app.py` only draws.

## Commands
- Install: `python3 -m venv .venv && .venv/bin/pip install -r requirements.txt`
- Run: `.venv/bin/streamlit run app.py`
- Test: `.venv/bin/python -m pytest`

## Data rules (most important)
- The user's data never leaves their computer. No network calls, telemetry or cloud services, and no
  AI or API calls with their data, unless the user explicitly asks and agrees to what is sent.
- Never commit real exports. `data/` and `recorder-*.json` / `recorder-*.csv` stay git-ignored. Tests
  and demos use `recorder_lab/sample.py` or small hand-written records.
- Amounts are integer minor units; sum integers and convert to decimals only for display and charts.
  Minor-unit digits come from `currencies.py`, never a hard-coded 100.
- Never add amounts of different currencies together.
- Dates are the user's local calendar dates as in the backup; never shift them through UTC.
- Spending means the amount after any reimbursement received, as in Recorder.
- Read only the backup version in `load.py`; when Recorder's schema changes, update the loader and
  its tests. Refuse a bad file whole with a clear message.

## Working agreements
- For anything larger than one module, propose a plan first and wait for approval.
- After changes, run the tests and report what you ran and the result.
- Scratch files and screenshots go outside the repository. Stage files by name, never `git add -A`.
- Do not add dependencies without asking.
