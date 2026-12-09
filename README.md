# Recorder Lab

A local dashboard for exploring your spending, built on the JSON backup from
[Recorder](https://github.com/tyt-coder/recorder), the iPhone money manager.

Recorder itself stays offline and simple. This project is where data science experiments live.
Ideas that prove useful and simple enough can later be built into the app as small on-device features.

## Your data stays on your computer
- The backup you choose is read in memory and never written to disk or sent anywhere.
- Streamlit's usage statistics are turned off and the server only listens on this machine
  (`.streamlit/config.toml`).
- `data/` and any `recorder-*.json` / `recorder-*.csv` file are git-ignored, so an export can't be committed by accident.

## Run it
```sh
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/streamlit run app.py
```
Then open http://localhost:8501. In Recorder, go to **Settings › Backup & data › Export JSON backup**,
and choose that file in the sidebar. Without a file, it shows made-up sample data.

## What it shows
- **Overview**: spent this month, a projection for the month (spent so far plus what you usually spend
  in the rest of the month), your typical month (median of the previous 6), and spending by month.
- **Breakdown**: spending by category, payment type or account for any period, with shares.
- **Unusual**: categories well above their usual level, comparing the same days of the month with the
  previous 6 months, so a half-finished month is judged fairly.
- **Recurring**: expenses that repeat weekly, monthly or yearly at a steady amount but aren't set up as
  recurring in Recorder yet.
- **Data**: the expenses table for the chosen currency.

One currency at a time: amounts in different currencies are never added together. Amounts are the cost
after any reimbursement received, as in Recorder's Analytics.

## Layout
- `recorder_lab/load.py`: reads a backup (version 14) into pandas tables, amounts as integer minor units.
- `recorder_lab/currencies.py`: minor-unit digits per currency, matching Recorder.
- `recorder_lab/analysis.py`: the analysis, pure functions over the tables, no drawing.
- `recorder_lab/sample.py`: made-up data in the backup format (`python -m recorder_lab.sample > data/sample.json`).
- `app.py`: the Streamlit dashboard.
- `tests/`: tests for everything in `recorder_lab/`.

## Test
```sh
.venv/bin/python -m pytest
```
