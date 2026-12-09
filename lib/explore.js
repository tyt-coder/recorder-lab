// Explore: build a view of spending from fields, like a pivot table. A view (spec) names a row
// dimension, a measure, a period, filters and a chart; explore() turns it into rows to draw.
// One currency at a time, integer minor units of `net`. Pure functions, no page access.
import {nameKey,spent} from './analysis.js'
import {addDays,dayNumber,fromDay,monthKeys,monthLabel,monthOf,rangeLabel,shortDate,weekday} from './dates.js'
import {normalize} from './match.js'
import {findPeriods} from './periods.js'

const WEEKDAYS = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun']
const monday = date => addDays(date,-((weekday(date)+6)%7))
const NO_TIME = 'none'

// kind: 'group' (names, sorted by value), 'time' (a calendar series, gaps filled with zero) or
// 'cycle' (a fixed set of slots, like weekdays, always in order).
export const DIMENSIONS = {
  category:{label:'Category',kind:'group',key:e=>e.category,name:e=>e.category},
  payment:{label:'Payment',kind:'group',key:e=>e.payment ?? '',name:e=>e.payment ?? 'None'},
  account:{label:'Account',kind:'group',key:e=>e.account ?? '',name:e=>e.account ?? 'None'},
  name:{label:'Name',kind:'group',key:e=>nameKey(e.name),name:e=>e.name},
  year:{label:'Year',kind:'time',key:e=>e.date.slice(0,4),name:key=>key},
  month:{label:'Month',kind:'time',key:e=>monthOf(e.date),name:monthLabel},
  week:{label:'Week',kind:'time',key:e=>monday(e.date),name:key=>'Week of '+shortDate(key)},
  day:{label:'Day',kind:'time',key:e=>e.date,name:key=>shortDate(key)},
  weekday:{label:'Weekday',kind:'cycle',key:e=>String((weekday(e.date)+6)%7),name:key=>WEEKDAYS[key]},
  hour:{label:'Hour',kind:'cycle',key:e=>e.time ? e.time.slice(0,2) : NO_TIME,name:key=>key === NO_TIME ? 'No time' : key+':00'}
}
// A label for a key. Group names come from a record, as the key may be normalized.
const labelFor = (dim,key,record) => DIMENSIONS[dim].kind === 'group' ? DIMENSIONS[dim].name(record) : DIMENSIONS[dim].name(key)

export const MEASURES = {
  spent:{label:'Spent',money:true,share:true,value:(sum,count)=>sum},
  count:{label:'Count',money:false,share:true,value:(sum,count)=>count},
  average:{label:'Average',money:true,share:false,value:(sum,count)=>count ? Math.round(sum/count) : 0}
}

export const PERIODS = ['this month','last month','last 3 months','last 12 months','this year','last year','all time']
const FIRST = '1900-01-01'

// A preset phrase (read like a question's time words) or {start,end} chosen by hand.
export function resolvePeriod(period,today) {
  if (typeof period === 'object' && period) {
    const [start,end] = period.start <= period.end ? [period.start,period.end] : [period.end,period.start]
    return {start,end,label:rangeLabel(start,end)}
  }
  const [found] = findPeriods(normalize(period),today).periods
  if (!found) throw new Error('Unknown period: '+period)
  return {start:found.start,end:found.end,label:found.label}
}

export function defaultSpec(currency) {
  return {currency,rows:'category',measure:'spent',period:'this month',filters:[],sort:null,chart:null}
}

// Charts that suit the view; the first is the default.
export function chartsFor(spec) {
  if (!spec.rows) return ['number']
  const kind = DIMENSIONS[spec.rows].kind
  return kind === 'time' ? ['line','columns','table'] : kind === 'cycle' ? ['columns','table'] : ['bars','table']
}
export const chartOf = spec => chartsFor(spec).includes(spec.chart) ? spec.chart : chartsFor(spec)[0]
// Groups sort by value, largest first; time and cycles keep their order. Either can be switched.
export const sortOf = spec => spec.sort ?? (spec.rows && DIMENSIONS[spec.rows].kind === 'group' ? 'value' : 'natural')

const passes = (e,filters) => filters.every(f=>{
  const hit = f.items.some(i=>i.key === DIMENSIONS[f.dim].key(e))
  return f.exclude ? !hit : hit
})

// Every slot a time or cycle dimension should show, so empty months or weekdays read as zero.
function slots(dim,from,to,present) {
  if (dim === 'weekday') return ['0','1','2','3','4','5','6']
  if (dim === 'hour') return [...Array.from({length:24},(_,h)=>String(h).padStart(2,'0')),...(present.has(NO_TIME) ? [NO_TIME] : [])]
  if (from > to) return []
  if (dim === 'year') { const out = []; for (let y = Number(from.slice(0,4)); y <= Number(to.slice(0,4)); y++) out.push(String(y)); return out }
  if (dim === 'month') return monthKeys(monthOf(from),monthOf(to))
  const step = dim === 'week' ? 7 : 1, out = []
  for (let d = dayNumber(dim === 'week' ? monday(from) : from); d <= dayNumber(to); d += step) out.push(fromDay(d))
  return out
}

// The rows of a view: [{key,label,sum,count,value,share}], plus the total and the period.
export function explore(book,spec,today) {
  const all = spent(book.expenses,spec.currency)
  const first = all.reduce((m,e)=>e.date < m ? e.date : m,today)
  // "All time" starts at the first spending in this currency, not at the placeholder in 1900.
  let period = resolvePeriod(spec.period,today)
  if (period.start === FIRST) period = {...period,start:first < period.end ? first : period.end}
  const records = all.filter(e=>e.date >= period.start && e.date <= period.end && passes(e,spec.filters))
  const measure = MEASURES[spec.measure]
  const sum = records.reduce((n,e)=>n+e.net,0)
  const total = {sum,count:records.length,value:measure.value(sum,records.length)}
  if (!spec.rows) return {period,total,rows:[]}

  const dim = DIMENSIONS[spec.rows], groups = new Map()
  for (const e of records) {
    const key = dim.key(e), g = groups.get(key) ?? {key,label:labelFor(spec.rows,key,e),sum:0,count:0}
    g.sum += e.net; g.count++; groups.set(key,g)
  }
  if (dim.kind !== 'group') {
    // A series starts at the period's start, or at the first spending in this currency if later.
    const from = period.start < first ? first : period.start
    const to = period.end > today ? today : period.end
    for (const key of slots(spec.rows,from,to,groups))
      if (!groups.has(key) && !spec.filters.some(f=>f.dim === spec.rows)) groups.set(key,{key,label:labelFor(spec.rows,key),sum:0,count:0})
  }
  let rows = [...groups.values()].map(g=>{
    const value = measure.value(g.sum,g.count)
    return {...g,value,share:measure.share && total.value ? value/total.value : null}
  })
  const order = dim.kind === 'group' ? (a,b)=>a.label.localeCompare(b.label) : (a,b)=>a.key < b.key ? -1 : a.key > b.key ? 1 : 0
  rows.sort(sortOf(spec) === 'value' ? (a,b)=>b.value-a.value || order(a,b) : order)
  return {period,total,rows}
}

// "Keep only" replaces any filter on that field; "Exclude" adds to an exclusion, or takes the item
// out of a keep-only list. Returns a new spec.
export function addFilter(spec,dim,item,exclude) {
  const others = spec.filters.filter(f=>f.dim !== dim), current = spec.filters.find(f=>f.dim === dim)
  let next
  if (!exclude) next = {dim,exclude:false,items:[item]}
  else if (current && !current.exclude) {
    const items = current.items.filter(i=>i.key !== item.key)
    next = items.length ? {...current,items} : null
  } else next = {dim,exclude:true,items:[...(current?.items ?? []).filter(i=>i.key !== item.key),item]}
  return {...spec,filters:next ? [...others,next] : others}
}
export const removeFilter = (spec,index) => ({...spec,filters:spec.filters.filter((_,i)=>i !== index)})

// A short description of a filter, for its chip: "Category: Food & drink", "Not Payment: Cash, E-wallet".
export const filterLabel = f => `${f.exclude ? 'Not ' : ''}${DIMENSIONS[f.dim].label}: ${f.items.map(i=>i.label).join(', ')}`
