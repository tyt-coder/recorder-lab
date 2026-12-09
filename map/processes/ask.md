---
type: process
status: verified
verified: 2026-12-09 @ 377f2fa
consumes: [../objects/parsers/question.md, ../objects/parsers/vocabulary.md, ../objects/data/periods.md]
produces: []
description: a typed question is parsed by rules and answered with text, bars and "Understood as" chips, or refused
---

# ask

A question in plain words becomes an answer card on the Ask page.

## Input → Movement → Output

Input: the question, the book, the vocabulary, the as-of date and the current currency. Movement: parse
into a query or refuse, then answer from the book. Output: a card with the reply, optional bars and the chips
showing how the question was read, or a refusal with its reason.

## Why this shape

Showing "Understood as" next to every answer lets the person catch a misreading at once, without
trusting an answer blindly.

## Steps

1. Submitting the form or tapping an example calls `askQuestion` (`app.js:237`).
2. `ask()` runs `parseQuestion`, then `answer` and `understood` (`lib/ask.js:148`).
3. The card is drawn at the top of the answers list; refusals get the warning style (`app.js:236`).

## If you change this

- **Hits:** the question eval cases; see [change-a-parser](change-a-parser.md).
- **Does not hit:** other pages.

## Surfaces

| Surface | Role |
|---|---|
| the person | types or taps an example |

## See

- Objects: [question](../objects/parsers/question.md)
- Source: `lib/ask.js`, `app.js`
