// Spending analysis over a book's expenses, one currency at a time. Every amount is integer minor
// units of `net`: the cost after any reimbursement received. Nothing here touches the page.
import {daysIn,monthKeys,monthOf,shiftMonth,dayNumber} from './dates.js'

export const spent = (expenses,currency) => expenses.filter(e=>e.currency === currency && e.net > 0)
export const inRange = (expenses,start,end) => expenses.filter(e=>e.date >= start && e.date <= end)
export const sum = rows => rows.reduce((n,e)=>n+e.net,0)
const day = date => Number(date.slice(8))

// The median of integers; an even count averages the middle two and drops any fraction.
export function median(values) {
  if (!values.length) return 0
  const s = [...values].sort((a,b)=>a-b), mid = s.length >> 1
  return s.length % 2 ? s[mid] : Math.trunc((s[mid-1]+s[mid])/2)
}
const exactMedian = values => { const s = [...values].sort((a,b)=>a-b), mid = s.length >> 1; return s.length % 2 ? s[mid] : (s[mid-1]+s[mid])/2 }

export function monthlyTotals(expenses,currency,months) {
  const totals = new Map()
  for (const e of spent(expenses,currency)) totals.set(monthOf(e.date),(totals.get(monthOf(e.date)) ?? 0)+e.net)
  return months.map(month=>({month,amount:totals.get(month) ?? 0}))
}

// Totals per category, payment type, account or name between two dates, largest first, with shares.
export function byGroup(expenses,currency,start,end,field = 'category') {
  const groups = new Map()
  for (const e of inRange(spent(expenses,currency),start,end)) {
    const key = e[field] ?? 'None', g = groups.get(key) ?? {group:key,amount:0,count:0}
    g.amount += e.net; g.count++; groups.set(key,g)
  }
  const rows = [...groups.values()].sort((a,b)=>b.amount-a.amount || a.group.localeCompare(b.group))
  const total = sum(rows.map(r=>({net:r.amount})))
  return rows.map(r=>({...r,share:total ? r.amount/total : 0}))
}

const history = (month,lookback) => monthKeys(shiftMonth(month,-lookback),shiftMonth(month,-1))

// Spent so far this month, plus what you usually spend in the rest of the month: the median, over
// the `lookback` months before, of spending after today's day of the month. The typical month is
// the median whole month, counting months with no spending as 0.
export function monthForecast(expenses,currency,today,lookback = 6) {
  const month = monthOf(today), past = history(month,lookback)
  const soFar = monthlyTotals(expenses,currency,[month])[0].amount
  const later = expenses.filter(e=>day(e.date) > day(today))
  return {month,soFar,day:day(today),days:daysIn(month),
    projected:soFar+median(monthlyTotals(later,currency,past).map(m=>m.amount)),
    typical:median(monthlyTotals(expenses,currency,past).map(m=>m.amount))}
}

// Groups well above their usual level this month. Usual is the median of the same dates (1st to
// today's date) in each of the `lookback` months before, so a half-finished month is judged fairly.
export function unusualGroups(expenses,currency,today,field = 'category',{lookback = 6,ratio = 1.3,minShare = 0.05} = {}) {
  const month = monthOf(today), past = history(month,lookback)
  const sameDays = spent(expenses,currency).filter(e=>day(e.date) <= day(today))
  const totals = new Map()
  for (const e of sameDays) {
    const key = (e[field] ?? 'None')+'\u0000'+monthOf(e.date)
    totals.set(key,(totals.get(key) ?? 0)+e.net)
  }
  const now = new Map()
  for (const e of sameDays) if (monthOf(e.date) === month) now.set(e[field] ?? 'None',(now.get(e[field] ?? 'None') ?? 0)+e.net)
  const total = [...now.values()].reduce((a,b)=>a+b,0), out = []
  for (const [group,amount] of now) {
    const usual = median(past.map(m=>totals.get(group+'\u0000'+m) ?? 0))
    if (total && amount/total >= minShare && amount >= ratio*usual) out.push({group,amount,usual,times:usual ? amount/usual : null})
  }
  return out.sort((a,b)=>b.amount-a.amount)
}

export const nameKey = name => name.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()

// Expenses that look weekly, monthly or yearly at a steady amount but aren't set up as recurring.
export function recurringCandidates(expenses,currency,knownNames = [],{minCount = 3,maxSpread = 0.15} = {}) {
  const known = new Set(knownNames.filter(Boolean).map(nameKey)), groups = new Map()
  for (const e of spent(expenses,currency)) {
    const key = nameKey(e.name)
    if (!known.has(key)) groups.set(key,[...(groups.get(key) ?? []),e])
  }
  const frequencies = [['Weekly',6,8],['Monthly',26,35],['Yearly',350,380]], out = []
  for (const rows of groups.values()) {
    if (rows.length < minCount) continue
    rows.sort((a,b)=>a.date.localeCompare(b.date))
    const gap = exactMedian(rows.slice(1).map((e,i)=>dayNumber(e.date)-dayNumber(rows[i].date)))
    const frequency = frequencies.find(([,low,high])=>gap >= low && gap <= high)?.[0]
    const typical = median(rows.map(e=>e.net))
    const spread = typical ? Math.max(...rows.map(e=>Math.abs(e.net-typical)))/typical : 1
    const last = rows.at(-1)
    if (frequency && spread <= maxSpread) out.push({name:last.name,frequency,count:rows.length,typical,last:last.date,category:last.category})
  }
  return out.sort((a,b)=>b.typical-a.typical)
}
