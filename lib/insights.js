// The insight engine: detectors that each look for one kind of pattern in spending, explain it in a
// sentence, say how much money is at stake, and name an Explore view that shows the evidence.
// One currency at a time, integer minor units of `net`. Pure functions, no page access.
import {median,monthlyTotals,nameKey,recurringCandidates,spent} from './analysis.js'
import {addDays,daysIn,monthEnd,monthKeys,monthLabel,monthOf,monthStart,shiftMonth,shortDate,weekday} from './dates.js'
import {format} from './money.js'
import {netWorth,netWorthChange,netWorthSeries,savings} from './accounts.js'
import {mannKendall,mannWhitney,quantile,theilSen} from './stats.js'

const day = date => Number(date.slice(8))
const total = rows => rows.reduce((n,e)=>n+e.net,0)
const WEEKDAYS = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']
const mondayFirst = date => (weekday(date)+6)%7
const PER_MONTH = {Weekly:52/12,Monthly:1,Yearly:1/12}
const ordinal = n => n+(n%10 === 1 && n !== 11 ? 'st' : n%10 === 2 && n !== 12 ? 'nd' : n%10 === 3 && n !== 13 ? 'rd' : 'th')
const keep = (dim,key,label) => [{dim,exclude:false,items:[{key,label}]}]
const monthView = (month,rest) => ({period:{start:monthStart(month),end:monthEnd(month)},...rest})

// How readily the detectors flag something. Balanced is the setting the insight eval measures;
// cautious asks for stronger evidence, eager shows weaker signals too (and more false alarms).
export const SENSITIVITY = {
  cautious:{label:'Cautious',unusual:2,trendP:0.001,trendSlope:0.04,price:0.1,weekdayRatio:2,weekdayP:0.001},
  balanced:{label:'Balanced',unusual:1.5,trendP:0.01,trendSlope:0.02,price:0.03,weekdayRatio:1.5,weekdayP:0.01},
  eager:{label:'Eager',unusual:1.25,trendP:0.05,trendSlope:0.01,price:0.01,weekdayRatio:1.25,weekdayP:0.05}
}
const pct = x => +(x*100).toFixed(1)+'%'

// Everything the detectors share, computed once.
function context(book,currency,today,lookback = 6,level = SENSITIVITY.balanced) {
  const rows = spent(book.expenses,currency).filter(e=>e.date <= today)
  const first = rows.reduce((m,e)=>e.date < m ? e.date : m,today)
  const month = monthOf(today)
  // A past month counts as history only if spending was already being recorded on its 1st.
  const complete = monthKeys(monthOf(first),shiftMonth(month,-1)).filter(m=>monthStart(m) >= first)
  return {book,currency,today,rows,first,month,complete,past:complete.slice(-lookback),money:n=>format(n,currency),level}
}

// Month-end forecast: spent so far plus the rest of the month as it went in recent months, given
// as a likely value and a range (the middle half of those months).
export function forecast(book,currency,today,lookback = 6) {
  const {rows,month,past} = context(book,currency,today,lookback)
  const soFar = total(rows.filter(e=>monthOf(e.date) === month))
  const base = {month,soFar,day:day(today),days:daysIn(month),months:past.length}
  if (past.length < 3) return {...base,enough:false}
  const rest = monthlyTotals(rows.filter(e=>day(e.date) > day(today)),currency,past).map(m=>m.amount)
  return {...base,enough:true,low:soFar+quantile(rest,0.25),likely:soFar+median(rest),high:soFar+quantile(rest,0.75),
    typical:median(monthlyTotals(rows,currency,past).map(m=>m.amount))}
}

// The month day by day: spending so far, a typical month's pace, and from today on the likely
// path with its range, each built like the forecast from the same past months. On the last day
// the likely path and its range equal the forecast's.
export function pace(book,currency,today,lookback = 6) {
  const {rows,month,past} = context(book,currency,today,lookback)
  const days = daysIn(month), now = day(today)
  const byDay = m => { const out = Array(days+1).fill(0); for (const e of rows) if (monthOf(e.date) === m) out[Math.min(day(e.date),days)] += e.net; for (let d = 1; d <= days; d++) out[d] += out[d-1]; return out }
  const mine = byDay(month), others = past.map(byDay), enough = past.length >= 3
  const points = []
  for (let d = 1; d <= days; d++) {
    const point = {day:d,date:monthStart(month).slice(0,8)+String(d).padStart(2,'0'),actual:d <= now ? mine[d] : null,typical:enough ? median(others.map(c=>c[d])) : null}
    if (enough && d >= now) {
      const rest = others.map(c=>c[d]-c[now])
      Object.assign(point,{low:mine[now]+quantile(rest,0.25),likely:mine[now]+median(rest),high:mine[now]+quantile(rest,0.75)})
    }
    points.push(point)
  }
  return {month,day:now,days,enough,points}
}

// What drove this month so far: the change against the median of the same dates in recent months,
// split by category, with the biggest expense names in the category that moved most.
function drivers(ctx) {
  const {rows,today,month,past,money} = ctx
  if (past.length < 3) return {skip:'needs 3 complete months of history'}
  const sameDays = rows.filter(e=>day(e.date) <= day(today)), sums = new Map()
  for (const e of sameDays) { const k = e.category+'\u0000'+monthOf(e.date); sums.set(k,(sums.get(k) ?? 0)+e.net) }
  const categories = [...new Set(sameDays.filter(e=>monthOf(e.date) === month || past.includes(monthOf(e.date))).map(e=>e.category))]
  const now = total(sameDays.filter(e=>monthOf(e.date) === month))
  const usual = median(past.map(m=>total(sameDays.filter(e=>monthOf(e.date) === m))))
  const diff = now-usual, up = diff > 0
  const parts = categories.map(c=>({key:c,label:c,value:(sums.get(c+'\u0000'+month) ?? 0)-median(past.map(m=>sums.get(c+'\u0000'+m) ?? 0))}))
    .sort((a,b)=>up ? b.value-a.value : a.value-b.value)
  const by = `by the ${ordinal(day(today))}`
  const base = {kind:'drivers',key:'month',method:`Spending from the 1st to today, against the median of the same dates in the previous ${past.length} months.`,
    view:{rows:'category',period:'this month'},chart:{type:'bars',labels:parts.slice(0,5).map(p=>p.label),values:parts.slice(0,5).map(p=>p.value),
      views:parts.slice(0,5).map(p=>({rows:'name',period:'this month',filters:keep('category',p.key,p.label)}))}}
  if (!now && !usual) return {found:[]}
  if (!usual || Math.abs(diff) < 0.1*usual)
    return {found:[{...base,direction:'flat',impact:Math.abs(diff),title:'This month is close to usual so far',
      detail:`${money(now)} ${by}; a usual month is at ${money(usual)} by then.`}]}
  const top = parts[0], names = new Map()
  for (const e of sameDays) if (monthOf(e.date) === month && e.category === top.key) names.set(e.name,(names.get(e.name) ?? 0)+e.net)
  const [name,amount] = [...names].sort((a,b)=>b[1]-a[1])[0] ?? []
  const share = Math.round(Math.min(1,top.value/diff)*100)
  return {found:[{...base,direction:up ? 'up' : 'down',impact:Math.abs(diff),
    title:`${money(Math.abs(diff))} ${up ? 'more' : 'less'} than usual ${by}`,
    detail:up ? `${share}% of it is ${top.label} (+${money(top.value)})${name ? `, mainly ${name} (${money(amount)})` : ''}. Spent so far: ${money(now)}; usual: ${money(usual)}.`
      : `The biggest drop is ${top.label} (−${money(-top.value)}). Spent so far: ${money(now)}; usual: ${money(usual)}.`}]}
}

// A recent expense far above anything in its category during the year before.
function unusualExpenses(ctx) {
  const {rows,today,money,level} = ctx, found = []
  for (const e of rows.filter(r=>r.date > addDays(today,-30))) {
    const before = rows.filter(r=>r.category === e.category && r.date < e.date && r.date >= addDays(e.date,-365))
    if (before.length < 8) continue
    const largest = before.reduce((a,b)=>b.net > a.net ? b : a), typical = median(before.map(r=>r.net))
    if (e.net < level.unusual*largest.net) continue
    found.push({kind:'expense',key:nameKey(e.name),date:e.date,direction:'up',impact:e.net-typical,
      title:`${e.name}: ${(e.net/largest.net).toFixed(1)}× your largest ${e.category} expense of the year before`,
      detail:`${money(e.net)} on ${shortDate(e.date)}. The largest before was ${largest.name} (${money(largest.net)}); a typical ${e.category} expense is ${money(typical)}.`,
      method:`Each expense in the last 30 days against the year before it in the same category; flagged at ${level.unusual}× the previous largest.`,
      view:{rows:'name',period:{start:addDays(today,-365),end:today},filters:keep('category',e.category,e.category)},
      chart:{type:'bars',labels:['Typical','Largest before','This one'],values:[typical,largest.net,e.net],highlight:2,
        views:[null,{rows:'day',period:{start:largest.date,end:largest.date},filters:keep('category',e.category,e.category)},{rows:'day',period:{start:e.date,end:e.date},filters:keep('name',nameKey(e.name),e.name)}]}})
  }
  return {found:found.sort((a,b)=>b.impact-a.impact).slice(0,3)}
}

// Categories that rose or fell steadily over the last 12 complete months.
function trends(ctx) {
  const {rows,currency,complete,money} = ctx
  const window = complete.slice(-12)
  if (window.length < 6) return {skip:'needs 6 complete months of history'}
  const found = []
  for (const category of [...new Set(rows.map(e=>e.category))].sort()) {
    const values = monthlyTotals(rows.filter(e=>e.category === category),currency,window).map(m=>m.amount)
    const level = median(values), {p} = mannKendall(values), {slope,intercept} = theilSen(values)
    if (p >= ctx.level.trendP || level <= 0 || Math.abs(slope) < ctx.level.trendSlope*level) continue
    const up = slope > 0, n = values.length
    found.push({kind:'trend',key:category,date:monthEnd(window.at(-1)),direction:up ? 'up' : 'down',impact:Math.round(Math.abs(slope)*(n-1)),
      title:`${category} is ${up ? 'rising' : 'falling'}: about ${money(Math.round(Math.abs(slope)))} ${up ? 'more' : 'less'} each month`,
      detail:`Over the ${n} months to ${monthLabel(window.at(-1))}, from about ${money(Math.round(intercept))} to ${money(Math.round(intercept+slope*(n-1)))} a month.`,
      method:`Mann–Kendall trend test over complete months (p < ${ctx.level.trendP}), with the size from the Theil–Sen slope; shown when it moves at least ${pct(ctx.level.trendSlope)} of a usual month each month.`,
      view:{rows:'month',period:'last 12 months',filters:keep('category',category,category),chart:'line'},
      chart:{type:'line',labels:window.map(m=>monthLabel(m).slice(0,3)),values,
        views:window.map(m=>monthView(m,{rows:'name',filters:keep('category',category,category)}))}})
  }
  return {found}
}

// How often a list of dates repeats: Weekly, Monthly, Yearly, or null.
function frequencyOf(dates) {
  const gaps = dates.slice(1).map((d,i)=>(Date.parse(d)-Date.parse(dates[i]))/864e5)
  const gap = gaps.length ? [...gaps].sort((a,b)=>a-b)[gaps.length >> 1] : 0
  return [['Weekly',6,8],['Monthly',26,35],['Yearly',350,380]].find(([,low,high])=>gap >= low && gap <= high)?.[0] ?? null
}
const near = (a,b) => Math.abs(a-b) <= 0.01*Math.max(a,b)

// A regular expense whose amount changed to a price it never had before, and stayed there.
function priceChanges(ctx) {
  const {rows,money,level} = ctx, groups = new Map(), found = []
  for (const e of [...rows].sort((a,b)=>a.date.localeCompare(b.date))) groups.set(nameKey(e.name),[...(groups.get(nameKey(e.name)) ?? []),e])
  for (const [key,list] of groups) {
    const latest = list.at(-1).net
    let start = list.length-1
    while (start > 0 && near(list[start-1].net,latest)) start--
    const before = list.slice(0,start), after = list.slice(start)
    if (after.length < 2 || before.length < 3) continue
    const old = median(before.map(e=>e.net)), frequency = frequencyOf(list.map(e=>e.date))
    const steady = before.every(e=>Math.abs(e.net-old) <= 0.15*old)
    if (!frequency || !steady || before.some(e=>near(e.net,latest)) || Math.abs(latest-old) < level.price*old) continue
    const perMonth = (latest-old)*PER_MONTH[frequency], up = latest > old, name = list.at(-1).name
    found.push({kind:'price',key,date:after[0].date,direction:up ? 'up' : 'down',impact:Math.abs(perMonth),
      title:`${name} ${up ? 'costs more' : 'costs less'}: ${money(old)} → ${money(latest)}`,
      detail:`${frequency}, at the new price since ${shortDate(after[0].date)} (${after.length} times). About ${money(Math.round(Math.abs(perMonth)*12))} a year ${up ? 'more' : 'less'}.`,
      method:`Regular expenses whose latest amount held for at least two payments, was never charged before, and differs by at least ${pct(level.price)}.`,
      view:{rows:'month',period:'all time',filters:keep('name',key,name),chart:'columns'},
      chart:{type:'bars',labels:list.slice(-8).map(e=>shortDate(e.date,false)),values:list.slice(-8).map(e=>e.net),
        highlight:list.slice(-8).map((e,k)=>e.date >= after[0].date ? k : -1).filter(k=>k >= 0),
        views:list.slice(-8).map(e=>monthView(monthOf(e.date),{rows:'day',filters:keep('name',key,name)}))}})
  }
  return {found:found.sort((a,b)=>b.impact-a.impact)}
}

// Names that repeat on a schedule: detected ones plus Recorder's own recurring expenses.
function regularNames(ctx) {
  const {book,rows,currency} = ctx
  const detected = recurringCandidates(rows,currency,[])
  const set = new Set(detected.map(r=>nameKey(r.name)))
  for (const r of book.recurring) if (r.kind === 'expense' && !r.paused && r.name) set.add(nameKey(r.name))
  return {detected,set}
}

// A day of the week that costs much more than the others, leaving regular bills out.
function weekdayRhythm(ctx) {
  const {rows,today,first,money,level} = ctx
  const start = addDays(today,-182), end = addDays(today,-1)
  if (first > start) return {skip:'needs 26 weeks of history'}
  const {set} = regularNames(ctx), daily = new Map()
  for (const e of rows) if (e.date >= start && e.date <= end && !set.has(nameKey(e.name))) daily.set(e.date,(daily.get(e.date) ?? 0)+e.net)
  const byDay = Array.from({length:7},()=>[])
  for (let d = start; d <= end; d = addDays(d,1)) byDay[mondayFirst(d)].push(daily.get(d) ?? 0)
  const medians = byDay.map(median), best = medians.indexOf(Math.max(...medians))
  const others = median(medians.filter((_,i)=>i !== best))
  // One of seven days is tested, so the bar is p/7 (Bonferroni), and the gap must also be large.
  const {p} = mannWhitney(byDay[best],byDay.filter((_,i)=>i !== best).flat())
  if (!others || medians[best] < level.weekdayRatio*others || p >= level.weekdayP/7) return {found:[]}
  return {found:[{kind:'weekday',key:String(best),date:end,direction:'up',impact:Math.round((medians[best]-others)*52/12),
    title:`${WEEKDAYS[best]}s cost ${(medians[best]/others).toFixed(1)}× a usual day`,
    detail:`A typical ${WEEKDAYS[best]} is ${money(medians[best])}, other days ${money(others)}, over the last 26 weeks. That is about ${money(Math.round((medians[best]-others)*52/12))} a month more.`,
    method:`Median spending per day of the week over 26 weeks, regular bills left out, against the median of the other days; flagged at ${level.weekdayRatio}× when a Mann–Whitney test agrees (p < ${level.weekdayP}/7).`,
    view:{rows:'weekday',period:{start,end},chart:'columns'},
    chart:{type:'bars',labels:WEEKDAYS.map(w=>w.slice(0,3)),values:medians,highlight:best,
      views:WEEKDAYS.map((w,k)=>({rows:'hour',period:{start,end},filters:keep('weekday',String(k),w.slice(0,3))}))}}]}
}

// What repeats every month whatever you do, and which regular expenses Recorder doesn't know about.
function commitments(ctx,typical) {
  const {book,rows,money} = ctx
  const {detected} = regularNames(ctx)
  // Priced at the latest amount, so a recent price change counts.
  const latest = key => rows.filter(e=>nameKey(e.name) === key).reduce((a,b)=>b.date >= a.date ? b : a).net
  const items = new Map(detected.map(r=>[nameKey(r.name),{name:r.name,perMonth:Math.round(latest(nameKey(r.name))*PER_MONTH[r.frequency]),known:false}]))
  for (const r of book.recurring) {
    if (r.kind !== 'expense' || r.paused || !r.name) continue
    const key = nameKey(r.name), past = rows.filter(e=>nameKey(e.name) === key)
    const frequency = {weekly:'Weekly',monthly:'Monthly',yearly:'Yearly'}[r.frequency]
    if (past.length && frequency) items.set(key,{name:r.name,perMonth:Math.round(latest(key)*PER_MONTH[frequency]),known:true})
    else if (items.has(key)) items.get(key).known = true
  }
  const list = [...items].map(([key,i])=>({key,...i})).sort((a,b)=>b.perMonth-a.perMonth)
  if (!list.length) return {found:[]}
  const sum = list.reduce((n,i)=>n+i.perMonth,0), names = list.map(i=>({key:i.key,label:i.name}))
  const found = [{kind:'committed',key:'committed',direction:'flat',impact:sum,
    title:`${money(sum)} a month is committed`,
    detail:(typical ? `${Math.round(sum/typical*100)}% of a usual month. ` : '')+list.slice(0,4).map(i=>`${i.name} ${money(i.perMonth)}`).join(', ')+(list.length > 4 ? `, and ${list.length-4} more.` : '.'),
    method:`Expenses that repeat weekly, monthly or yearly at a steady amount, plus Recorder's recurring expenses, as a monthly amount.`,
    view:{rows:'name',period:'last 12 months',filters:[{dim:'name',exclude:false,items:names}]},
    chart:{type:'bars',labels:list.slice(0,5).map(i=>i.name),values:list.slice(0,5).map(i=>i.perMonth),
      views:list.slice(0,5).map(i=>({rows:'month',period:'last 12 months',filters:keep('name',i.key,i.name),chart:'columns'}))}}]
  const unknown = list.filter(i=>!i.known)
  if (unknown.length) found.push({kind:'not-recurring',key:'not-recurring',direction:'flat',impact:0,
    title:`${unknown.length} regular expense${unknown.length === 1 ? ' isn’t' : 's aren’t'} recurring in Recorder`,
    detail:`${unknown.map(i=>i.name).join(', ')}. Setting them up in Recorder (Settings › Recurring) lets it remind you when they're due.`,
    method:`Same detection as committed costs, minus the names Recorder already has as recurring.`,
    view:{rows:'name',period:'last 12 months',filters:[{dim:'name',exclude:false,items:unknown.map(i=>({key:i.key,label:i.name}))}]}})
  return {found}
}

// How much of the money that came in was kept, over the last year's complete months.
function savingsFact(ctx) {
  const {book,currency,today,money} = ctx, s = savings(book,currency,today)
  if (!s.in || s.months.length < 3) return {found:[],skip:book.deposits.some(d=>d.currency === currency) ? 'needs 3 complete months of money in' : null}
  const n = s.months.length, kept = s.saved >= 0
  const rates = s.months.filter(m=>m.rate !== null).map(m=>m.rate)
  return {found:[{kind:'savings',key:'savings',direction:'flat',impact:Math.abs(Math.round(s.saved/n)),
    title:kept ? `You kept ${Math.round(s.rate*100)}% of your money in` : `You spent ${money(-s.saved)} more than came in`,
    detail:`Over the last ${n} complete months: ${money(s.in)} in, ${money(s.out)} spent, ${money(s.saved)} ${kept ? 'kept' : 'short'}. About ${money(Math.round(s.saved/n))} a month`+
      (rates.length >= 3 ? `; the middle month kept ${Math.round(median(rates.map(r=>Math.round(r*1000)))/10)}%.` : '.'),
    method:'Money in is Recorder\'s Money in; spent is every expense in this currency after reimbursements. Transfers between your accounts are neither.',
    view:null,chart:{type:'bars',labels:s.months.map(m=>monthLabel(m.month).slice(0,3)),values:s.months.map(m=>m.saved),
      views:s.months.map(m=>monthView(m.month,{rows:'category'}))}}]}
}

// What moved net worth over the last year, split into parts that add up exactly.
function netWorthFact(ctx) {
  const {book,currency,today,money} = ctx
  if (!book.accounts.some(a=>!a.archived && a.currency === currency)) return {found:[]}
  const start = addDays(today,-365), c = netWorthChange(book,currency,start,today), now = netWorth(book,currency,today)
  const names = {moneyIn:'money in',spending:'spending from accounts',market:'investment value',fixes:'balance fixes',transfers:'transfers across currencies'}
  const signed = n => (n >= 0 ? '+' : '−')+money(Math.abs(n))
  const parts = Object.entries(c.parts).filter(([,n])=>n).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1]))
  const months = monthKeys(shiftMonth(monthOf(today),-12),monthOf(today))
  return {found:[{kind:'net-worth',key:'net-worth',direction:c.change >= 0 ? 'up' : 'down',impact:Math.abs(Math.round(c.change/12)),
    title:`Net worth ${c.change >= 0 ? 'rose' : 'fell'} ${money(Math.abs(c.change))} in a year, to ${money(now.net)}`,
    detail:parts.map(([k,n])=>`${names[k]} ${signed(n)}`).join(', ')+'.'+(c.unlinked ? ` ${money(c.unlinked)} of spending isn't linked to an account, so it isn't in net worth.` : ''),
    method:'Every balance change on accounts that aren\'t archived, from a year ago to today, grouped by kind. Investment value is the value updates on investment accounts.',
    view:null,chart:{type:'line',labels:months.map(m=>monthLabel(m).slice(0,3)),values:netWorthSeries(book,currency,months).map(p=>p.net)}}]}
}

export const DETECTORS = {drivers:'What drove this month',expense:'Unusual expenses',trend:'Trends',price:'Price changes',weekday:'Weekly rhythm'}

// Every insight for one currency: alerts (something changed, ranked by money at stake) and facts
// (how spending and money are built), plus the detectors that had too little history to run.
export function insights(book,currency,today,{sensitivity = 'balanced'} = {}) {
  const ctx = context(book,currency,today,6,SENSITIVITY[sensitivity] ?? SENSITIVITY.balanced)
  const f = forecast(book,currency,today)
  const runs = {drivers:drivers(ctx),expense:unusualExpenses(ctx),trend:trends(ctx),price:priceChanges(ctx),weekday:weekdayRhythm(ctx)}
  const skipped = Object.entries(runs).filter(([,r])=>r.skip).map(([k,r])=>({detector:DETECTORS[k],reason:r.skip}))
  const alerts = Object.entries(runs).filter(([k])=>k !== 'drivers').flatMap(([,r])=>r.found ?? []).sort((a,b)=>b.impact-a.impact)
  const month = runs.drivers.found?.[0] ?? null
  const money = [netWorthFact(ctx),savingsFact(ctx)]
  for (const r of money) if (r.skip) skipped.push({detector:'Savings',reason:r.skip})
  const facts = [...money.flatMap(r=>r.found),...commitments(ctx,f.enough ? f.typical : 0).found]
  return {month,alerts,facts,skipped,forecast:f}
}
