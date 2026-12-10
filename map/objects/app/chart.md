---
type: object
cluster: app
universe: live
status: verified
verified: 2026-12-10 @ v10
entity: chart.js
description: the shared interactive chart outside Explore - a readout that follows touch, mouse and keys, a crosshair, a way into each point, and a table view
---

# Chart

`chart.js`: one function, `chart()`, that draws bars or a line for Overview, the pace panel, account
sheets and insight evidence, and makes every point readable and openable.

## Why this shape

A chart a person can only look at is a static card. One shared chart gives every one of them the same
touch behaviour, so learning it once works everywhere: touch or drag to read a point, tap the same point
again (or use the readout's button) to open what is behind it. Explore keeps its own drawing, which
already opens marks into its sheet.

## Shape

- `chart({type, points, format, summary, label, height, ref, band, likely, zero})`: points carry a label,
  a tick, a value, extra tips, and an optional `action` with its label. `chart.js:19`
- Bars start at zero; a line spans its own values (`zero` overrides). A dashed `ref` line (a typical
  pace), a shaded `band` (a likely range) and a dashed `likely` line serve the pace panel.
- The readout above the plot is the tooltip: the point's label, value and tips, and an Open button. `chart.js:67`
- A mouse opens on the first click; a finger reads first and opens on a second tap of the same point. `chart.js:102`
- Arrow keys, Home and End move along the points; Enter opens; Escape clears. `chart.js:103`
- Leaving the whole chart, not just the plot, clears the reading, so the Open button stays reachable. `chart.js:100`
- "Table" shows every point as a row, with its action as a button. `chart.js:111`
- The chart returns its `geometry` (each bar, line point and dot by label) so [motion](motion.md) can move a redrawn chart from its old shape; the crosshair and ring move by transform, so scrubbing glides. `chart.js:34`, `chart.js:86`

## Connected to

- **owns:** how a chart outside Explore reads out and opens its points
- **owned-by:** [page](page.md)
- **joins:** [motion](motion.md), [engine](../insights/engine.md) (an insight chart's `views`), [accounts](../data/accounts.md)
- **looks-like-but-is-not:** Explore's `frame` charts in `app.js`, which open a mark sheet instead

## If you change this

- **Hits:** every chart on Overview, Insights and the account sheet; `style.css` (`.viz-*`); [offline-cache](offline-cache.md) (it is in `assets`).
- **Does not hit:** `lib/` tests or the eval; it formats nothing itself (the caller passes `format`).

## See

- Source: `chart.js`
