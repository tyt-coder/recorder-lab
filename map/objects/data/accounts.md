---
type: object
cluster: data
universe: live
status: verified
verified: 2026-12-09 @ v6
entity: lib/accounts.js
description: balances, net worth, cash flow, savings and investments, computed by Recorder's own rules and cross-checked against its code
---

# Accounts

The side of money that isn't spending: what came in, what you kept, and what you own.

## Why this shape

A net worth that differs from Recorder's Accounts tab would be distrusted at once, so the rules are
Recorder's (its `src/lib/accounts.js`): an expense on an account takes its amount and gives back any
reimbursement; a transfer moves `amount` out and `received` in; a balance fix adds its amount and, on an
investment account, is a change in market value. Archived accounts stay out of totals. At v6 a scratch
check matched Recorder's `balances`, `netWorth`, `investmentPerformance` and `netWorthSeries` exactly
on two sample seeds with a reimbursement, an archived account and a cross-currency transfer added.

## Shape

- `balances(book,date)`: every account at the end of a date. `lib/accounts.js:21`
- `netWorth(book,currency,date)`: cash (credit cards negative), investments, net. `lib/accounts.js:28`
- `netWorthSeries`: month ends; opening balances count from the start, as in Recorder. `lib/accounts.js:40`
- `cashFlow` and `savings`: money in (deposits) against spending (`net`), per month and over the last year's complete months; transfers are neither. `lib/accounts.js:53`, `lib/accounts.js:65`. `savings` takes a number of months (12 by default, `Infinity` for all) for the Overview's range chips.
- `netWorthChange(book,currency,start,end)`: parts (money in, spending from accounts, market, fixes, transfers across currencies) that add up exactly, plus spending with no account, which isn't in net worth. `lib/accounts.js:76`
- `investments(book,currency,today)`: value, invested, gain, percent, last update, due. `lib/accounts.js:93`
- `accountHistory(book,id,today,months)`: one account's entries newest first, each with the balance after it, and its month-end balances; the latest balance equals `balances` (tested). `lib/accounts.js:107`

## Connected to

- **owns:** what "net worth", "kept" and "investment gain" mean in Lab
- **owned-by:** [book](book.md) (needs its account ids)
- **joins:** [engine](../insights/engine.md) (money facts), [page](../app/page.md) (Overview's money sections)
- **looks-like-but-is-not:** [spending](spending.md): spending counts every expense; net worth counts only what touched an account

## If you change this

- **Hits:** Overview's Money in and out and Net worth sections, the savings and net worth insights, `tests/accounts.test.js`.
- **Does not hit:** Explore, Ask, Add; the spending numbers.

## Surfaces

| Surface | Role |
|---|---|
| `app.js` Overview | read (`app.js:149`) |
| `lib/insights.js` | read |

## See

- Source: `lib/accounts.js`
