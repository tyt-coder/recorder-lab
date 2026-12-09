---
type: process
status: verified
verified: 2026-12-09 @ 377f2fa
consumes: [../objects/data/book.md, ../objects/app/stored-backup.md]
produces: [../objects/parsers/vocabulary.md, ../objects/explore/view.md]
description: a backup file (or the sample) becomes the book every page reads, and is kept on this device
---

# open-backup

A file the person picks becomes the loaded book, and its text is kept for next time.

## Input → Movement → Output

Input: a Recorder JSON backup, the sample, or the text saved last time. Movement: read and check it whole,
build the vocabulary, pick a currency, start a fresh Explore view. Output: a ready page, and the text in IndexedDB.

## Why this shape

Loading before saving means a bad file is refused and never stored. Starting a fresh view on each file
means filters can't point at names the new file doesn't have.

## Steps

1. The file input fires `openFile` (`app.js:356`), which reads the text.
2. `use(text)` runs `loadBackup`, refusing a bad file with its message (`app.js:361`, `app.js:42`).
3. `use` builds the vocabulary, keeps or picks the currency, resets the Explore view and history (`app.js:44`-`app.js:48`).
4. The text is saved to IndexedDB (`app.js:362`).
5. On the next start the saved text goes through step 2 again (`app.js:402`). "Try sample data" enters at step 2 with the sample (`app.js:51`).

## If you change this

- **Hits:** [book](../objects/data/book.md) refusals; [stored-backup](../objects/app/stored-backup.md); anything that should reset per file (the Explore view, drafts).
- **Does not hit:** the eval, which loads the sample on its own (`eval/score.js:11`).

## Surfaces

| Surface | Role |
|---|---|
| the person | picks a file in the welcome screen or the data sheet |

## See

- Objects: [book](../objects/data/book.md), [stored-backup](../objects/app/stored-backup.md), [vocabulary](../objects/parsers/vocabulary.md)
- Source: `app.js`
