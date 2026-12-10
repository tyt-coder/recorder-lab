---
type: object
cluster: app
universe: live
status: verified
verified: 2026-12-10 @ v11
entity: sw.js
description: the service worker's versioned cache of the app's own files, and the Home Screen manifest
---

# Offline cache

`sw.js` caches every app file on first visit so Lab works with no network; `manifest.webmanifest` makes it installable.

## Why this shape

An explicit file list and a versioned cache name make a release atomic: installed copies switch only
when the name changes, and the old cache is deleted then. Cache-first, same-origin only, so nothing
else is ever fetched.

## Shape

- `cacheName = 'recorder-lab-v11'`, always `'recorder-lab-v' + VERSION` from [version](version.md). `sw.js:2`
- `tests/version.test.js` fails if the name and `VERSION` disagree, or if any script a cached file imports is missing from `assets`.
- `assets`: every file the page loads, by path, including `chart.js` since v9 and `motion.js` since v10. `sw.js:3`
- `activate` deletes every other cache. `sw.js:10`
- `fetch`: same-origin GET, cache first. `sw.js:13`
- Registered by the page (`app.js:811`). Manifest: `start_url ./`, name "Recorder Lab", short name "Lab", icons 180, 512 and SVG. `manifest.webmanifest`

## Connected to

- **owns:** what an installed copy runs
- **owned-by:** the release process ([release](../../processes/release.md))
- **joins:** [page](page.md)
- **looks-like-but-is-not:** [stored-backup](stored-backup.md): this holds files, not data

## If you change this

- **Hits:** a new or renamed app file not in `assets` → missing offline; a release without a new `cacheName` → installed copies keep the old files; renaming any served path → the live site and installed copies.
- **Does not hit:** `eval/`, `tests/`, `map/`, `python/`: never cached.

## Surfaces

| Surface | Role |
|---|---|
| the browser | runs it |
| GitHub Pages | serves the files it lists |

## See

- Source: `sw.js`, `manifest.webmanifest`
