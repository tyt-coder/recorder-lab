---
type: object
cluster: data
universe: live
status: verified
verified: 2026-12-09 @ v5
entity: lib/analysis.js
description: spending maths - per currency totals, medians, groups and regular expenses; the base the insight engine builds on
---

# Spending

The base analysis under Insights, Ask and Explore: sums of `net` in one currency at a time. The
forecast and the detectors moved to [insights](../insights/engine.md) in v5.

## Why this shape

Mixing currencies would make every total wrong, so each function takes one currency. Medians, not
averages, describe a "usual" month, so one splurge doesn't set the bar.

## Shape

- `spent(expenses,currency)`: that currency, `net > 0` only (fully reimbursed rows drop out). `lib/analysis.js:5`
- `median` truncates to an integer. `lib/analysis.js:10`
- `monthlyTotals`, `byGroup` (shares per category, payment, account or name). `lib/analysis.js:17`, `lib/analysis.js:24`
- `nameKey`: the one rule for "same expense name". `lib/analysis.js:35`
- `recurringCandidates`: weekly, monthly or yearly at a steady amount, not yet recurring. `lib/analysis.js:38`

## Connected to

- **owns:** `spent()` and `nameKey()`, used well beyond this file
- **owned-by:** [book](book.md)
- **joins:** [dates](dates.md); [view](../explore/view.md) uses `spent` and `nameKey`; [engine](../insights/engine.md) uses `spent`, `median`, `monthlyTotals`, `nameKey` and `recurringCandidates`
- **looks-like-but-is-not:** Explore's Average measure, which is a rounded mean per expense (`lib/explore.js:33`), not a median

## If you change this

- **Hits:** `spent` → every total in Overview, Insights, Ask and Explore, and every insight; `recurringCandidates` → committed costs and the weekday detector (it leaves regular names out); `nameKey` → [vocabulary](../parsers/vocabulary.md), [draft](../parsers/draft.md) name history and Explore's Name rows; `byGroup`/`median` → [question](../parsers/question.md) answers; `tests/analysis.test.js`.
- **Does not hit:** loading or storing. The parser eval scores parsed fields, not amounts, so only a `nameKey` change reaches it (through Add's name history); the insight eval is reached by anything the engine uses.

## Surfaces

| Surface | Role |
|---|---|
| `app.js` Overview | read (`monthlyTotals` for the month chart) |
| `lib/insights.js` | read |
| `lib/ask.js`, `lib/explore.js`, `lib/match.js`, `lib/entry.js` | read |

## See

- Source: `lib/analysis.js`
