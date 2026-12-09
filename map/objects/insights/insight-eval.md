---
type: object
cluster: insights
universe: live
status: verified
verified: 2026-12-09 @ v5
entity: eval/insight-cases.js
description: planted truths for the insight detectors, scored as recall and false alarms over dev and held-out seeds
---

# Insight eval

How the detectors are measured: the sample plants four patterns, and each seed redraws every amount and date.

## Why this shape

A detector that fires on noise is worse than none. Planting known patterns gives recall; building the
same sample with `plant: false` gives a book with no patterns, so every alert there is a false alarm.
Like the parser eval, dev seeds may guide changes and held-out seeds never do.

## Shape

- `planted`: trend Food & drink up, price streaming up, weekday `'5'` (Saturday) up, expense new laptop up. `eval/insight-cases.js:6`
- `devSeeds = [7]`, `heldOutSeeds = [11,23,42]`. `eval/insight-cases.js:12`
- `scoreInsights(seeds)` returns found / plants, misses and false alarms (planted and quiet books). `eval/score.js:51`
- At v5: dev 4/4, 0 false alarms; held out 10/12, 0 false alarms (the food trend is missed on seeds 11 and 42).

## Connected to

- **owns:** the definition of a correct insight alert (same kind, key and direction)
- **owned-by:** [engine](engine.md)
- **joins:** [sample](../data/sample.md), [eval-cases](../parsers/eval-cases.md) (same dev / held-out rule)

## If you change this

- **Hits:** `tests/eval.test.js` (dev must be perfect), `node eval/run.js` output.
- **Does not hit:** the app.

## See

- Source: `eval/insight-cases.js`, `eval/score.js`
