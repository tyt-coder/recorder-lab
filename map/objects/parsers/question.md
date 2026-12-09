---
type: object
cluster: parsers
universe: live
status: verified
verified: 2026-12-09 @ 377f2fa
entity: lib/ask.js
description: Ask - a question in plain words parsed by rules into a query, answered, or refused
---

# Question

Ask's parser and answerer: text → `query {intent,currency,filters,periods,n,by,unit,sides}` → answer text and rows.

## Why this shape

Parsing and answering are separate so the eval can score the parse alone. When a word can't be placed,
Ask refuses with a reason instead of answering for everything: a wrong total that looks right is worse.

## Shape

- `parseQuestion(text,book,vocab,today,currency)`. `lib/ask.js:25`
  - Currency code or symbol picks the currency. `lib/ask.js:29`
  - Refuses: off-topic (money in, balances, savings) `lib/ask.js:33`; weekends `lib/ask.js:39`; an unknown word after on/at/for/... `lib/ask.js:40`.
  - Intent precedence: compare > biggest > count > average > top > total. `lib/ask.js:35`
  - Default periods: this month; all time for counts; last 6 months for averages. `lib/ask.js:58`
  - Compare sides: two periods, two names of one kind, or this period against the one before. `lib/ask.js:64`
- `answer(book,query)` → `{text,rows,scale}`. `lib/ask.js:95`
- `understood(query)` → the "Understood as" chips. `lib/ask.js:86`
- `ask()` joins the two for the page. `lib/ask.js:148`

## Connected to

- **owns:** what a question means
- **owned-by:** [vocabulary](vocabulary.md), [periods](../data/periods.md)
- **joins:** [spending](../data/spending.md) (`byGroup`, `median`, `spent`), [money](../data/money.md)
- **looks-like-but-is-not:** [view](../explore/view.md): an Explore spec also has filters and a period, but the two formats are separate

## If you change this

- **Hits:** the question eval cases ([eval-cases](eval-cases.md)); answer wording in `tests/parsers.test.js`; the Ask page (`app.js:275`).
- **Does not hit:** Add, Explore, Overview.

## Surfaces

| Surface | Role |
|---|---|
| `app.js` `askQuestion()` | reads (`app.js:275`) |
| `eval/score.js` | scores `parseQuestion` (`eval/score.js:15`) |

## See

- Source: `lib/ask.js`
