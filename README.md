# Recorder Lab

Explore your spending from [Recorder](https://github.com/tyt-coder/recorder), the iPhone money manager,
in a web app that runs entirely in your browser. Recorder itself stays offline and simple; the lab is
where analysis and experiments live.

**Open it:** https://tyt-coder.github.io/recorder-lab/ — on iPhone, use Safari's Share › Add to Home Screen.
It works offline after the first visit.

## Your data stays on your device
- The app is static files on GitHub Pages. Your backup is read by the page in your browser and is never
  uploaded: not to GitHub, not to an AI, not anywhere. The page's Content Security Policy blocks any
  connection except loading the app's own files.
- So you don't have to open it each time, the backup is kept in this browser's storage on this device.
  **Your data › Forget my backup** removes it.
- `data/` and any `recorder-*.json` / `recorder-*.csv` file are git-ignored, so an export can't be committed
  by accident.

## What it does
In Recorder, go to **Settings › Backup & data › Export JSON backup** and open that file in the lab, or try
the made-up sample data first.

- **Overview**: spent this month, a projection for the month (spent so far plus what you usually spend in
  the rest of the month), your typical month (median of the previous 6), and spending by month.
- **Explore**: build your own view, like a pivot table. Pick the rows (category, payment type, account,
  name, year, month, week, day, weekday or hour), the measure (spent, count or average per expense) and
  the period, then switch between bars, columns, a line and a table. Tap any bar, point or row to keep
  only it or leave it out; filters show as chips you can tap to remove, and Undo steps back.
- **Insights**: categories well above their usual level (the same dates of the month, against the median
  of the previous 6 months), and expenses that look weekly, monthly or yearly but aren't set up as
  recurring in Recorder.
- **Ask**: questions in plain words, like "food this month vs last month" or "top 3 categories in March".
- **Add**: type expenses like "grab 12.50 yesterday e-wallet", check the draft, and export a CSV that
  Recorder imports (**Settings › Backup & data › Import CSV**).

One currency at a time: amounts in different currencies are never added together. Amounts are the cost
after any reimbursement received, as in Recorder's Analytics.

## Ask and Add: rules, not AI
Both use fixed rules, and an evaluation set measures them as you would measure an AI model.

**Ask** matches your words to your own category, payment type, account and expense names (a single word
is enough when it belongs to only one name: "food" for "Food & drink"), to time phrases, and to one of
these kinds of question:

| Kind | Example | Without a time phrase |
|---|---|---|
| Total | how much on food last month | this month |
| Compare | food this month vs last month · grab vs fuel this year | this month, and the period before |
| Top | top 5 categories in March · where did I spend the most | this month |
| Biggest | biggest expenses this week | this month |
| Average | average monthly transport · average daily spending this month | the last 6 whole months |
| Count | how many times Starbucks this year | all time |

Time phrases: today, yesterday, this/last week (weeks start on Monday), this/last month, this/last year,
month names ("in March", "Dec 2025"), years, "since June", "last 30 days", "last 3 months" (the 3 whole
months before this one), "all time". If a question names something that isn't in your backup, or asks
about money in, balances or savings, it says so instead of guessing. Every answer shows what it
understood.

**Add** reads, in any order: an amount (`12.50`, `12,50`, `1,200`, `1.2k`) with an optional currency
(`rm12`, `12 sgd`, `S$12`, `$5` for the currency whose symbol is $); a date (`yesterday`, `last friday`,
`3 dec`, `1/12` day first, `on the 3rd`, `2 days ago`); a time (`8pm`, `13:15`, `noon`); and your payment
type or account names. What's left is the name. The category is a category word you typed, or the one
you used before for the same name, or a common-word hint (lunch → a food category, taxi → transport).
A payment word that fits more than one ("card") is left for you to choose.

## Evaluation
```sh
node eval/run.js          # accuracy per field, cases fully right, and every miss
node eval/run.js --json
```
`eval/cases.js` holds labelled questions and entries, run against the sample data on a fixed date. Each
label is what a person would mean, not what the parser happens to do.

- **Dev cases** (62 questions, 50 entries) are the spec. `node --test` fails if any of them breaks.
- **Held-out cases** (29 questions, 26 entries) were written after tuning and scored once. On the first
  run, 27/29 questions and 24/26 entries were fully right. The misses are kept as they are, so the
  score keeps measuring how the rules cope with wording they weren't built for. If you fix one, move it
  to the dev cases and write new held-out ones.

The same harness could score an AI model on the same cases later, for a fair comparison of accuracy
against cost and privacy.

## Layout
- `index.html`, `style.css`, `app.js`: the page. `app.js` only draws and wires things up.
- `lib/`: pure logic with tests. `load.js` reads a backup (version 14); `analysis.js` holds the
  analysis; `ask.js`, `periods.js`, `match.js` hold the question rules; `entry.js` holds the entry
  rules; `csv.js` holds the Recorder CSV; `money.js` and `dates.js` hold the helpers; `sample.js`
  holds made-up data.
- `eval/`: labelled cases and the scorer.
- `tests/`: tests for `lib/` and the dev eval cases.
- `sw.js`, `manifest.webmanifest`, icons: offline use and Add to Home Screen.
- `python/`: the first version, a Streamlit dashboard for a laptop (see below).

## Run and test locally
```sh
python3 -m http.server 8000   # then open http://localhost:8000
node --test                   # Node 20 or later
```

The Python version (`python/`) still works on a computer:
```sh
cd python && python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/streamlit run app.py
```
