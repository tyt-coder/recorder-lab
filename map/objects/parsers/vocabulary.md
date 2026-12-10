---
type: object
cluster: parsers
universe: live
status: verified
verified: 2026-12-09 @ 377f2fa
entity: lib/match.js
description: the user's own names (categories, payment types, accounts, expense names) that words can match
---

# Vocabulary

"vocab": every phrase in the user's book that a typed word can point at, with its kind. Shared by Ask and Add.

## Why this shape

Rules beat guessing only if they know the user's words. A single word counts only when it belongs to
exactly one name ("food" → Food & drink), and longer matches go first, so "credit card" is never read as "card".

## Shape

- `normalize(text)`: lowercase, `&` → and, punctuation to spaces, padded with a space at each end. `lib/match.js:6`
- `STOP` and `RESERVED`: words that never name anything (time and question words). `lib/match.js:7`, `lib/match.js:9`
- `vocabulary(book)`: full names, then unique single words (a category word beats an expense name), then joined spellings ("ewallet"); sorted whole-first, longest-first. `lib/match.js:16`
- `findNames(text,vocab)`: matches in order with plurals (`variants`), each word used once. `lib/match.js:45`, `lib/match.js:12`
- `blank(text,match)`: spaces out a match so later rules skip it. `lib/match.js:59`

## Connected to

- **owns:** which words mean which name
- **owned-by:** [book](../data/book.md)
- **joins:** [spending](../data/spending.md) (`nameKey`), [periods](../data/periods.md) (`blank`)
- **looks-like-but-is-not:** Explore filters, which match on keys from `DIMENSIONS`, not on words

## If you change this

- **Hits:** [question](question.md) and [draft](draft.md), so both eval sets ([eval-cases](eval-cases.md)); [view](../explore/view.md) uses `normalize` to read period presets.
- **Does not hit:** [book](../data/book.md) or anything drawn outside Ask and Add.

## Surfaces

| Surface | Role |
|---|---|
| `app.js` `use()` | builds once per book (`app.js:48`) |
| `eval/score.js` | builds from the sample (`eval/score.js:11`) |

## See

- Source: `lib/match.js`
