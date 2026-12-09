---
type: object
cluster: insights
universe: live
status: verified
verified: 2026-12-09 @ v6
entity: lib/insights.js
description: the insight engine - month-end forecast and detectors that each explain one pattern, its money at stake and the Explore view behind it
---

# Insight engine

The detectors behind Overview and Insights. Each finds one kind of pattern, says it in a sentence,
puts a money-a-month figure on it, and names the Explore view that shows the evidence.

## Why this shape

Lab exists to turn Recorder data into insights. An insight is only useful if it is true, says why it
matters, and can be checked, so every detector returns the same object: a title, a detail, an
`impact` in minor units a month (the ranking), a `method` sentence, a small `chart` and a `view`.
Robust statistics (medians, rank tests, Theil–Sen) keep one splurge from making a pattern. A detector
that lacks history says so (`skip`) instead of guessing.

## Shape

- `forecast(book,currency,today)`: spent so far plus the rest of the month as it went in recent complete months; a range (quartiles), a likely value (median) and the typical month. `enough:false` below 3 complete months. `lib/insights.js:30`
- A complete month counts only if spending was already recorded on its 1st. `lib/insights.js:19`
- Detectors: `drivers` (this month against the same dates before, by category) `lib/insights.js:42`; `unusualExpenses` (1.5× the category's largest in the year before) `lib/insights.js:71`; `trends` (Mann–Kendall p < 0.01 and Theil–Sen slope ≥ 2% of a usual month) `lib/insights.js:89`; `priceChanges` (a new price held twice, never charged before) `lib/insights.js:118`; `weekdayRhythm` (1.5× and Mann–Whitney p < 0.01/7, regular names left out) `lib/insights.js:152`; `commitments` (facts: committed a month, regular expenses not recurring in Recorder) `lib/insights.js:174`.
- Money facts: `savingsFact` (kept share of money in, needs 3 months) `lib/insights.js:206`; `netWorthFact` (a year's change in parts that add up) `lib/insights.js:220`. Both come from [accounts](../data/accounts.md) and have no Explore view (Explore is spending only).
- `insights(book,currency,today)` returns `{month,alerts,facts,skipped,forecast}`; alerts sorted by `impact`. `lib/insights.js:239`
- Statistics live in `lib/stats.js`: `quantile`, `theilSen`, `normalCdf`, `mannKendall`, `mannWhitney`.

## Connected to

- **owns:** the insight object shape, and what "complete month" means for forecasts
- **owned-by:** [spending](../data/spending.md) (builds on `spent`, `median`, `monthlyTotals`, `nameKey`, `recurringCandidates`)
- **joins:** [view](../explore/view.md) (each insight's `view` is a partial spec), [insight eval](insight-eval.md), [page](../app/page.md)
- **looks-like-but-is-not:** Explore's measures: insights use medians and tests, Explore shows sums, counts and means

## If you change this

- **Hits:** Overview tiles and cards, the Insights page, "Explore the data" views; `tests/insights.test.js`; the [insight eval](insight-eval.md) (dev seed gated in `tests/eval.test.js`).
- **Does not hit:** Ask, Add, storage. Nothing here is sent anywhere.

## Surfaces

| Surface | Role |
|---|---|
| `app.js` Overview and Insights | read (`app.js:59`, `app.js:270`) |
| `eval/score.js` | read (`eval/score.js:51`) |

## See

- Source: `lib/insights.js`, `lib/stats.js`
- Process: [read-insights](../../processes/read-insights.md)
