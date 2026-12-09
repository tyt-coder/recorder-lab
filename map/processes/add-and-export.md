---
type: process
status: verified
verified: 2026-12-09 @ 377f2fa
consumes: [../objects/parsers/draft.md, ../objects/parsers/vocabulary.md]
produces: [../objects/app/drafts-csv.md]
description: typed expenses become checked drafts, then a CSV the person imports into Recorder
---

# add-and-export

Expenses typed in plain words become drafts, and the drafts leave Lab as one CSV file for Recorder.

## Input → Movement → Output

Input: a line like "grab 12.50 yesterday e-wallet". Movement: parse on every keystroke into an editable
form, let the person correct it, add it to the list. Output: a CSV, shared or downloaded, that Recorder imports.

## Why this shape

Lab never writes to Recorder: the person carries the file across and Recorder's own import checks it.
The form between parsing and the list is the check that catches a wrong guess.

## Steps

0. Open the data sheet (the cylinder in the header) and tap "Add expenses for Recorder" (`app.js:518`); the button shows how many drafts are waiting.
1. Each keystroke runs `parseEntry` and fills the form, listing what is missing (`app.js:427`, `app.js:431`).
2. "Add to list" checks the amount and the account's currency, then pushes the draft (`app.js:442`, `app.js:449`).
3. Export builds the CSV and opens the Share sheet, or downloads it (`app.js:462`).
4. In Recorder: Settings › Backup & data › Import CSV.

## If you change this

- **Hits:** [drafts-csv](../objects/app/drafts-csv.md) and Recorder's import; entry eval cases.
- **Does not hit:** [stored-backup](../objects/app/stored-backup.md): drafts live in memory and go on reload.

## Surfaces

| Surface | Role |
|---|---|
| the person | types, checks, exports |
| Recorder | imports the file |

## See

- Objects: [draft](../objects/parsers/draft.md), [drafts-csv](../objects/app/drafts-csv.md)
- Source: `app.js`, `lib/entry.js`, `lib/csv.js`
