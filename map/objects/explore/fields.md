---
type: object
cluster: explore
universe: live
status: verified
verified: 2026-12-09 @ 377f2fa
entity: lib/explore.js
description: what Explore can group by (dimensions), what it can measure, and its period presets
---

# Fields

Explore's building blocks: `DIMENSIONS` (rows), `MEASURES` and `PERIODS`.

## Why this shape

Each dimension declares its kind, and the kind decides behaviour: `group` sorts by value, `time` is a
calendar series with empty slots filled as zero, `cycle` is a fixed set of slots (weekdays, hours) in order.
Adding a field is one entry, not a change to every chart.

## Shape

- `DIMENSIONS`: category, payment, account, name (group); year, month, week, day (time); weekday, hour (cycle). Each has `label`, `kind`, `key(e)` and `name`. `lib/explore.js:15`
- Weeks start Monday; weekdays are keyed `0` = Monday; an expense with no time is hour `none`. `lib/explore.js:10`
- `MEASURES`: spent (sum of net), count, average (rounded mean, no share). `lib/explore.js:30`
- `PERIODS`: the preset phrases. `lib/explore.js:36`

## Connected to

- **owns:** the list of fields
- **owned-by:** [book](../data/book.md) (row fields)
- **joins:** [view](view.md), [dates](../data/dates.md), [spending](../data/spending.md) (`nameKey`)
- **looks-like-but-is-not:** Ask's `by` ([question](../parsers/question.md)): category, payment, account or name only

## If you change this

- **Hits:** the Rows, Measure and Period pickers (`app.js:146`); `chartsFor` by kind (`lib/explore.js:55`); empty-slot filling (`slots`, `lib/explore.js:70`); axis labels (`tick`, `app.js:204`); `tests/explore.test.js`.
- **Does not hit:** the book or any other page.

## Surfaces

| Surface | Role |
|---|---|
| `app.js` Explore section | reads |

## See

- Source: `lib/explore.js`
