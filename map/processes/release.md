---
type: process
status: verified
verified: 2026-12-09 @ v6
consumes: [../objects/app/offline-cache.md]
produces: []
description: ship a change - bump the cache, test, check in a browser, push main, confirm the live site serves it
---

# release

How a change reaches the live site and the installed copies on the person's phone.

## Input → Movement → Output

Input: a tested change on `main`. Movement: new cache name, tests and eval, a browser check, push.
Output: GitHub Pages serves it, and installed copies switch on their next launch after the new worker installs.

## Why this shape

Pages publishes whatever is on `main` within a minute, so the checks happen before the push. The cache
name is what makes installed copies notice the release at all.

## Steps

1. Bump `VERSION` and add a `RELEASES` entry in `lib/version.js`, set the same number in `cacheName` in `sw.js`, and add any new file to `assets` (`sw.js:2`, `sw.js:3`). `tests/version.test.js` checks all three.
2. Run `node --test` and `node eval/run.js`; all dev cases must pass.
3. Serve locally (`python3 -m http.server 8000`) and check the changed page on a phone-sized screen, light and dark, with the console clear.
4. Update the map cards the change touched, regenerate indexes, run `python3 -I map/_tools/links.py .`.
5. Commit with files staged by name, push `main`.
6. Wait until `https://tyt-coder.github.io/recorder-lab/sw.js` shows the new cache name, then check the live page.

## If you change this

- **Hits:** [offline-cache](../objects/app/offline-cache.md); the person's installed copy.
- **Does not hit:** Recorder, which releases on its own.

## Surfaces

| Surface | Role |
|---|---|
| GitHub Pages | publishes `main` |
| the person | closes and reopens Lab once to pick up a release |

## See

- Objects: [offline-cache](../objects/app/offline-cache.md)
- Source: `sw.js`
