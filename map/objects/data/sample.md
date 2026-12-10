---
type: object
cluster: data
universe: live
status: verified
verified: 2026-12-09 @ v5
entity: lib/sample.js
description: made-up backup in Recorder's format, seeded so it is the same on every load, with four planted patterns; both evals run on it
---

# Sample

A made-up Recorder backup (14 months by default) for trying Lab, for tests and for the eval.

## Why this shape

Real exports must never enter the repo, yet the eval needs a fixed, realistic book. A seeded generator
gives the same data on every load; times come from a second generator and the planted extras from a third,
so adding them changed nothing else. The insight eval needs patterns that are known to be true, so the
sample plants them, and can leave them out (`plant: false`) to measure false alarms.

## Shape

- `sampleBackup(today, months = 14, seed = 7, {plant = true})` returns a version-14 backup object. `lib/sample.js:16`
- Categories, payment types and the `HOURS` each expense name usually happens at. `lib/sample.js:5`
- Two generators: `random(seed)` for the data, `random(seed+1)` for times. `lib/sample.js:12`, `lib/sample.js:25`
- Planted (listed in `eval/insight-cases.js`): food amounts creep up 6% of the first month each month (`lib/sample.js:36`); an extra Saturday dinner from `random(seed+2)` (`lib/sample.js:40`); Streaming 54.90 → 59.90 from two months ago (`lib/sample.js:44`); a New laptop on `today` (`lib/sample.js:54`).
- Accounts: Main bank, Credit card, SGD account, Index fund; two currencies, MYR and SGD.

## Connected to

- **owns:** the eval's world: its names (Starbucks, Grab, Phone bill...) are what eval cases refer to
- **owned-by:** [book](book.md)'s format
- **joins:** [eval-cases](../parsers/eval-cases.md), [insight eval](../insights/insight-eval.md), [dates](dates.md)
- **looks-like-but-is-not:** `python/recorder_lab/sample.py`, the Python sample, with different data

## If you change this

- **Hits:** [eval-cases](../parsers/eval-cases.md): renamed or removed names change what cases match; any change to the main generator's call order shifts every amount and date; tests that assert sample totals (`tests/explore.test.js`, `tests/parsers.test.js`); the planted patterns are what the [insight eval](../insights/insight-eval.md) expects, so changing one changes its truth; the "Try sample data" demo.
- **Does not hit:** the user's own data.

## Surfaces

| Surface | Role |
|---|---|
| `app.js` "Try sample data" | reads (`app.js:59`) |
| `eval/score.js`, tests | read |

## See

- Source: `lib/sample.js`
