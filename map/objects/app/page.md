---
type: object
cluster: app
universe: live
status: verified
verified: 2026-12-09 @ 377f2fa
entity: app.js
description: the single page - five tabs, sheets, state and rendering; draws and wires, holds no logic
---

# Page

The app shell: `index.html` (markup), `app.js` (state, drawing, wiring) and `style.css` (light and dark themes).

## Why this shape

All logic sits in `lib/` where it can be tested without a browser; the page only draws results and
passes clicks back. The Content Security Policy in the markup is what enforces "no network requests".

## Shape

- Content Security Policy: `connect-src 'self'` and no outside scripts. `index.html:13`
- Pages: welcome, then overview, explore, insights, ask, add as `<section data-page>`. `index.html:33`-`index.html:91`
- Bottom tabs (five) `index.html:122`; sheets `#dataSheet` `index.html:129` and `#markSheet` `index.html:141`.
- `state` `app.js:16`; page titles `PAGES` `app.js:18`; `render()` `app.js:304`; `use(text)` loads a book `app.js:41`.
- Sections by page: Overview `app.js:52`, Explore `app.js:85`, Insights `app.js:223`, Ask `app.js:235`, Add `app.js:257`.

## Connected to

- **owns:** what is on screen
- **owned-by:** nothing; it calls every `lib/` module
- **joins:** [stored-backup](stored-backup.md), [offline-cache](offline-cache.md)
- **looks-like-but-is-not:** `python/app.py`, the Streamlit page ([python-version](python-version.md))

## If you change this

- **Hits:** a new or removed tab → `PAGES`, the nav in `index.html`, and the nav's 5-column grid (`style.css:105`); a new file → [offline-cache](offline-cache.md); a new outside request → blocked by the policy and against the [rules](../../../_meta/rules.md).
- **Does not hit:** `lib/` tests or the eval.

## Surfaces

| Surface | Role |
|---|---|
| the person, on iPhone or a browser | uses |

## See

- Source: `app.js`, `index.html`, `style.css`
