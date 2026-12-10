# Recorder Lab

A web app, static files on GitHub Pages and installable on iPhone, that explores a Recorder JSON backup
inside the browser. Companion to Recorder (`tyt-coder/recorder`). The user's data never leaves the device.

Before changing anything, read the rules: [_meta/rules.md](_meta/rules.md).

## Where things live

| Path | What it holds |
|---|---|
| `index.html`, `app.js`, `chart.js`, `motion.js`, `style.css` | the page: markup, drawing and wiring, no logic (`chart.js` is the shared interactive chart; `motion.js` is how it moves) |
| `lib/` | pure logic, one module per noun, all tested |
| `tests/` | unit tests and the dev eval gate |
| `eval/` | labelled cases for Ask and Add, and the scorer |
| `sw.js`, `manifest.webmanifest`, `icon*` | offline cache and Home Screen install |
| `python/` | leftover: the first Streamlit version; keep it working, add nothing |
| [map/](map/AGENTS.md) | the system map: what each part is and what a change hits |

The app's files stay at these paths: the live site, the offline cache list and installed copies depend on them.

## Route by task

| If you are | Open | Stop at |
|---|---|---|
| finding out what something is | [map/AGENTS.md](map/AGENTS.md) | the card |
| about to change code | [map/effects/CONTEXT.md](map/effects/CONTEXT.md) | every card it lists |
| changing how Ask or Add reads text | [change-a-parser](map/processes/change-a-parser.md) | dev eval all right |
| shipping a change | [release](map/processes/release.md) | the live site serves it |
| asked for status | `git log`, `node --test`, `node eval/run.js` | report what they say |

## Commands (from the repo root)

- Run: `python3 -m http.server 8000`, then open http://localhost:8000
- Test: `node --test`
- Eval: `node eval/run.js` (add `--json` for machine-readable output)
- Map links: `python3 -I map/_tools/links.py .`
- Map indexes: `python3 -I map/_tools/index.py objects/data objects/parsers objects/explore objects/insights objects/app processes`
