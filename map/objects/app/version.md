---
type: object
cluster: app
universe: live
status: verified
verified: 2026-12-10 @ v10
entity: lib/version.js
description: the running version and release history shown in Settings, tied to the service worker's cache name
---

# Version

`VERSION` and `RELEASES` in `lib/version.js`, shown on the Settings page.

## Why this shape

The person needs to know which release they are running, and installed copies update in the
background. The number comes from the cached code itself, so it is always the version actually
running; Settings compares it with the server's `sw.js` to see if a newer one exists.

## Shape

- `VERSION` and `RELEASES` (newest first, one entry per release). `lib/version.js:3`
- Settings: version, "Check for updates" (fetches `sw.js`, then `registration.update()`, then offers Reload), version history. `app.js:510`, `app.js:521`
- When a new service worker takes over an open page, a toast says to reload. `app.js:717`

## Connected to

- **owns:** the release number
- **joins:** [offline-cache](offline-cache.md) (cache name must equal `recorder-lab-v` + `VERSION`), [release](../../processes/release.md)

## If you change this

- **Hits:** `tests/version.test.js`; Settings.
- **Does not hit:** data.

## See

- Source: `lib/version.js`
