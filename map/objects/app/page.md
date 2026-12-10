---
type: object
cluster: app
universe: live
status: verified
verified: 2026-12-10 @ v10
entity: app.js
description: the single page - four tabs, sheets, state and rendering, where every number is a way in; draws and wires, holds no logic
---

# Page

The app shell: `index.html` (markup), `app.js` (state, drawing, wiring), [chart](chart.md) (`chart.js`, the shared interactive chart), [motion](motion.md) (`motion.js`, how it all moves) and `style.css` (light and dark themes).

## Why this shape

All logic sits in `lib/` where it can be tested without a browser; the page only draws results and
passes clicks back. The Content Security Policy in the markup is what enforces "no network requests".
Since v9 nothing on the page is a static card: a tile opens what is behind it or switches what a chart
shows, every chart reads out its points and opens them, and rows in lists and answers are buttons.

## Shape

- Content Security Policy: `connect-src 'self'` and no outside scripts. `index.html:13`
- Pages: welcome, then overview, explore, insights, ask, add, settings as `<section data-page>`. Settings opens from the gear in the header (`index.html:26`, `index.html:115`) and works before any backup is open. `index.html:36`-`index.html:145`
- Bottom tabs (four: Overview, Insights, Explore, Ask) `index.html:176`. Add has no tab: it opens from the data sheet's "Add expenses for Recorder" button `index.html:189`, which `openDataSheet` hides until a backup is open and labels with the drafts waiting `app.js:656`; sheets `#listSheet` (expenses, money in or accounts) `index.html:209`, `#dataSheet` `index.html:183` and `#markSheet` `index.html:196`.
- `state` `app.js:21`, with the Overview's choices (`ov`: pace open, ranges, series), the insight filter and the sensitivity; page titles `PAGES` `app.js:24`; `render()` `app.js:627`; `use(text)` loads a book `app.js:50`.
- Sections by page: Overview `app.js:61`, Explore `app.js:255`, Insights `app.js:467`, Settings `app.js:510`, Ask `app.js:533`, Add `app.js:568`.
- Overview: a month stepper (`index.html:49`, `stepMonth` `app.js:126`) sets the as-of date; tiles are buttons (`tile` `app.js:70`): doors into Explore, the pace panel (`paceView` `app.js:134`, `index.html:55`), or switches for the money in and net worth charts (`flowView` `app.js:174`, `worthView` `app.js:192`); range chips 6M, 12M, All on each chart.
- Since v10 the page moves: `go` changes page, keeps each page's scroll and eases it in (`app.js:618`); tapping the open tab scrolls to the top; `segmented` slides a thumb (`app.js:80`); the pace panel unfolds (`togglePace` `app.js:121`); sheets, title and pressed states are set up once (`app.js:711`).
- Accounts open in `#accountSheet` (`index.html:217`, `openAccount` `app.js:228`): balance by month and every entry with the balance after it. `showList` (`app.js:456`) fills `#listSheet` with expenses, money in, or accounts at a month end.

## Connected to

- **owns:** what is on screen
- **owned-by:** nothing; it calls every `lib/` module
- **joins:** [stored-backup](stored-backup.md), [offline-cache](offline-cache.md)
- **looks-like-but-is-not:** `python/app.py`, the Streamlit page ([python-version](python-version.md))

## If you change this

- **Hits:** a new or removed tab → `PAGES`, the nav in `index.html`, and the nav's 4-column grid (`style.css:108`); a new file → [offline-cache](offline-cache.md); a new outside request → blocked by the policy and against the [rules](../../../_meta/rules.md).
- **Does not hit:** `lib/` tests or the eval.

## Surfaces

| Surface | Role |
|---|---|
| the person, on iPhone or a browser | uses |

## See

- Source: `app.js`, `index.html`, `style.css`
