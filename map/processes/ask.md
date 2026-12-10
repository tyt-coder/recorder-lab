---
type: process
status: verified
verified: 2026-12-09 @ v7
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

1. Submitting the form or tapping an example calls `askQuestion` (`app.js:534`).
2. `ask()` runs `parseQuestion`, then `answer` and `understood` (`lib/ask.js:148`).
3. The card is drawn at the top of the answers list; refusals get the warning style (`app.js:533`).
4. "Open in Explore" turns the query into a view with `specFromQuery` and opens it, on the undo stack (`app.js:563`, `lib/explore.js:177`).
5. Each answer row is a button: `answerView` opens that category, name, payment, period or month (`app.js:551`, `lib/explore.js:200`).
6. "Ask next" chips come from `followUps`, built from the query itself rather than new words, so they always answer; a follow-up's card goes above the one it came from (`lib/ask.js:155`).

## If you change this

- **Hits:** the question eval cases; `tests/interactive.test.js` (follow-ups always answer, rows open the right view); see [change-a-parser](change-a-parser.md); `specFromQuery` and its test in `tests/explore-deeper.test.js`, which opens every dev question in Explore.
- **Does not hit:** other pages.

## Surfaces

| Surface | Role |
|---|---|
| the person | types or taps an example |

## See

- Objects: [question](../objects/parsers/question.md)
- Source: `lib/ask.js`, `app.js`
