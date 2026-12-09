---
type: object
cluster: parsers
universe: live
status: verified
verified: 2026-12-09 @ 377f2fa
entity: lib/entry.js
description: Add - an expense typed in plain words parsed into a draft, with what's missing flagged
---

# Draft

Add's parser: "grab 12.50 yesterday e-wallet" → `draft {date,time,name,category,payment,account,currency,amount,note}` plus `missing`.

## Why this shape

Each finder takes its part out of the text in a fixed order (date, time, amount, payment and account,
category), so what is left is the name. Anything unsure goes into `missing` for the person to check
rather than being guessed silently.

## Shape

- `parseEntry(text,book,vocab,today,defaultCurrency)`. `lib/entry.js:146`
- Finders, in order: `findDate` `lib/entry.js:23`, `findTime` `lib/entry.js:57`, `findAmount` `lib/entry.js:76` (skips quantities like "4 people", `lib/entry.js:16`), then payment and account, then category words. `lib/entry.js:149`-`lib/entry.js:155`
- A payment word that fits several ("card") is kept out of the name and flagged. `lib/entry.js:160`
- A known expense name wins over a category word inside it ("Phone bill"). `lib/entry.js:163`
- Category guess: earlier name inside the text, then common-word `HINTS`. `lib/entry.js:126`, `lib/entry.js:116`
- An account's currency wins unless one was typed. `lib/entry.js:172`

## Connected to

- **owns:** what an entry line means
- **owned-by:** [vocabulary](vocabulary.md), [money](../data/money.md)
- **joins:** [book](../data/book.md) (name history), [drafts-csv](../app/drafts-csv.md) (the fields it exports)
- **looks-like-but-is-not:** a Recorder expense: a draft has no id and only becomes one when Recorder imports the CSV

## If you change this

- **Hits:** the entry eval cases ([eval-cases](eval-cases.md)); `tests/parsers.test.js`; the Add form (`app.js:361`); adding a field also hits [drafts-csv](../app/drafts-csv.md).
- **Does not hit:** Ask or [periods](../data/periods.md) (only `monthIndex` is shared).

## Surfaces

| Surface | Role |
|---|---|
| `app.js` `draftFromText()` | reads (`app.js:361`) |
| `eval/score.js` | scores `parseEntry` (`eval/score.js:22`) |

## See

- Source: `lib/entry.js`
