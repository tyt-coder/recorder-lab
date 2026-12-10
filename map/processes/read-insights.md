---
type: process
cluster: insights
universe: live
status: verified
verified: 2026-12-09 @ v5
description: from an open book to Overview's forecast and cards, the Insights feed, and an insight opened in Explore
---

# Read insights

## Steps

1. Overview and Insights call `insights(book,currency,asOf)` each time they draw (`app.js:83`, `app.js:458`).
2. Overview shows spent so far, the likely month end with its range, and the typical month, or "Not enough history yet" (`app.js:81`).
3. The drivers card says what moved this month; "Worth a look" shows the top 3 alerts by money a month.
4. Insights lists every alert, then facts, then detectors waiting for more history (`app.js:457`). Chips filter by kind, a switch sorts by money or newest, and the sensitivity control (with each level's count) reruns the detectors.
4a. Each evidence chart reads out its points; a second tap opens that point's own view (`insightCard` `app.js:478`).
5. "Explore the data" applies the insight's `view` over a fresh spec and opens Explore; Undo goes back (`app.js:490`).

## Hits / Does not hit

- **Hits:** [engine](../objects/insights/engine.md), [view](../objects/explore/view.md), [page](../objects/app/page.md).
- **Does not hit:** storage; nothing leaves the browser.
