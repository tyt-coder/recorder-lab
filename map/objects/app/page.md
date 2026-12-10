---
type: object
cluster: app
universe: live
status: verified
verified: 2026-12-10 @ v11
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
- Pages: welcome, then overview, explore, insights, ask, add, settings as `<section data-page>`. Settings opens from the gear in the header (`index.html:27`, `index.html:116`) and works before any backup is open. `index.html:37`-`index.html:146`
- Bottom tabs (four: Overview, Insights, Explore, Ask) `index.html:177`. Add has no tab: it opens from the data sheet's "Add expenses for Recorder" button `index.html:190`, which `openDataSheet` hides until a backup is open and labels with the drafts waiting `app.js:741`; sheets `#listSheet` (expenses, money in or accounts) `index.html:210`, `#dataSheet` `index.html:184` and `#markSheet` `index.html:197`.
- `state` `app.js:21`, with the Overview's choices (`ov`: pace open, ranges, series), the insight filter and the sensitivity; page titles `PAGES` `app.js:24`; `render()` `app.js:711` (drawing in `draw` `app.js:712`); `use(text)` loads a book `app.js:50`.
- Sections by page: Overview `app.js:61`, Explore `app.js:255`, Insights `app.js:467`, Settings `app.js:509`, Ask `app.js:532`, Add `app.js:567`.
- Overview: a month stepper (`index.html:50`, `stepMonth` `app.js:126`) sets the as-of date; tiles are buttons (`tile` `app.js:70`): doors into Explore, the pace panel (`paceView` `app.js:134`, `index.html:56`), or switches for the money in and net worth charts (`flowView` `app.js:174`, `worthView` `app.js:192`); range chips 6M, 12M, All on each chart.
- Since v10 the page moves: `go` changes page, keeps each page's scroll and eases it in (`app.js:628`); tapping the open tab scrolls to the top; `segmented` slides a thumb (`app.js:80`); the pace panel unfolds (`togglePace` `app.js:121`); sheets, title and pressed states are set up once (`app.js:801`).
- Since v11 every move between pages is a step in the browser's history: `go` pushes it (`app.js:628`), `popstate` arrives at one from Back, Forward, the back button or a swipe (`app.js:652`). A step stores only the page, its scroll and where it came from; an Explore view stays in memory (`trail`). Steps into something deeper (Explore from a chart, Settings, Add, all insights) slide over the page they came from and show the back button (`index.html:23`, `showBack` `app.js:705`); tab steps don't show it. The page beneath is drawn ahead of time (`drawBack` `app.js:682`) and the left-edge swipe drives the [motion](motion.md) stage (`app.js:690`).
- Accounts open in `#accountSheet` (`index.html:218`, `openAccount` `app.js:228`): balance by month and every entry with the balance after it. `showList` (`app.js:456`) fills `#listSheet` with expenses, money in, or accounts at a month end.

## Connected to

- **owns:** what is on screen
- **owned-by:** nothing; it calls every `lib/` module
- **joins:** [stored-backup](stored-backup.md), [offline-cache](offline-cache.md)
- **looks-like-but-is-not:** `python/app.py`, the Streamlit page ([python-version](python-version.md))

## If you change this

- **Hits:** a new or removed tab → `PAGES`, the nav in `index.html`, and the nav's 4-column grid (`style.css:108`); the header and nav sit above pages on stage (z-index 4); a new file → [offline-cache](offline-cache.md); a new outside request → blocked by the policy and against the [rules](../../../_meta/rules.md).
- **Does not hit:** `lib/` tests or the eval.

## Surfaces

| Surface | Role |
|---|---|
| the person, on iPhone or a browser | uses |

## See

- Source: `app.js`, `index.html`, `style.css`
