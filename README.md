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

- **Overview**: this month and why, and every number is a way in. Step back through months with ◀ ▶.
  Tap "Spent this month" or "Typical month" to open them in Explore; tap "Month end, likely" to see the
  month day by day against a typical month's pace, with the likely range shaded. What drove the month,
  the three insights most worth a look, and spending by month (6 months, 12 or all). Below that, **money
  in and out** (tap Kept, Money in or Spent to switch the chart) and **net worth** (tap Net worth, Cash or
  Investments), and every **account**: tap one for its balance month by month and every entry with the
  balance after it. Balances follow Recorder's own rules, so they match its Accounts tab.
- **Every chart** reads out a point as you touch or drag across it; tap the same point again, or the
  button in the readout, to open what is behind it. "Table" shows the numbers as rows. Charts move to
  their new shape when you change the range, the series or the month.
- **It moves like an iPhone app**: sheets slide up and can be dragged down to close, buttons and rows
  respond as you press them, each tab keeps its place (tap the open tab to go to the top), and the
  title shrinks as you scroll. Swipe from the left edge (or tap the back button) to go back: the page
  follows your finger, and each page returns where you had scrolled. With Reduce Motion on, movement
  becomes a short fade or nothing.
- **Insights**: what changed, ranked by money a month: unusual expenses, categories rising or falling,
  price changes on regular bills, and a day of the week that costs much more. Then how spending is built:
  what is committed each month, and regular expenses not set up as recurring in Recorder. Each insight
  shows its evidence, how it was found, and opens the data behind it in Explore; each bar or point of
  the evidence opens on its own. Filter by kind, sort by money or newest, and choose how readily things
  are flagged: cautious, balanced (the setting the tests measure) or eager.
- **Explore**: build your own view, like a pivot table. Pick the rows (category, payment type, account,
  name, year, month, week, day, weekday or hour), the measure (spent, count or average per expense) and
  the period, then switch between bars, columns, a line and a table. **Split by** a second field (say,
  category by payment, or weekday by hour) to see stacked bars or a heatmap. Tap any bar, point, row or
  cell to open the level below (a category's names, a month's days), see the expenses behind it, or keep
  only it or leave it out; filters show as chips you can tap to remove, and Undo steps back.
- **Ask**: questions in plain words, like "food this month vs last month" or "top 3 categories in March".
  Tap any row of an answer to open it in Explore, or a follow-up ("By payment type", "Top 10",
  "Against the period before") to ask the next question without typing.
- **Settings** (the gear): the version you are running, a check for updates, and the version history.
- **Add expenses for Recorder** (in the data sheet, the cylinder in the header): type expenses like
  "grab 12.50 yesterday e-wallet", check the draft, and export a CSV that Recorder imports
  (**Settings › Backup & data › Import CSV**). The button shows how many drafts are waiting.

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

**Insights** are measured the same way. The sample plants four true patterns (food costs rising, a
streaming price rise, an extra Saturday dinner, a new laptop); building it with `plant: false` leaves
them out, so any alert there is a false alarm. `eval/insight-cases.js` lists the plants. Seed 7 is dev
(`node --test` needs all 4 found and no false alarms); seeds 11, 23 and 42 are held out: 10/12 found and
0 false alarms at the first run (the food trend is missed on two seeds).

The same harness could score an AI model on the same cases later, for a fair comparison of accuracy
against cost and privacy.

## Layout
The page is `index.html`, `style.css`, `app.js`, `chart.js` and `motion.js`; the logic is in `lib/`, with tests in `tests/` and the
parser evaluation in `eval/`. What each part is, and what a change to it affects, is in the system map:
start at [map/AGENTS.md](map/AGENTS.md). Agents start at [AGENTS.md](AGENTS.md).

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
