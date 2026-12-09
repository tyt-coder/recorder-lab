// Time phrases in a question ("last month", "in March", "past 30 days") turned into date ranges.
// Weeks start on Monday. A period never runs past today.
import {addDays,daysBetween,monthEnd,monthLabel,monthOf,monthStart,parts,shiftMonth,weekday} from './dates.js'
import {blank} from './match.js'

export const MONTHS = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec']
const MONTH_WORDS = '(january|february|march|april|may|june|july|august|september|sept|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|oct|nov|dec)'
export const monthIndex = word => MONTHS.indexOf(word.slice(0,3))
const NUMBERS = {a:1,an:1,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12}
export const number = word => NUMBERS[word] ?? Number(word)
const min = (a,b) => a < b ? a : b

export function month(m,today,label) {
  const current = monthOf(today)
  return {kind:'month',start:monthStart(m),end:min(monthEnd(m),today),
    label:label ?? (m === current ? 'this month' : m === shiftMonth(current,-1) ? 'last month' : monthLabel(m))}
}
const year = (y,today,label) => ({kind:'year',start:`${y}-01-01`,end:min(`${y}-12-31`,today),label:label ?? String(y)})
const monday = date => addDays(date,-((weekday(date)+6)%7))
// The latest such month that isn't after this one.
const recentMonth = (index,today) => { const [y,m] = parts(today); return `${index+1 > m ? y-1 : y}-${String(index+1).padStart(2,'0')}` }

// The period just before, for "compared with": the whole previous month, week or year, or the same
// number of days before a rolling range.
export function previous(p,today) {
  if (p.kind === 'month') return month(shiftMonth(monthOf(p.start),-1),today)
  if (p.kind === 'months') { const n = p.count; return {...p,start:monthStart(shiftMonth(monthOf(p.start),-n)),end:monthEnd(shiftMonth(monthOf(p.start),-1)),label:`the ${n} months before`} }
  if (p.kind === 'week') return {kind:'week',start:addDays(p.start,-7),end:addDays(p.start,-1),label:'the week before'}
  if (p.kind === 'year') return year(Number(p.start.slice(0,4))-1,today)
  const length = daysBetween(p.start,p.end)+1
  return {kind:'range',start:addDays(p.start,-length),end:addDays(p.start,-1),label:length === 1 ? 'the day before' : `the ${length} days before`}
}

// Finds every period in normalized text, in the order written. Returns them and the text without them.
export function findPeriods(text,today) {
  const found = [], current = monthOf(today)
  const rules = [
    [/ (?:last|past|previous) (\d+|a|an|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve) (day|week|month|year)s? /, m => {
      const n = number(m[1])
      if (m[2] === 'day' || m[2] === 'week') { const days = m[2] === 'day' ? n : 7*n; return {kind:'range',start:addDays(today,1-days),end:today,label:`the last ${days} days`} }
      if (m[2] === 'month') return {kind:'months',count:n,start:monthStart(shiftMonth(current,-n)),end:monthEnd(shiftMonth(current,-1)),label:`the last ${n} months`}
      const y = Number(today.slice(0,4)); return {kind:'years',start:`${y-n}-01-01`,end:`${y-1}-12-31`,label:`the last ${n} years`}
    }],
    [/ past week /, () => ({kind:'range',start:addDays(today,-6),end:today,label:'the last 7 days'})],
    [/ (?:this|current) week /, () => ({kind:'week',start:monday(today),end:today,label:'this week'})],
    [/ (?:last|previous) week /, () => ({kind:'week',start:addDays(monday(today),-7),end:addDays(monday(today),-1),label:'last week'})],
    [/ (?:so far )?(?:this|current) month(?: so far)? | month to date /, () => month(current,today)],
    [/ (?:last|previous) month /, () => month(shiftMonth(current,-1),today)],
    [/ (?:this|current) year | year to date | ytd /, () => year(today.slice(0,4),today,'this year')],
    [/ (?:last|previous) year /, () => year(Number(today.slice(0,4))-1,today,'last year')],
    [/ day before yesterday /, () => ({kind:'day',start:addDays(today,-2),end:addDays(today,-2),label:'the day before yesterday'})],
    [/ today /, () => ({kind:'day',start:today,end:today,label:'today'})],
    [/ yesterday /, () => ({kind:'day',start:addDays(today,-1),end:addDays(today,-1),label:'yesterday'})],
    [/ (?:all time|ever|overall|altogether) /, () => ({kind:'all',start:'1900-01-01',end:today,label:'all time'})],
    [new RegExp(` since (?:${MONTH_WORDS}(?: (20\\d\\d))?|(20\\d\\d)) `), m => {
      const start = m[3] ? `${m[3]}-01-01` : monthStart(m[2] ? `${m[2]}-${String(monthIndex(m[1])+1).padStart(2,'0')}` : recentMonth(monthIndex(m[1]),today))
      return {kind:'range',start,end:today,label:`since ${start === monthStart(monthOf(start)) && !m[3] ? monthLabel(monthOf(start)) : start.slice(0,4)}`}
    }],
    [new RegExp(` (in |for |during |of )?${MONTH_WORDS}(?: (20\\d\\d))? `), m => {
      if (m[2] === 'may' && !m[1] && !m[3]) return null
      return month(m[3] ? `${m[3]}-${String(monthIndex(m[2])+1).padStart(2,'0')}` : recentMonth(monthIndex(m[2]),today),today)
    }],
    [/ (20\d\d) /, m => year(Number(m[1]),today)]
  ]
  let rest = text
  for (const [pattern,make] of rules) {
    let m
    while ((m = pattern.exec(rest))) {
      const period = make(m)
      if (!period) break
      found.push({...period,at:m.index})
      // Keep the spaces around the match so neighbouring phrases still see word boundaries.
      rest = blank(rest,{index:m.index+1,0:m[0].slice(1,-1)})
    }
  }
  return {periods:found.sort((a,b)=>a.at-b.at).map(({at,...p})=>p),rest}
}
