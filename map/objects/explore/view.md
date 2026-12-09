---
type: object
cluster: explore
universe: live
status: verified
verified: 2026-12-09 @ 377f2fa
entity: lib/explore.js
description: an Explore view (spec) - rows, measure, period, filters, sort and chart - and the rows it produces
---

# View

An Explore "spec": the choices that describe one view. `explore(book,spec,today)` turns it into rows to draw.

## Why this shape

A view holds choices, never data, so undo is just a stack of specs and a new file can start clean.
`null` for sort and chart means "the default for these rows", so changing Rows picks a sensible chart
without forgetting a choice the person made on purpose.

## Shape

- `defaultSpec(currency)` → `{currency,rows:'category',measure:'spent',period:'this month',filters:[],sort:null,chart:null}`. `lib/explore.js:50`
- `period`: a preset phrase read by [periods](../data/periods.md), or `{start,end}`. `lib/explore.js:40`
- `explore()` → `{period,total,rows:[{key,label,sum,count,value,share}]}`; time and cycle rows are gap-filled with zeros; all time starts at the first spending. `lib/explore.js:82`
- Filters: `{dim,exclude,items:[{key,label}]}`; `addFilter`, `removeFilter`, `filterLabel`. `lib/explore.js:117`
- `chartsFor`, `chartOf`, `sortOf`: the defaults by row kind. `lib/explore.js:55`
- Held only in memory: `state.spec` and an undo stack of 50 (`app.js:19`, `app.js:140`); reset on a new file and on Forget (`app.js:50`, `app.js:434`).

## Connected to

- **owns:** what an Explore view is
- **owned-by:** [fields](fields.md)
- **joins:** [book](../data/book.md), [spending](../data/spending.md) (`spent`), [periods](../data/periods.md)
- **looks-like-but-is-not:** Ask's `query` ([question](../parsers/question.md)): similar parts, different format

## If you change this

- **Hits:** the Explore page (`app.js:144`-`app.js:265`); `tests/explore.test.js`. If a view is ever stored (saved views), Forget must clear it too ([rules](../../../_meta/rules.md)) and [stored-backup](../app/stored-backup.md) changes.
- **Does not hit:** Ask, Add, Overview, Insights.

## Surfaces

| Surface | Role |
|---|---|
| `app.js` Explore section | reads and writes `state.spec` |

## See

- Source: `lib/explore.js`
