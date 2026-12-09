---
type: object
cluster: app
universe: leftover
status: verified
verified: 2026-12-09 @ 377f2fa
entity: python/app.py
description: leftover - the first version, a Streamlit dashboard run on a laptop; kept working, gets no features
---

# Python version

Lab's first version: a Streamlit dashboard (`python/app.py`) over its own pandas reader of the same backup.

## Why this shape

It came first and still works on a laptop, so it is kept rather than deleted; new work goes to the web
app so there is one main path.

## Shape

- `python/app.py`: the Streamlit page; run with `streamlit run app.py`.
- `python/recorder_lab/load.py`: its own reader, `SUPPORTED_VERSION = 14`. `python/recorder_lab/load.py:12`
- `analysis.py`, `currencies.py`, `sample.py`: Python copies of spending, money and sample logic.
- 8 pytest tests in `python/tests/test_lab.py`; dependencies in `python/requirements.txt`.

## Connected to

- **owns:** nothing the web app uses
- **owned-by:** Recorder's backup format
- **joins:** none in the web app
- **looks-like-but-is-not:** [book](../data/book.md), [spending](../data/spending.md), [money](../data/money.md), [sample](../data/sample.md): same ideas, separate code

## If you change this

- **Hits:** only `python/`. A Recorder backup version bump breaks it as well as the web app.
- **Does not hit:** the web app, its tests or its eval.

## Surfaces

| Surface | Role |
|---|---|
| a person running it on a laptop | uses |

## See

- Source: `python/app.py`
