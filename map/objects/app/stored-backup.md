---
type: object
cluster: app
universe: live
status: verified
verified: 2026-12-09 @ 377f2fa
entity: app.js
description: the opened backup's text kept in IndexedDB on this device, and removed whole by Forget
---

# Stored backup

The one thing Lab keeps between visits: the backup file's text, in the browser's IndexedDB.

## Why this shape

Keeping the raw text, not the loaded book, means a newer Lab re-reads an old save with its current reader.
One record under one key makes "Forget my backup" a single, complete delete.

## Shape

- Database `recorder-lab` version 1, store `files`, key `backup`. `app.js:21`-`app.js:34`
- Written when a file opens (`app.js:324`); read at start (`app.js:362`); deleted by Forget (`app.js:332`).
- Drafts, the Explore view and Ask's answers live in memory only and go on reload.

## Connected to

- **owns:** everything Lab persists
- **owned-by:** the [rules](../../../_meta/rules.md): kept only on this device, removed completely by Forget
- **joins:** [book](../data/book.md) (re-read on start), [page](page.md)
- **looks-like-but-is-not:** [offline-cache](offline-cache.md), which stores the app's files, never data

## If you change this

- **Hits:** anything new stored (saved views, drafts) must be cleared in the Forget handler (`app.js:332`) and named in the data sheet text (`index.html:129`); a schema change needs an IndexedDB version bump and upgrade path.
- **Does not hit:** [book](../data/book.md) loading rules.

## Surfaces

| Surface | Role |
|---|---|
| `app.js` | reads and writes |

## See

- Source: `app.js:21`
