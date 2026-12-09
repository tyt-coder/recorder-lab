---
type: process
status: verified
verified: 2026-12-09 @ 377f2fa
consumes: [../objects/parsers/eval-cases.md, ../objects/parsers/question.md, ../objects/parsers/draft.md, ../objects/parsers/vocabulary.md]
produces: [../objects/parsers/eval-cases.md]
description: how Ask or Add learns new wording - a labelled case first, a general rule, both eval scores reported
---

# change-a-parser

How a rule change to Ask or Add is made and judged, the way you would evaluate a model.

## Input → Movement → Output

Input: a question or entry that came out wrong. Movement: label what a person means as a dev case, change
the rules in a general way, run the gate and the report. Output: the rule change, the new case, and dev and
held-out scores.

## Why this shape

The labelled case comes first so the fix is aimed at meaning, not at the current output. Held-out cases are
never tuned on, so their score shows whether the rule generalises.

## Steps

1. Add the failing text to the dev set in `eval/cases.js` with the label a person would give. Never relabel to match the parser.
2. Change the rules in `lib/ask.js`, `lib/entry.js`, `lib/match.js` or `lib/periods.js`, generally, not for that one sentence.
3. Run `node --test`: every dev case must pass (`tests/eval.test.js`).
4. Run `node eval/run.js` and report dev and held-out scores.
5. If a held-out case now passes, move it to dev and write a fresh held-out case in its place (`eval/cases.js:130`).

## If you change this

- **Hits:** what the scores mean; the [rules](../../_meta/rules.md) on evaluation.
- **Does not hit:** the app's code.

## Surfaces

| Surface | Role |
|---|---|
| the agent or person changing rules | follows it |
| the user | reads the reported scores |

## See

- Objects: [eval-cases](../objects/parsers/eval-cases.md), [question](../objects/parsers/question.md), [draft](../objects/parsers/draft.md)
- Source: `eval/`
