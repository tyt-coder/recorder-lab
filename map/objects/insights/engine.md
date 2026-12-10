---
type: object
cluster: insights
universe: live
status: verified
verified: 2026-12-10 @ v9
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

- `forecast(book,currency,today)`: spent so far plus the rest of the month as it went in recent complete months; a range (quartiles), a likely value (median) and the typical month. `enough:false` below 3 complete months. `lib/insights.js:40`
- `pace(book,currency,today)`: the month day by day: spent so far, a typical month's running total, and from today the likely path with its range; on the last day these equal the forecast's (tested). `lib/insights.js:53`
- A complete month counts only if spending was already recorded on its 1st. `lib/insights.js:29`
- `SENSITIVITY`: cautious, balanced (the default, the setting the eval measures) and eager thresholds for the four alert detectors; each detector's `method` sentence states the thresholds in use. Cautious ⊆ balanced ⊆ eager on the sample seeds (tested). `lib/insights.js:21`
- Detectors: `drivers` (this month against the same dates before, by category) `lib/insights.js:72`; `unusualExpenses` (1.5× the category's largest in the year before) `lib/insights.js:102`; `trends` (Mann–Kendall p < 0.01 and Theil–Sen slope ≥ 2% of a usual month) `lib/insights.js:121`; `priceChanges` (a new price held twice, never charged before) `lib/insights.js:151`; `weekdayRhythm` (1.5× and Mann–Whitney p < 0.01/7, regular names left out) `lib/insights.js:186`; `commitments` (facts: committed a month, regular expenses not recurring in Recorder) `lib/insights.js:209`.
- Money facts: `savingsFact` (kept share of money in, needs 3 months) `lib/insights.js:242`; `netWorthFact` (a year's change in parts that add up) `lib/insights.js:257`. Both come from [accounts](../data/accounts.md) and have no Explore view (Explore is spending only).
- `insights(book,currency,today,{sensitivity})` returns `{month,alerts,facts,skipped,forecast}`; alerts sorted by `impact`, each with a `date` for sorting by newest. `lib/insights.js:276`
- A `chart` may carry `views`, one per point: the Explore view behind that bar or point (a month, a category, a weekday's hours), opened from the evidence chart.
- Statistics live in `lib/stats.js`: `quantile`, `theilSen`, `normalCdf`, `mannKendall`, `mannWhitney`.

## Connected to

- **owns:** the insight object shape, and what "complete month" means for forecasts
- **owned-by:** [spending](../data/spending.md) (builds on `spent`, `median`, `monthlyTotals`, `nameKey`, `recurringCandidates`)
- **joins:** [view](../explore/view.md) (each insight's `view` is a partial spec), [insight eval](insight-eval.md), [page](../app/page.md)
- **looks-like-but-is-not:** Explore's measures: insights use medians and tests, Explore shows sums, counts and means

## If you change this

- **Hits:** Overview tiles, cards and the pace panel, the sensitivity control, the Insights page, "Explore the data" views; `tests/insights.test.js`; the [insight eval](insight-eval.md) (dev seed gated in `tests/eval.test.js`).
- **Does not hit:** Ask, Add, storage. Nothing here is sent anywhere.

## Surfaces

| Surface | Role |
|---|---|
| `app.js` Overview and Insights | read (`app.js:83`, `app.js:458`) |
| `eval/score.js` | read (`eval/score.js:51`) |

## See

- Source: `lib/insights.js`, `lib/stats.js`
- Process: [read-insights](../../processes/read-insights.md)
