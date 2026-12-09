---
type: process
status: verified
verified: 2026-12-09 @ v5
consumes: [../objects/explore/view.md, ../objects/explore/fields.md, ../objects/data/book.md]
produces: []
description: each pick or tap in Explore makes a new view, pushes the old one for undo, and redraws
---

# build-a-view

Every choice in Explore makes a new spec, and the page redraws from it.

## Input → Movement → Output

Input: a picker change, a chart button, or a tap on a bar, point or row. Movement: build the new spec,
push the old one on the undo stack, run `explore()`. Output: the headline total, the chart and the filter chips.

## Why this shape

One path for every change (`change(spec)`) is what makes undo complete. Three writes bypass it on purpose
or by accident: a new file and Forget reset the view (`app.js:50`, `app.js:434`), and the currency menu
rewrites `spec.currency` directly (`app.js:438`). Undo keeps the currency now chosen: the menu is a page
setting, not part of a view (fixed in v5; it used to bring back the old currency).

## Steps

1. The pickers and sort button call `change` with a new spec (`app.js:445`-`app.js:454`); chart buttons and filter chips do the same from inside `exploreView`.
2. `change` pushes the old spec (keeping 50) and redraws (`app.js:139`).
3. `exploreView` fills the pickers, runs `explore()` and draws bars, columns, line, table or a number (`app.js:144`).
4. A tapped mark opens `#markSheet`; "Keep only" or "Leave this out" calls `addFilter` through `change` (`app.js:254`, `app.js:262`, `app.js:457`).
5. Undo pops the stack and keeps the current currency (`app.js:456`).

## If you change this

- **Hits:** undo, if anything else changes the spec without `change`; [view](../objects/explore/view.md) tests.
- **Does not hit:** other pages.

## Surfaces

| Surface | Role |
|---|---|
| the person | picks and taps |

## See

- Objects: [view](../objects/explore/view.md), [fields](../objects/explore/fields.md)
- Source: `app.js`, `lib/explore.js`
