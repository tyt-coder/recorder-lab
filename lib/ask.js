// "Ask your money" without AI: a question is matched against fixed kinds of question, using the
// user's own names and plain time phrases. When a question doesn't fit, it says so instead of guessing.
import {byGroup,inRange,median,monthlyTotals,spent,sum} from './analysis.js'
import {daysBetween,monthEnd,monthKeys,monthLabel,monthOf,monthStart,rangeLabel,shiftMonth} from './dates.js'
import {format,symbol} from './money.js'
import {findNames,normalize} from './match.js'
import {findPeriods,number,previous} from './periods.js'

export const EXAMPLES = ['How much did I spend on food last month?','Food this month vs last month','Top 5 categories in March',
  'Biggest expenses this week','Average monthly transport','How many times Starbucks this year?','Grab vs Fuel past 30 days']
const KINDS = ['category','payment','account','name']
const has = (text,pattern) => pattern.test(text)

const refuse = reason => ({ok:false,reason})
const OFF_TOPIC = / (came in|comes in|coming in|received|receive|income|earn|earned|earning|earnings|salary|money in|deposit|deposits|net worth|balance|balances|invest|invested|investment|investments|budget|budgets|save|saved|saving|savings|transfer|transfers) /
const COMPARE = / (vs|versus|compare|compared|comparing|than) /
const BIGGEST = / (biggest|largest|most expensive|top \d+|top|highest|priciest) (expense|expenses|purchase|purchases|spend|spends|transaction|transactions|item|items|buy|buys|thing|things) | most expensive /
const COUNT = / (how many|how often|number of|count) /
const AVERAGE = / (average|avg|typical|typically|usually|normally|per (day|week|month)|a (day|week|month)|each (day|week|month)|daily|weekly|monthly) /
const TOP = / (top|most|biggest|largest|breakdown|split|by category|by payment|by account|where) /
const TOTAL = / (how much|total|spent|spend|spending|cost|costs|paid|pay|sum) /
// Words a question can leave over without changing its meaning.
const FILLER = new Set('than vs versus more less the my a an all each every it its that this those them me i we us you on at for from with in by about to of and or is was were are be been did do does have has had what whats how much many when where which who time times money spending spend spent total so far please show tell give list'.split(' '))

export function parseQuestion(text,book,vocab,today,currency) {
  let t = normalize(text)
  if (!t.trim()) return refuse('Type a question about your spending.')
  // A currency code or symbol picks the currency; it isn't a name.
  for (const code of book.currencies) for (const word of [code.toLowerCase(),normalize(symbol(code)).trim()])
    if (word && t.includes(' '+word+' ')) { currency = code; t = t.replace(' '+word+' ',' '.padEnd(word.length+2)) }
  const names = findNames(t,vocab)
  const {periods,rest} = findPeriods(names.rest,today)
  if (has(rest,OFF_TOPIC)) return refuse('I only answer questions about spending for now, not money in, balances, savings or transfers.')

  const intent = has(rest,COMPARE) ? 'compare' : has(rest,BIGGEST) ? 'biggest' : has(rest,COUNT) ? 'count'
    : has(rest,AVERAGE) ? 'average' : has(rest,TOP) ? 'top' : has(rest,TOTAL) || names.found.length || periods.length ? 'total' : null
  // A word after "on", "at" or "for" that isn't one of the user's names is probably a name the
  // backup doesn't have: say so rather than answer for everything.
  if (has(rest,/ (weekend|weekends|weekday|weekdays) /)) return refuse("I can't pick out weekends or weekdays yet.")
  const words = rest.trim().split(/ +/), at = words.findIndex(w=>/^(on|at|for|from|with|in|by|about)$/.test(w))
  const unknown = at >= 0 ? words.slice(at+1).find(w=>!FILLER.has(w)) : null
  if (unknown && /^\p{L}/u.test(unknown) && !/^(average|avg|categor|payment|account|method|merchant|shop|store|place|expense|purchase|transaction|item|thing|week|month|year|day|daily|weekly|monthly|most|top|everything)/.test(unknown))
    return refuse(`I couldn't find "${unknown}" as a category, payment type, account or expense name in this backup.`)
  if (!intent) return refuse("I didn't understand that question.")

  const filters = Object.fromEntries(KINDS.map(k=>[k,[]]))
  for (const f of names.found) if (!filters[f.kind].includes(f.name)) filters[f.kind].push(f.name)
  const query = {intent,currency,filters,periods:[]}
  const n = /(?:top|first|biggest|largest) (\d+|one|two|three|four|five|six|seven|eight|nine|ten)/.exec(rest)
  if (intent === 'top' || intent === 'biggest') {
    const singular = / (biggest|largest|top|most expensive|highest) (category|expense|purchase|transaction|item|thing|merchant|shop|place|payment type|payment method|payment)(?! (types|methods) ) /.test(rest)
    query.n = n ? number(n[1]) : singular ? 1 : 5
  }
  if (intent === 'top') query.by = has(rest,/ (payment|payments|method|methods|pay|paid) /) ? 'payment'
    : has(rest,/ (account|accounts) /) ? 'account' : has(rest,/ (where|merchant|merchants|shop|shops|store|stores|place|places|name|names) /) ? 'name' : 'category'
  if (intent === 'average') query.unit = has(rest,/ (per day|a day|each day|daily) /) ? 'day' : has(rest,/ (per week|a week|each week|weekly) /) ? 'week' : 'month'

  const thisMonth = {kind:'month',start:monthStart(monthOf(today)),end:today,label:'this month'}
  if (intent === 'average' && !periods.length) {
    const last = shiftMonth(monthOf(today),-1)
    periods.push({kind:'months',count:6,start:monthStart(shiftMonth(last,-5)),end:monthEnd(last),label:'the last 6 months'})
  }
  if (!periods.length) periods.push(intent === 'count' ? {kind:'all',start:'1900-01-01',end:today,label:'all time'} : thisMonth)
  if (intent === 'compare') {
    const sides = KINDS.find(k=>filters[k].length >= 2)
    if (periods.length >= 2) query.sides = 'periods'
    else if (sides) query.sides = sides
    else { query.sides = 'periods'; periods.push(previous(periods[0],today)) }
  }
  query.periods = intent === 'compare' && query.sides === 'periods' ? periods.slice(0,2) : periods.slice(0,1)
  return {ok:true,query}
}

const describe = filters => KINDS.flatMap(k=>filters[k]).join(' or ')
// "on Food & drink", "with Credit card", "from Main bank", joined for each kind used.
const phrase = filters => KINDS.filter(k=>filters[k].length).map(k=>({category:'on',name:'on',payment:'with',account:'from'}[k])+' '+filters[k].join(' or ')).join(' ')
function select(book,query,filters,period) {
  let rows = inRange(spent(book.expenses,query.currency),period.start,period.end)
  for (const k of KINDS) if (filters[k].length) rows = rows.filter(e=>filters[k].includes(e[k]))
  return rows
}
const when = p => p.kind === 'all' ? 'in all your records' : /^(the |since |this |last |today|yesterday)/.test(p.label) ? p.label : 'in '+p.label
const percent = (a,b) => b ? Math.round(Math.abs(a-b)/b*100)+'%' : null

// What the parser understood, shown as chips so the user can check it.
export function understood(query) {
  const chips = [{total:'Total',compare:'Compare',top:'Top '+query.n,biggest:'Biggest '+query.n,average:'Average per '+query.unit,count:'Count'}[query.intent]]
  for (const k of KINDS) for (const name of query.filters[k]) chips.push(name)
  if (query.by) chips.push('by '+{category:'category',payment:'payment type',account:'account',name:'expense name'}[query.by])
  for (const p of query.periods) chips.push(p.kind === 'all' ? 'All time' : rangeLabel(p.start,p.end))
  chips.push(query.currency)
  return chips
}

export function answer(book,query) {
  const money = n => format(n,query.currency), [period] = query.periods, about = describe(query.filters)
  const on = about ? ' '+phrase(query.filters) : ''
  if (query.intent === 'total') {
    const rows = select(book,query,query.filters,period)
    return {text:`You spent ${money(sum(rows))}${on} ${when(period)} (${rows.length} expense${rows.length === 1 ? '' : 's'}).`,rows:[]}
  }
  if (query.intent === 'count') {
    const rows = select(book,query,query.filters,period)
    return {text:`${rows.length} expense${rows.length === 1 ? '' : 's'}${on} ${when(period)}, ${money(sum(rows))} in total.`,rows:[]}
  }
  if (query.intent === 'compare') {
    const sides = query.sides === 'periods'
      ? query.periods.map(p=>({label:p.label,amount:sum(select(book,query,query.filters,p))}))
      : query.filters[query.sides].map(name=>({label:name,amount:sum(select(book,query,{...query.filters,[query.sides]:[name]},period))}))
    const [a,b] = sides, diff = a.amount-b.amount
    const change = !b.amount ? `${b.label} had nothing to compare with.` : diff === 0 ? 'The same.' : `${about && query.sides === 'periods' ? a.label : a.label[0].toUpperCase()+a.label.slice(1)} is ${money(Math.abs(diff))} (${percent(a.amount,b.amount)}) ${diff > 0 ? 'more' : 'less'}.`
    let note = ''
    if (query.sides === 'periods' && query.periods[0].kind === 'month' && query.periods[1].kind === 'month' && query.periods[0].end < monthEnd(monthOf(query.periods[0].start))) {
      // A month in progress against a whole month: also show the same dates of the earlier month.
      const day = query.periods[0].end.slice(8), before = query.periods[1]
      const same = sum(select(book,query,query.filters,{start:before.start,end:monthOf(before.start)+'-'+day}))
      note = ` Over the same dates (1–${Number(day)}) ${before.label} you spent ${money(same)}.`
    }
    return {text:`${about && query.sides === 'periods' ? about+': ' : ''}${change}${note}`,
      rows:sides.map(s=>({label:s.label,amount:s.amount})),scale:Math.max(...sides.map(s=>s.amount))}
  }
  if (query.intent === 'top') {
    const groups = byGroup(select(book,query,query.filters,period),query.currency,period.start,period.end,query.by).slice(0,query.n)
    if (!groups.length) return {text:`No spending${on} ${when(period)}.`,rows:[]}
    const [first] = groups
    return {text:`Most${on ? ' of your '+about+' spending' : ''} ${when(period)} went to ${first.group}: ${money(first.amount)}, ${Math.round(first.share*100)}%.`,
      rows:groups.map(g=>({label:g.group,amount:g.amount,detail:`${Math.round(g.share*100)}% · ${g.count}×`})),scale:first.amount}
  }
  if (query.intent === 'biggest') {
    const rows = select(book,query,query.filters,period).sort((a,b)=>b.net-a.net || a.date.localeCompare(b.date)).slice(0,query.n)
    if (!rows.length) return {text:`No spending${on} ${when(period)}.`,rows:[]}
    return {text:`Your biggest expense${on} ${when(period)} was ${rows[0].name}, ${money(rows[0].net)} on ${rangeLabel(rows[0].date,rows[0].date)}.`,
      rows:rows.map(e=>({label:e.name,amount:e.net,detail:`${rangeLabel(e.date,e.date)} · ${e.category}`})),scale:rows[0].net}
  }
  // Average: whole months use monthly totals (empty months count as 0); otherwise per day elapsed.
  const rows = select(book,query,query.filters,period), total = sum(rows), days = daysBetween(period.start,period.end)+1
  if (query.unit === 'month' && period.kind !== 'day' && period.kind !== 'all') {
    const months = monthKeys(monthOf(period.start),monthOf(period.end))
    const totals = monthlyTotals(rows,query.currency,months).map(m=>m.amount)
    const mean = Math.round(total/months.length)
    return {text:`On average you spent ${money(mean)} a month${on} over ${months.length === 1 ? monthLabel(months[0]) : rangeLabel(period.start,period.end)} (median ${money(median(totals))}).`,
      rows:months.map((m,i)=>({label:monthLabel(m),amount:totals[i]})),scale:Math.max(...totals,1)}
  }
  const per = query.unit === 'week' ? 7 : query.unit === 'month' ? 30.44 : 1
  return {text:`On average you spent ${money(Math.round(total/days*per))} a ${query.unit}${on} ${when(period)} (${money(total)} over ${days} day${days === 1 ? '' : 's'}).`,rows:[]}
}

export function ask(text,book,vocab,today,currency) {
  const parsed = parseQuestion(text,book,vocab,today,currency)
  return parsed.ok ? {...parsed,answer:answer(book,parsed.query),chips:understood(parsed.query)} : parsed
}

// Next questions for an answer, built from the query itself rather than from new words, so they
// always parse: each is {label, query}. Answer one with answer(book, query).
export function followUps(query,today) {
  const [p] = query.periods, base = {intent:query.intent,currency:query.currency,filters:query.filters,periods:query.periods}
  const out = [], add = (label,next) => out.push({label,query:{...base,...next}})
  const BY = [['category','By category'],['payment','By payment type'],['name','By expense name']]
  if (query.intent === 'total' || query.intent === 'count') {
    if (p.kind !== 'all') add('Against the period before',{intent:'compare',sides:'periods',periods:[p,previous(p,today)]})
    for (const [by,label] of BY) if (!query.filters[by].length) add(label,{intent:'top',by,n:5})
    add('Biggest expenses',{intent:'biggest',n:5})
  }
  if (query.intent === 'top') for (const [by,label] of BY) if (by !== query.by && !query.filters[by].length) add(label,{intent:'top',by,n:query.n})
  if ((query.intent === 'top' || query.intent === 'biggest') && query.n < 10) add('Top 10',{intent:query.intent,by:query.by,n:10})
  if (query.intent === 'compare' && query.sides === 'periods') add(`What ${query.periods[0].label} went to`,{intent:'top',by:'category',n:5,periods:[query.periods[0]]})
  if (query.intent !== 'average' && query.intent !== 'compare' && p.kind !== 'all' && p.kind !== 'day' && monthOf(p.start) !== monthOf(p.end))
    add('Month by month',{intent:'average',unit:'month'})
  return out
}
