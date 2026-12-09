---
type: object
cluster: parsers
universe: live
status: verified
verified: 2026-12-09 @ 377f2fa
entity: eval/cases.js
description: labelled questions and entries, dev and held out, scored against the sample on a fixed date
---

# Eval cases

Labelled cases that measure Ask and Add the way you would measure an AI model: dev cases gate every change, held-out cases keep the score honest.

## Why this shape

Labels say what a person would mean, so a miss is a real gap, not a disagreement with the code. Held-out
cases were written after tuning and are never tuned on; without them, a 100% dev score proves nothing.

## Shape

- Fixed date: `TODAY = '2026-12-09'`. `eval/cases.js:4`
- Dev: `questions` (62) `eval/cases.js:11`, `entries` (50) `eval/cases.js:77`.
- Held out: `heldOutQuestions` (29), `heldOutEntries` (26), with the rule that keeps them honest. `eval/cases.js:130`
- Scoring: per field, cases fully right, and every miss, on the sample book. `eval/score.js:27`, `eval/score.js:11`
- Gate: `tests/eval.test.js` fails `node --test` on any dev miss; held-out is only reported by `node eval/run.js`.
- Scores at 377f2fa: dev 62/62 and 50/50; held out 27/29 and 24/26.

## Connected to

- **owns:** the parsers' spec
- **owned-by:** [sample](../data/sample.md) (its names and date)
- **joins:** [question](question.md), [draft](draft.md), [vocabulary](vocabulary.md)
- **looks-like-but-is-not:** unit tests: those check functions; these check meaning

## If you change this

- **Hits:** the dev gate in `node --test`; the reported scores. Never change a label to match the parser ([rules](../../../_meta/rules.md)).
- **Does not hit:** the app, which never loads `eval/` (Pages serves the folder, but it is not in the offline cache list).

## Surfaces

| Surface | Role |
|---|---|
| `tests/eval.test.js` | gates dev |
| `eval/run.js` | prints dev and held-out |

## See

- Source: `eval/cases.js`, `eval/score.js`
- Process: [change-a-parser](../../processes/change-a-parser.md)
