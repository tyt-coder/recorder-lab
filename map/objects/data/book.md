---
type: object
cluster: data
universe: live
status: verified
verified: 2026-12-09 @ v6
entity: lib/load.js
description: the backup after loading - plain tables in minor units, with net spending per expense
---

# Book

The "book" is Recorder's JSON backup after `loadBackup()` has read it: plain tables that every other module works from.

## Why this shape

Recorder stores ids and nested claims; Lab wants names and one number to add up. Loading resolves ids to
names once and computes `net` (amount minus reimbursement received), so no other module re-reads the raw
file or repeats the claim rule. Only backup version 14 is read, and a bad file is refused whole, so a
half-loaded book never reaches the page.

## Shape

- Refusals, each with a message for the user: not JSON, not a backup, wrong version, missing table,
  unknown currency, bad amount or date, entry pointing at a missing account. `lib/load.js:12`-`lib/load.js:35` (amounts of money in, transfers and fixes `lib/load.js:24`)
- Expense row: `{id,date,time,name,category,payment,account,currency,amount,received,net,note}`; a missing
  category reads `Unknown`. `lib/load.js:37`
- Rows keep account ids (`accountId`, transfers' `fromId`/`toId`) so balances match Recorder even when names repeat; accounts carry `type` and `updateEvery`. Every amount must be a safe integer. `lib/load.js:24`
- Also: `deposits`, `transfers`, `adjustments`, `accounts`, `recurring` (name and frequency only),
  `defaultCurrency`, `currencies` (found in expenses and accounts), `categories`, `payments`. `lib/load.js:41`-`lib/load.js:51`
- Version gate: `SUPPORTED_VERSION = 14`. `lib/load.js:5`

## Connected to

- **owns:** the `net` rule for spending
- **owned-by:** Recorder's backup format (`tyt-coder/recorder`)
- **joins:** [money](money.md) (currency check), [sample](sample.md) (writes the same shape), [accounts](accounts.md) (balances)
- **looks-like-but-is-not:** `python/recorder_lab/load.py`, a separate pandas reader of the same file ([python-version](../app/python-version.md))

## If you change this

- **Hits:** every reader of row fields: [spending](spending.md), [view](../explore/view.md) and [fields](../explore/fields.md) (dimension keys),
  [question](../parsers/question.md), [draft](../parsers/draft.md) (name history), [vocabulary](../parsers/vocabulary.md) (names it can match),
  [page](../app/page.md) (currencies, accounts, recurring names); `tests/helpers.js` builds books;
  a Recorder version bump also needs [sample](sample.md) (`version:14`) and [python-version](../app/python-version.md).
- **Does not hit:** [stored-backup](../app/stored-backup.md), which keeps the raw text, so old saves reload through the new reader; [drafts-csv](../app/drafts-csv.md).

## Surfaces

| Surface | Role |
|---|---|
| `app.js` `use()` | reads, on open and at start (`app.js:50`) |
| `eval/score.js` | reads the sample book for every case (`eval/score.js:11`) |
| tests | read via `tests/helpers.js` |

## See

- Source: `lib/load.js`
