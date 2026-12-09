# Effects - which cards to open before a change

Find what you are changing, open the cards listed, and follow their **If you change this**. This page only
routes; if it disagrees with a card, the card is right and this page gets fixed.

## Changing code inside the repo

| If you are changing | Open |
|---|---|
| `lib/load.js`, or Recorder's backup format | [book](../objects/data/book.md), [sample](../objects/data/sample.md), [python-version](../objects/app/python-version.md) |
| `lib/money.js` | [money](../objects/data/money.md), [drafts-csv](../objects/app/drafts-csv.md) |
| `lib/dates.js` | [dates](../objects/data/dates.md), [periods](../objects/data/periods.md), [fields](../objects/explore/fields.md) |
| `lib/periods.js` | [periods](../objects/data/periods.md), [question](../objects/parsers/question.md), [view](../objects/explore/view.md) |
| `lib/analysis.js` | [spending](../objects/data/spending.md), [vocabulary](../objects/parsers/vocabulary.md) (if `nameKey`) |
| `lib/sample.js` | [sample](../objects/data/sample.md), [eval-cases](../objects/parsers/eval-cases.md) |
| `lib/match.js`, `lib/ask.js`, `lib/entry.js` | [change-a-parser](../processes/change-a-parser.md) first, then [vocabulary](../objects/parsers/vocabulary.md), [question](../objects/parsers/question.md) or [draft](../objects/parsers/draft.md) |
| `eval/cases.js` | [eval-cases](../objects/parsers/eval-cases.md), [change-a-parser](../processes/change-a-parser.md) |
| `lib/explore.js` | [view](../objects/explore/view.md), [fields](../objects/explore/fields.md), [build-a-view](../processes/build-a-view.md) |
| `lib/csv.js`, or Recorder's CSV format | [drafts-csv](../objects/app/drafts-csv.md), [add-and-export](../processes/add-and-export.md) |
| `app.js`, `index.html`, `style.css` | [page](../objects/app/page.md), and the process for the page you touch |
| anything Lab stores between visits | [stored-backup](../objects/app/stored-backup.md), [rules](../../_meta/rules.md) |
| a new, renamed or removed app file | [offline-cache](../objects/app/offline-cache.md), [release](../processes/release.md) |
| `sw.js`, `manifest.webmanifest`, icons | [offline-cache](../objects/app/offline-cache.md), [release](../processes/release.md) |
| `python/` | [python-version](../objects/app/python-version.md) only |

## What points in from outside

Nothing in the tree names these; check them by hand.

| Outside | Depends on | Card |
|---|---|---|
| GitHub Pages (`https://tyt-coder.github.io/recorder-lab/`) | every served path at the repo root | [offline-cache](../objects/app/offline-cache.md) |
| installed Home Screen copies | `sw.js` cache name and `assets` list | [offline-cache](../objects/app/offline-cache.md) |
| Recorder's Import CSV | `lib/csv.js` columns | [drafts-csv](../objects/app/drafts-csv.md) |
| Recorder's JSON backup export | `lib/load.js` version and fields | [book](../objects/data/book.md) |
| the Recorder session's handoff note | the repo name only | none |
