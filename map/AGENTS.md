# Recorder Lab map - catalog

Where each part of Lab is explained, and what moves when you change it. The code is the source of
truth: cards cite it and never restate it. How to walk and trust this map: [CONTEXT.md](CONTEXT.md).

## Shelves

| Shelf | Holds |
|---|---|
| [objects/data](objects/data/_index.md) | the backup as Lab reads it, money, dates, the sample, spending maths, accounts and net worth |
| [objects/parsers](objects/parsers/_index.md) | the vocabulary, Ask's question parser, Add's entry parser, the eval cases |
| [objects/explore](objects/explore/_index.md) | an Explore view and the fields it is built from |
| [objects/insights](objects/insights/_index.md) | the insight engine (forecast and detectors) and its eval |
| [objects/app](objects/app/_index.md) | the page, the stored backup, the offline cache, the version, the drafts CSV, the Python version |
| [processes](processes/_index.md) | the movements: open, ask, add, explore, read insights, change a parser, release |
| [effects](effects/CONTEXT.md) | before a change: which cards to open |

## Names that collide

| Word | Means here | Not |
|---|---|---|
| book | the backup after `lib/load.js` has read it: plain tables, net amounts | the JSON file itself |
| spent, spending | `net`: the amount minus any reimbursement received | the amount on the receipt |
| spec, view | an Explore setup: rows, measure, period, filters, chart (`lib/explore.js`) | the drawn chart |
| draft | an expense typed in Add, waiting to be exported as CSV | a Recorder entry |
| vocab | names from the user's own book that words can match (`lib/match.js`) | a dictionary |
| Breakdown | removed in 377f2fa; Explore replaced it | a current page |
| insight, alert, fact | an object from `lib/insights.js`: alerts say something changed, facts say how spending is built | Recorder's own reminders |
| net worth, kept | from `lib/accounts.js`: net worth counts only what touched an account; kept is money in minus all spending | spending totals |
| Lab | Recorder Lab, this repo | Recorder, the money manager |
