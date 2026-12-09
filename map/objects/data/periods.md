---
type: object
cluster: data
universe: live
status: verified
verified: 2026-12-09 @ 377f2fa
entity: lib/periods.js
description: time phrases ("last month", "in March", "past 30 days") turned into date ranges
---

# Periods

Time phrases found in text and turned into `{kind,start,end,label}` ranges; shared by Ask and Explore.

## Why this shape

One reading of "last 3 months" for the whole app: Ask's question and Explore's preset mean the same
dates. Rules run in a fixed order and blank what they match, so "since March" is not read again as "March".

## Shape

- `findPeriods(normalizedText,today)` → `{periods,rest}`; rules in order, never past today. `lib/periods.js:35`
- "last N months" means N **whole previous months**, not counting this one; weeks start on Monday.
- Bare "may" needs a preposition or a year, so "may" the verb is not a month.
- `previous(period,today)`: the period before, for "compared with". `lib/periods.js:25`
- `month(m,today)`: a month range labelled "this month", "last month" or "Mar 2026". `lib/periods.js:13`
- All time is `start: '1900-01-01'`; Explore clamps it to the first spending (`lib/explore.js:87`).

## Connected to

- **owns:** what time words mean
- **owned-by:** none
- **joins:** [dates](dates.md); [vocabulary](../parsers/vocabulary.md) (`blank`)
- **looks-like-but-is-not:** Add's own date finder, `findDate` in `lib/entry.js:23`, which reads single dates ("3 dec", "yesterday"), not ranges

## If you change this

- **Hits:** [question](../parsers/question.md) periods and the eval question cases; Explore's presets (`PERIODS`, `lib/explore.js:36`), which are phrases read by this; `tests/explore.test.js` period labels.
- **Does not hit:** [draft](../parsers/draft.md) dates, except `monthIndex`.

## Surfaces

| Surface | Role |
|---|---|
| `lib/ask.js`, `lib/explore.js` | read ranges |
| `lib/entry.js` | reads `monthIndex` only |

## See

- Source: `lib/periods.js`
