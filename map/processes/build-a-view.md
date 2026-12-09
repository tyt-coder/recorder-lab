---
type: process
status: verified
verified: 2026-12-09 @ 377f2fa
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
or by accident: a new file and Forget reset the view (`app.js:47`, `app.js:334`), and the currency menu
rewrites `spec.currency` directly (`app.js:338`). Known gap at 377f2fa: Undo after a currency change brings
back a view in the old currency while the menu still shows the new one.

## Steps

1. The pickers and sort button call `change` with a new spec (`app.js:340`-`app.js:349`); chart buttons and filter chips do the same from inside `exploreView`.
2. `change` pushes the old spec (keeping 50) and redraws (`app.js:95`).
3. `exploreView` fills the pickers, runs `explore()` and draws bars, columns, line, table or a number (`app.js:100`).
4. A tapped mark opens `#markSheet`; "Keep only" or "Leave this out" calls `addFilter` through `change` (`app.js:210`, `app.js:218`, `app.js:351`).
5. Undo pops the stack (`app.js:350`).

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
