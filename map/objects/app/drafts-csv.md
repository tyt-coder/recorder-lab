---
type: object
cluster: app
universe: live
status: verified
verified: 2026-12-09 @ 377f2fa
entity: lib/csv.js
description: Add's drafts exported as a CSV in Recorder's version 3 format, for Recorder's Import CSV
---

# Drafts CSV

The file Add produces: drafts as a CSV that Recorder imports (Settings › Backup & data › Import CSV).

## Why this shape

Recorder already reads its own Excel export, so Lab writes exactly that format rather than a new one:
version 3 columns, UTF-8 with a BOM, every cell quoted, formula-like text prefixed with an apostrophe.

## Shape

- `HEADER`: Recorder's 16 version 3 columns. `lib/csv.js:5`
- Formula guard. `lib/csv.js:7`
- `draftsCSV(drafts)`: one Expense row per draft, amount as a decimal. `lib/csv.js:10`
- Delivered by the Share sheet, or a download as fallback (`app.js:332`).

## Connected to

- **owns:** nothing; the format is Recorder's
- **owned-by:** Recorder's CSV import (`src/lib/files.js` `importCSV` in `tyt-coder/recorder`)
- **joins:** [draft](../parsers/draft.md), [money](../data/money.md) (`decimal`)
- **looks-like-but-is-not:** a backup: Recorder appends these rows, and importing the same file twice adds them twice

## If you change this

- **Hits:** Recorder's import; `tests/parsers.test.js`. If Recorder's CSV format changes, this must follow ([rules](../../../_meta/rules.md)).
- **Does not hit:** [book](../data/book.md) or [stored-backup](stored-backup.md).

## Surfaces

| Surface | Role |
|---|---|
| `app.js` `exportDrafts()` | writes |
| Recorder | reads |

## See

- Source: `lib/csv.js`
