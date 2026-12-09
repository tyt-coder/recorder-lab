---
type: object
cluster: data
universe: live
status: verified
verified: 2026-12-09 @ 377f2fa
entity: lib/money.js
description: integer minor units, digits per currency from Intl, formatting and parsing
---

# Money

How Lab holds, shows and reads amounts: integer minor units with a currency code, as Recorder stores them.

## Why this shape

Floats lose cents and currencies differ in digits (JPY 0, MYR 2, KWD 3). Asking `Intl` for the digits,
as Recorder does, means a new currency works without a table, and sums stay exact integers.

## Shape

- `digits(code)`: from `Intl.NumberFormat`, cached. `lib/money.js:4`
- `decimal(minor,code)`: exact string, `12345` MYR → `"123.45"`. `lib/money.js:9`
- `format(minor,code)`: `"MYR 1,234.56"`, the only display format. `lib/money.js:14`
- `parseAmount(text,code)`: typed text → minor units, or `null` if the currency can't hold it. `lib/money.js:19`
- `toNumber`: charts only, never sums. `lib/money.js:27`
- `symbol(code)`: what people type, `RM` for MYR. `lib/money.js:29`
- `currencyCodes`: every code `Intl` knows. `lib/money.js:3`

## Connected to

- **owns:** the minor-unit rule ([rules](../../../_meta/rules.md))
- **owned-by:** none
- **joins:** [book](book.md), [drafts-csv](../app/drafts-csv.md), [draft](../parsers/draft.md), [question](../parsers/question.md)
- **looks-like-but-is-not:** `python/recorder_lab/currencies.py`, the Python copy

## If you change this

- **Hits:** `format` → every amount on screen and Ask's answer text; `parseAmount` and `symbol` → [draft](../parsers/draft.md) amounts and eval entry cases; `decimal` → [drafts-csv](../app/drafts-csv.md), which Recorder must still import; `currencyCodes` → [book](book.md) refusals.
- **Does not hit:** stored data or the book, which hold minor units, not formatted text.

## Surfaces

| Surface | Role |
|---|---|
| `app.js`, `lib/ask.js`, `lib/entry.js`, `lib/csv.js`, `lib/load.js` | read |

## See

- Source: `lib/money.js`
