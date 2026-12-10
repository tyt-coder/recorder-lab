// Accounts, net worth, cash flow and investments, following Recorder's own rules (its
// src/lib/accounts.js): an expense on an account takes its amount and gives back any reimbursement
// received; money in adds; a transfer moves `amount` out and `received` in; a balance fix adds its
// amount, and on an investment account it is a change in market value. Archived accounts are left
// out of totals, as on Recorder's Accounts tab. One currency at a time, integer minor units.
import {addDays,monthEnd,monthKeys,monthOf,shiftMonth} from './dates.js'

const live = (book,currency) => book.accounts.filter(a=>!a.archived && a.currency === currency)

// Every dated change to an account's balance: [date, accountId, amount, kind, record].
function changes(book) {
  const out = []
  for (const x of book.adjustments) out.push([x.date,x.accountId,x.amount,'adjustment',x])
  for (const e of book.expenses) if (e.accountId) out.push([e.date,e.accountId,e.received-e.amount,'expense',e])
  for (const d of book.deposits) out.push([d.date,d.accountId,d.amount,'deposit',d])
  for (const t of book.transfers) out.push([t.date,t.fromId,-t.amount,'transfer',t],[t.date,t.toId,t.received,'transfer',t])
  return out.sort((a,b)=>a[0].localeCompare(b[0]))
}

// Balance of every account at the end of `date` (all of time when no date is given).
export function balances(book,date = '9999-12-31') {
  const totals = new Map(book.accounts.map(a=>[a.id,a.opening]))
  for (const [d,id,amount] of changes(book)) if (d <= date && totals.has(id)) totals.set(id,totals.get(id)+amount)
  return totals
}

// Cash (every account that isn't an investment; credit cards count negative), investments and net worth.
export function netWorth(book,currency,date) {
  const totals = balances(book,date), result = {cash:0,investments:0,net:0,accounts:[]}
  for (const a of live(book,currency)) {
    const value = totals.get(a.id)
    result[a.type === 'investment' ? 'investments' : 'cash'] += value; result.net += value
    result.accounts.push({...a,value})
  }
  return result
}

// Net worth at the end of each month. Accounts don't record when they were opened, so opening
// balances count from the start, as in Recorder.
export const netWorthSeries = (book,currency,months) => months.map(month=>({month,...netWorth(book,currency,monthEnd(month))}))

// The first month with any record in this currency: spending, money in, or an account entry.
export function firstMonth(book,currency,fallback) {
  const ids = new Set(book.accounts.filter(a=>a.currency === currency).map(a=>a.id))
  const dates = [...book.expenses.filter(e=>e.currency === currency).map(e=>e.date),
    ...changes(book).filter(([,id])=>ids.has(id)).map(([d])=>d)]
  const first = dates.reduce((m,d)=>d < m ? d : m,fallback+'-31')
  return monthOf(first) < fallback ? monthOf(first) : fallback
}

// Money in (Recorder's "Money in") against spending (net of reimbursements), month by month.
// Transfers between your own accounts are neither. Savings rate = saved / money in.
export function cashFlow(book,currency,months) {
  const income = new Map(), spent = new Map(), add = (map,date,n) => map.set(monthOf(date),(map.get(monthOf(date)) ?? 0)+n)
  for (const d of book.deposits) if (d.currency === currency) add(income,d.date,d.amount)
  for (const e of book.expenses) if (e.currency === currency && e.net > 0) add(spent,e.date,e.net)
  return months.map(month=>{
    const moneyIn = income.get(month) ?? 0, out = spent.get(month) ?? 0, saved = moneyIn-out
    return {month,in:moneyIn,out,saved,rate:moneyIn ? saved/moneyIn : null}
  })
}

// Savings over the last `count` complete months (a year by default; Infinity for all of them),
// from the first month on record.
export function savings(book,currency,today,count = 12) {
  const last = shiftMonth(monthOf(today),-1), first = firstMonth(book,currency,monthOf(today))
  const from = Number.isFinite(count) ? shiftMonth(last,-(count-1)) : first
  const months = monthKeys(first > from ? first : from,last).filter(m=>m >= first)
  const flow = cashFlow(book,currency,months.length ? months : [])
  const moneyIn = flow.reduce((n,m)=>n+m.in,0), out = flow.reduce((n,m)=>n+m.out,0)
  return {months:flow,in:moneyIn,out,saved:moneyIn-out,rate:moneyIn ? (moneyIn-out)/moneyIn : null}
}

// Why net worth moved between the end of `start` and the end of `end`: each part is a sum of
// balance changes on the accounts in the total, so the parts add up to the change exactly.
export function netWorthChange(book,currency,start,end) {
  const ids = new Map(live(book,currency).map(a=>[a.id,a]))
  const parts = {moneyIn:0,spending:0,market:0,fixes:0,transfers:0}
  for (const [date,id,amount,kind] of changes(book)) {
    if (date <= start || date > end || !ids.has(id)) continue
    const key = kind === 'deposit' ? 'moneyIn' : kind === 'expense' ? 'spending' : kind === 'transfer' ? 'transfers'
      : ids.get(id).type === 'investment' ? 'market' : 'fixes'
    parts[key] += amount
  }
  const from = netWorth(book,currency,start).net, to = netWorth(book,currency,end).net
  // Spending with no account (cash not tracked as an account, for example) isn't in net worth.
  const unlinked = book.expenses.filter(e=>e.currency === currency && !e.accountId && e.date > start && e.date <= end).reduce((n,e)=>n+e.net,0)
  return {from,to,change:to-from,parts,unlinked}
}

// Each investment account: value, invested, gain (the sum of its value updates, as in Recorder),
// percent, the last update, and whether an update is due by its reminder setting.
export function investments(book,currency,today) {
  const totals = balances(book,today)
  return live(book,currency).filter(a=>a.type === 'investment').map(a=>{
    const updates = book.adjustments.filter(x=>x.accountId === a.id && x.date <= today)
    const value = totals.get(a.id), gain = updates.reduce((n,x)=>n+x.amount,0), invested = value-gain
    const latest = updates.reduce((best,x)=>!best || x.date+x.time > best.date+best.time ? x : best,null)
    const yearGain = updates.filter(x=>x.date > addDays(today,-365)).reduce((n,x)=>n+x.amount,0)
    const due = a.updateEvery !== 0 && (!latest || (Date.parse(today)-Date.parse(latest.date))/864e5 >= a.updateEvery)
    return {id:a.id,name:a.name,value,invested,gain,yearGain,percent:invested > 0 ? gain/invested*100 : null,updated:latest?.date ?? null,due}
  })
}

// One account's history to `today`: each entry with what it was and the balance after it, newest
// first, plus its balance at the end of each month. Same rules as the totals above.
export function accountHistory(book,id,today,months = []) {
  const account = book.accounts.find(a=>a.id === id)
  if (!account) return null
  let balance = account.opening
  const entries = []
  for (const [date,at,amount,kind,r] of changes(book)) {
    if (at !== id || date > today) continue
    balance += amount
    const label = kind === 'expense' ? r.name : kind === 'deposit' ? r.source || 'Money in'
      : kind === 'transfer' ? (r.fromId === id ? 'To '+(r.to ?? 'another account') : 'From '+(r.from ?? 'another account'))
      : account.type === 'investment' ? 'Value update' : 'Balance fix'
    entries.push({date,time:r.time ?? '',kind,label,category:kind === 'expense' ? r.category : null,amount,balance})
  }
  const totals = months.map(month=>({month,balance:balances(book,monthEnd(month)).get(id)}))
  return {account,balance,entries:entries.reverse(),months:totals}
}
