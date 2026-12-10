---
type: object
cluster: app
universe: live
status: verified
verified: 2026-12-10 @ v11
entity: motion.js
description: how the page moves - sheets that slide up and drag down, pages that slide over each other and swipe back from the left edge, charts that change shape, pressed states, the large title, Reduce Motion
---

# Motion

`motion.js`: everything that makes the lab move like an iPhone app instead of jumping like a web page.
It draws nothing and knows no data; `app.js` and [chart](chart.md) call it.

## Why this shape

A web page swaps content instantly; an iPhone app moves from one state to the next, so the eye can
follow what changed. Keeping the motion in one module gives every sheet, chart and control the same
curves and the same Reduce Motion rule, and keeps `app.js` about drawing and wiring. It uses only the
platform (Web Animations, CSS transitions, touch events), so it adds no dependency.

## Shape

- `play` runs a Web Animation; with Reduce Motion it keeps only the opacity, briefly. `motion.js:11`
- `enter` eases a page or block in, from the side it came from; `expand` / `collapse` unfold and fold a panel. `motion.js:21`, `motion.js:24`, `motion.js:29`
- `place(host, ...nodes)` puts a chart where one was and moves it from the old shape: bars by label,
  line points by label (new points start at their nearest neighbour), a first chart rises from its
  floor; `fresh` forgets a host's old chart. `motion.js:40`, `motion.js:50`
- `slide` moves a segmented control's thumb from the old choice to the new one. `motion.js:87`
- `sheets()` makes every `dialog.sheet` slide up over a fading backdrop and slide down to close (code,
  button, Escape, a tap above it), by wrapping its `showModal` and `close`. `motion.js:98`
- `draggable`: drag down from the top or the grabber; past a third of its height or a flick closes it,
  otherwise it springs back. `motion.js:128`
- `largeTitle` shrinks the header title as the page scrolls; `pressable` turns on iPhone's pressed
  state; `disclosures` eases `<details>` open. `motion.js:168`, `motion.js:281`, `motion.js:283`
- `stage(over, under, …)` puts two pages on screen at once for a back or forward move: the deeper page on top slides by the screen's width, the one beneath a third as far under a shade, each at its own scroll; the title crossfades and the large title's size follows. Only transforms and opacity change per frame. `motion.js:183`
- `settle` finishes a move still sliding before a new one starts, so a quick tap can't leave a page hidden. `motion.js:245`
- `edgeSwipe` follows a finger from the left edge and commits past 40% or on a flick; its scroll-blocking listener exists only during such a swipe, so ordinary scrolling never waits on it. `motion.js:251`
- The curves and pressed styles live in `style.css` (the v10 block, `style.css:282`); the stage's layers in the v11 block. `style.css:348`

## Connected to

- **owns:** how anything on the page moves
- **owned-by:** [page](page.md)
- **joins:** [chart](chart.md) (its `geometry`), [offline-cache](offline-cache.md) (it is in `assets`)
- **looks-like-but-is-not:** anything in `lib/`; nothing here changes a number

## If you change this

- **Hits:** every sheet, Overview chart, segmented control and page change; pages are `display: flow-root` so a pinned page sits exactly where it was; browser checks that read a
  sheet's `open` right after closing it (it stays open while it slides down, about 0.4 s).
- **Does not hit:** `lib/` tests or the eval.

## See

- Source: `motion.js`, `style.css`
