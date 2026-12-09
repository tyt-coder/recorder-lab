---
type: object
cluster: app
universe: live
status: verified
verified: 2026-12-09 @ v7
entity: app.js
description: the single page - four tabs, sheets, state and rendering; draws and wires, holds no logic
---

# Page

The app shell: `index.html` (markup), `app.js` (state, drawing, wiring) and `style.css` (light and dark themes).

## Why this shape

All logic sits in `lib/` where it can be tested without a browser; the page only draws results and
passes clicks back. The Content Security Policy in the markup is what enforces "no network requests".

## Shape

- Content Security Policy: `connect-src 'self'` and no outside scripts. `index.html:13`
- Pages: welcome, then overview, explore, insights, ask, add, settings as `<section data-page>`. Settings opens from the gear in the header (`index.html:26`, `index.html:102`) and works before any backup is open. `index.html:36`-`index.html:132`
- Bottom tabs (four: Overview, Insights, Explore, Ask) `index.html:163`. Add has no tab: it opens from the data sheet's "Add expenses for Recorder" button `index.html:176`, which `openDataSheet` hides until a backup is open and labels with the drafts waiting `app.js:501`; sheets `#listSheet` (expenses behind a view) `index.html:196`, `#dataSheet` `index.html:170` and `#markSheet` `index.html:183`.
- `state` `app.js:19`; page titles `PAGES` `app.js:21`; `render()` `app.js:472`; `use(text)` loads a book `app.js:44`.
- Sections by page: Overview `app.js:55`, Explore `app.js:129`, Insights `app.js:336`, Settings `app.js:379`, Ask `app.js:402`, Add `app.js:425`. Overview's money sections: `moneyView` `app.js:78`.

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
