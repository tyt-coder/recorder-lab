# How to walk the map

Start at [AGENTS.md](AGENTS.md), open one shelf's `_index.md`, then one card. Never load a whole shelf:
the index line says enough to pick the card. Card types and fields: [_meta/schema.md](_meta/schema.md).

## Universes

| Universe | Here | Rule |
|---|---|---|
| live | the web app: `index.html`, `app.js`, `style.css`, `sw.js`, `lib/`, `tests/`, `eval/` | implement and cite against these |
| leftover | `python/`, the first Streamlit version | keep it working; touch only for that |
| ghost | none found at 377f2fa | |

## Trusting a card

- `verified` names the date and commit it was checked against. Newer commits may have moved the lines it cites:
  check `git log <commit>..HEAD -- <path>` for the cited files before relying on a line number.
- `stale` means the code changed after the card. The code wins; fix the card.
- **If you change this** is first-order only: what breaks or must change next, not the whole chain.

## Outside the tree

These point into the repo and break silently, since nothing inside names them:

- GitHub Pages serves the repo root at https://tyt-coder.github.io/recorder-lab/.
- Installed Home Screen copies keep the cached files until `sw.js` changes its cache name.
- Recorder (`tyt-coder/recorder`) owns the backup and CSV formats Lab reads and writes.

## Keeping it current

After changing code, update the cards that cite it (or set `status: stale`), then from the repo root run
`python3 -I map/_tools/index.py objects/data objects/parsers objects/explore objects/insights objects/app processes`
and `python3 -I map/_tools/links.py .`. Indexes are generated; never edit `_index.md` by hand.

The map follows the ICM method (Van Clief & McDermott, arXiv:2603.16021); `_tools/` and `_templates/`
come from the MIT-licensed icm-architect skill ([_tools/LICENSE](_tools/LICENSE)).
