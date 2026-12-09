---
type: object
cluster: data
universe: live
status: verified
verified: 2026-12-09 @ 377f2fa
entity: lib/dates.js
description: local calendar dates as ISO strings, day arithmetic that never shifts with the time zone
---

# Dates

The user's calendar dates as `YYYY-MM-DD` strings, with arithmetic and labels.

## Why this shape

An expense entered on 3 December must stay on 3 December wherever the phone is. Strings plus day numbers
counted in UTC (`dayNumber`, `fromDay`) never pass through a local time zone, so no date slides by a day.

## Shape

- `dayNumber` / `fromDay` / `addDays` / `daysBetween`: arithmetic on day numbers. `lib/dates.js:6`
- `weekday(s)`: **0 is Sunday**, 6 Saturday. `lib/dates.js:11`
- Months: `monthOf`, `daysIn`, `shiftMonth`, `monthKeys`, `monthStart`, `monthEnd`. `lib/dates.js:12`
- `localToday()`: the only reader of the device clock. `lib/dates.js:18`
- Labels: `shortDate` ("3 Dec 2026"), `monthLabel` ("Dec 2026"), `rangeLabel` ("1–30 Nov 2026"). `lib/dates.js:20`

## Connected to

- **owns:** the no-UTC-shift rule ([rules](../../../_meta/rules.md))
- **owned-by:** none
- **joins:** almost every module; see Surfaces
- **looks-like-but-is-not:** [periods](periods.md), which turns words into ranges on top of this

## If you change this

- **Hits:** `weekday` numbering → Explore's Monday-first weekday and week keys (`lib/explore.js:10`), [periods](periods.md) weeks, [draft](../parsers/draft.md) weekday names, [sample](sample.md) Saturday gym; label text → Explore's headline, Ask's chips and answers, and tests that assert labels.
- **Does not hit:** stored data: dates are stored as the same strings.

## Surfaces

| Surface | Role |
|---|---|
| `lib/analysis.js`, `lib/ask.js`, `lib/entry.js`, `lib/explore.js`, `lib/periods.js`, `lib/sample.js`, `app.js` | read |

## See

- Source: `lib/dates.js`
