// Recorder Lab in the browser. The backup is read here and kept only in this browser's IndexedDB;
// nothing is sent anywhere. Logic lives in lib/; this file only draws and wires up the page.
import {accountHistory,firstMonth,investments as investmentRows,netWorth,netWorthSeries,savings} from './lib/accounts.js'
import {monthlyTotals} from './lib/analysis.js'
import {answer as answerQuery,ask,EXAMPLES,followUps,understood} from './lib/ask.js'
import {draftsCSV} from './lib/csv.js'
import {addDays,localToday,monthEnd,monthKeys,monthLabel,monthOf,monthStart,parts,rangeLabel,shiftMonth} from './lib/dates.js'
import {DIMENSIONS,MEASURES,OTHER,PERIODS,SPLITS,addFilter,answerView,chartOf,chartsFor,defaultSpec,drill,drillLabel,expensesOf,explore,filterLabel,removeFilter,sortOf,specFromQuery,splitOf} from './lib/explore.js'
import {parseEntry} from './lib/entry.js'
import {insights as findInsights,pace,SENSITIVITY} from './lib/insights.js'
import {BackupError,loadBackup} from './lib/load.js'
import {vocabulary} from './lib/match.js'
import {decimal,format,parseAmount} from './lib/money.js'
import {sampleBackup} from './lib/sample.js'
import {RELEASES,VERSION} from './lib/version.js'
import {chart} from './chart.js'
import {collapse,disclosures,edgeSwipe,enter,expand,fresh,largeTitle,place,play,pressable,reduced,settle,sheets,slide,stage} from './motion.js'

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)]
const el = (tag,props = {},...children) => { const e = Object.assign(document.createElement(tag),props); e.append(...children.flat().filter(c=>c !== null && c !== undefined)); return e }
const state = {book:null,vocab:null,sample:false,currency:null,asOf:localToday(),page:'overview',spec:null,history:[],drafts:[],sensitivity:'balanced',
  ov:{pace:false,spend:'12',flowRange:'12',flow:'saved',worthRange:'12',worth:'net'},insights:{kind:'all',sort:'money'},scroll:{}}
const money = n => format(n,state.currency)
const PAGES = {overview:'Overview',explore:'Explore',insights:'Insights',ask:'Ask your money',add:'Add expenses',settings:'Settings'}

// One record in IndexedDB holds the backup's text, so it survives a reload. "Forget" deletes it.
function store(mode,run) {
  return new Promise((resolve,reject) => {
    const open = indexedDB.open('recorder-lab',1)
    open.onupgradeneeded = () => open.result.createObjectStore('files')
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const tx = open.result.transaction('files',mode), request = run(tx.objectStore('files'))
      tx.oncomplete = () => resolve(request.result); tx.onerror = () => reject(tx.error)
    }
  })
}
const saveBackup = text => store('readwrite',s=>s.put(text,'backup'))
const savedBackup = () => store('readonly',s=>s.get('backup'))
const forgetBackup = () => store('readwrite',s=>s.delete('backup'))

// A toast rises into view and sinks away again.
function toast(message) {
  const t = $('#toast'); t.textContent = message
  if (t.hidden) { t.hidden = false; play(t,[{opacity:0,transform:'translate(-50%,16px) scale(.96)'},{opacity:1,transform:'translate(-50%,0)'}],{duration:340}) }
  clearTimeout(toast.timer)
  toast.timer = setTimeout(()=>{ t.animate ? play(t,[{opacity:1,transform:'translate(-50%,0)'},{opacity:0,transform:'translate(-50%,12px)'}],{duration:220,easing:'ease-in'}).then(()=>{ t.hidden = true }) : t.hidden = true },3200)
}

function use(text,{sample = false} = {}) {
  const book = loadBackup(text)
  Object.assign(state,{book,vocab:vocabulary(book),sample})
  $('#categoryList').replaceChildren(...book.categories.map(c=>el('option',{value:c})))
  if (!book.currencies.includes(state.currency)) state.currency = book.currencies.includes(book.defaultCurrency) ? book.defaultCurrency : book.currencies[0]
  // A new file starts a fresh view: filters name things that may not be in it.
  Object.assign(state,{spec:defaultSpec(state.currency),history:[]})
  render()
}
const useSample = () => use(JSON.stringify(sampleBackup(state.asOf)),{sample:true})

// ---------- Overview ----------
// This month and why, and every number is a way in: tiles open what is behind them or switch what a
// chart shows, charts read out each point and open it, and the month can be stepped back.
const RANGES = [['6','6M'],['12','12M'],['all','All']]
const span = range => range === 'all' ? Infinity : Number(range)
const short = m => monthLabel(m).slice(0,3)
const monthTick = m => m.endsWith('-01') ? `${short(m)} ’${m.slice(2,4)}` : short(m)
const signed = n => (n < 0 ? '−' : '')+money(Math.abs(n))
// A tile is a button: a door (opens something) or a switch (aria-pressed chooses a chart's series).
function tile(label,value,note,{tone = null,open = null,pressed = null,expanded = null,hint = null} = {}) {
  const parts = [el('span',{className:'tile-label',textContent:label}),el('strong',{className:'tile-value',textContent:value}),
    el('span',{className:'tile-note'+(tone ? ' '+tone : ''),textContent:note}),hint ? el('span',{className:'tile-go',textContent:hint,ariaHidden:'true'}) : null]
  if (!open) return el('div',{className:'tile'},parts)
  const b = el('button',{type:'button',className:'tile',onclick:open},parts)
  if (pressed !== null) b.setAttribute('aria-pressed',String(pressed))
  if (expanded !== null) b.setAttribute('aria-expanded',String(expanded))
  return b
}
// Options in a pill; a thumb slides from the old choice to the new one.
function segmented(host,options,value,pick) {
  const at = options.findIndex(([v])=>v === value), was = host.dataset.at === undefined ? at : Number(host.dataset.at)
  host.replaceChildren(el('span',{className:'thumb',ariaHidden:'true'}),...options.map(([v,label])=>
    el('button',{type:'button',textContent:label,ariaPressed:String(v === value),onclick:()=>pick(v)})))
  slide(host,was,at,options.length); host.dataset.at = at
}
const firstSpending = () => state.book.expenses.filter(e=>e.currency === state.currency).reduce((m,e)=>e.date < m ? e.date : m,state.asOf)
// The months a range covers, ending with `last` and never before the first record.
const monthsBack = (range,last,first) => { const from = shiftMonth(last,-(Math.min(span(range),600)-1)); return monthKeys(from < first ? first : from,last) }

function overview() {
  $('#sampleBanner').hidden = !state.sample
  const found = findInsights(state.book,state.currency,state.asOf,{sensitivity:state.sensitivity}), f = found.forecast
  const month = monthOf(state.asOf), today = localToday(), current = month === monthOf(today), past = !current
  const first = monthOf(firstSpending())
  $('#monthName').textContent = monthLabel(month)
  $('#monthPrev').disabled = month <= first
  $('#monthNext').disabled = current
  $('#monthToday').hidden = state.asOf === today
  const whole = f.day === f.days
  const range = f.enough ? `Between ${decimal(f.low,state.currency)} and ${decimal(f.high,state.currency)}` : 'Needs 3 complete months of history'
  const typicalFrom = shiftMonth(month,-f.months)
  $('#forecast').replaceChildren(
    tile(past ? `Spent in ${monthLabel(month)}` : 'Spent this month',money(f.soFar),whole ? `All ${f.days} days` : `Day ${f.day} of ${f.days}`,
      {open:()=>openInExplore({rows:'category',period:'this month'}),hint:'›'}),
    whole ? tile('Against typical',f.enough ? signed(f.soFar-f.typical) : '—',f.enough ? `${f.soFar >= f.typical ? 'Above' : 'Below'} the typical month` : 'Not enough history yet',
        {tone:f.enough && f.soFar > f.typical ? 'up' : null,open:f.enough ? togglePace : null,expanded:state.ov.pace,hint:'⌄'})
      : tile('Month end, likely',f.enough ? money(f.likely) : '—',range,{tone:f.enough && f.likely > f.typical ? 'up' : null,open:f.enough ? togglePace : null,expanded:state.ov.pace,hint:'⌄'}),
    tile('Typical month',f.enough ? money(f.typical) : '—',f.enough ? `Median of the last ${f.months} complete months` : 'Not enough history yet',
      {open:f.enough ? ()=>openInExplore({rows:'month',chart:'columns',period:{start:monthStart(typicalFrom),end:monthEnd(shiftMonth(month,-1))}}) : null,hint:'›'}))
  paceView(f.enough && state.ov.pace)
  $('#monthWhy').replaceChildren(...(found.month ? [insightCard(found.month)] : []))
  const top = found.alerts.slice(0,3)
  $('#topInsights').replaceChildren(...(top.length ? top.map(i=>insightCard(i,{compact:true})) : [el('p',{className:'fine',textContent:'Nothing stands out right now.'})]))
  $('#allInsights').hidden = !found.alerts.length && !found.facts.length
  $('#allInsights').textContent = `All insights (${found.alerts.length+found.facts.length})`
  spendingChart(first,month)
  $('#asOfNote').textContent = state.asOf === today ? '' : `As of ${rangeLabel(state.asOf,state.asOf)}.`
  moneyView()
}
// The pace panel unfolds under its tile and folds away again.
function togglePace() {
  if (state.ov.pace) return collapse($('#pacePanel')).then(()=>{ state.ov.pace = false; overview() })
  state.ov.pace = true; overview(); expand($('#pacePanel'))
}
// Stepping a month slides the month's numbers in from the side it came from, like turning a page.
function stepMonth(n) {
  const today = localToday(), next = shiftMonth(monthOf(state.asOf),n)
  state.asOf = next >= monthOf(today) ? today : monthEnd(next)
  render()
  for (const node of [$('#monthName'),$('#forecast')]) enter(node,n)
}

// The month day by day: spent so far, a typical month's pace, and the likely path with its range.
function paceView(open) {
  const panel = $('#pacePanel'); panel.hidden = !open
  if (!open) return panel.replaceChildren()
  const p = pace(state.book,state.currency,state.asOf), date = d => rangeLabel(d,d)
  const points = p.points.map(q=>({label:date(q.date),tick:String(q.day),value:q.actual,highlight:q.day === p.day,
    tips:[q.actual === null && q.likely !== undefined ? `likely ${money(q.likely)} (${decimal(q.low,state.currency)}–${decimal(q.high,state.currency)})` : null,
      q.typical === null ? null : `typical ${money(q.typical)}`],
    action:q.actual === null ? null : ()=>openInExplore({rows:'day',chart:'columns',period:{start:monthStart(p.month),end:q.date}}),actionLabel:'Open these days →'}))
  const future = q => q.day >= p.day && q.likely !== undefined
  place(panel,el('p',{className:'fine chart-label',textContent:`Spending through ${monthLabel(p.month)}, added up day by day`}),
    chart({type:'line',points,format:money,label:`Spending through ${monthLabel(p.month)}`,height:170,
      summary:p.day === p.days ? `${money(p.points.at(-1).actual)} spent; the dashed line is a typical month` : `Likely ${money(p.points.at(-1).likely)} by ${rangeLabel(p.points.at(-1).date,p.points.at(-1).date)}; shaded: the likely range`,
      ref:{values:p.points.map(q=>q.typical),label:'Typical month'},
      band:{low:p.points.map(q=>future(q) ? q.low : null),high:p.points.map(q=>future(q) ? q.high : null)},
      likely:{values:p.points.map(q=>future(q) ? q.likely : null)}}),
    el('ul',{className:'legend'},el('li',{},el('span',{className:'key solid'}),'Spent'),el('li',{},el('span',{className:'key dashed'}),'Typical month'),
      p.day < p.days ? el('li',{},el('span',{className:'key band'}),'Likely range') : null))
}

function spendingChart(first,month) {
  segmented($('#spendRange'),RANGES,state.ov.spend,v=>{ state.ov.spend = v; overview() })
  const months = monthsBack(state.ov.spend,month,first), totals = monthlyTotals(state.book.expenses,state.currency,months)
  const best = totals.reduce((a,b)=>b.amount > a.amount ? b : a)
  place($('#monthChart'),chart({type:'bars',format:money,label:'Spending by month',height:170,
    summary:`Highest: ${money(best.amount)} in ${monthLabel(best.month)}`,
    points:totals.map(t=>({label:monthLabel(t.month),tick:monthTick(t.month),value:t.amount,highlight:t.month === month,
      action:()=>openInExplore({rows:'category',period:{start:monthStart(t.month),end:monthEnd(t.month) > state.asOf ? state.asOf : monthEnd(t.month)}}),actionLabel:'Open this month →'}))}))
}

// Money in against spending, and what you own: the side of the money that isn't spending.
function moneyView() {
  const s = savings(state.book,state.currency,state.asOf,span(state.ov.flowRange))
  $('#flowSection').hidden = !savings(state.book,state.currency,state.asOf,Infinity).in
  if (!$('#flowSection').hidden) flowView(s)
  const live = state.book.accounts.filter(a=>!a.archived && a.currency === state.currency)
  $('#worthSection').hidden = !live.length
  if (live.length) worthView(live)
}

const SERIES = {saved:'Kept',in:'Money in',out:'Spent'}
function flowView(s) {
  const n = s.months.length, pick = k => { state.ov.flow = k; moneyView() }, on = state.ov.flow
  $('#flowTiles').replaceChildren(
    tile('Kept',s.rate === null ? '—' : `${Math.round(s.rate*100)}%`,`of money in, over ${n} complete month${n === 1 ? '' : 's'}`,{tone:s.saved < 0 ? 'up' : null,open:()=>pick('saved'),pressed:on === 'saved'}),
    tile('Money in',money(s.in),n ? `${money(Math.round(s.in/n))} a month` : '',{open:()=>pick('in'),pressed:on === 'in'}),
    tile('Spent',money(s.out),n ? `${money(Math.round(s.out/n))} a month` : '',{open:()=>pick('out'),pressed:on === 'out'}))
  segmented($('#flowRange'),RANGES,state.ov.flowRange,v=>{ state.ov.flowRange = v; moneyView() })
  $('#flowLabel').textContent = {saved:'Kept each month (money in minus spending)',in:'Money in each month',out:'Spent each month'}[on]
  if (!n) return $('#flowChart').replaceChildren(el('p',{className:'fine',textContent:'No complete month yet.'}))
  place($('#flowChart'),chart({type:'bars',format:money,label:$('#flowLabel').textContent,height:150,
    summary:`${SERIES[on]}: ${money(s.months.reduce((t,m)=>t+m[on],0))} over ${n} month${n === 1 ? '' : 's'}`,
    points:s.months.map(m=>({label:monthLabel(m.month),tick:monthTick(m.month),value:m[on],
      tips:Object.keys(SERIES).filter(k=>k !== on).map(k=>`${SERIES[k].toLowerCase()} ${money(m[k])}`).concat(m.rate === null ? [] : [`kept ${Math.round(m.rate*100)}%`]),
      action:on === 'in' ? ()=>showMoneyIn(m.month) : ()=>openInExplore({rows:'category',period:{start:monthStart(m.month),end:monthEnd(m.month)}}),
      actionLabel:on === 'in' ? 'See money in →' : 'Open its spending →'}))}))
}

const WORTH = {net:'Net worth',cash:'Cash',investments:'Investments'}
function worthView(live) {
  const now = netWorth(state.book,state.currency,state.asOf), on = live.some(a=>a.type === 'investment') || state.ov.worth !== 'investments' ? state.ov.worth : 'net'
  const year = now.net-netWorth(state.book,state.currency,addDays(state.asOf,-365)).net
  const pick = k => { state.ov.worth = k; moneyView() }
  $('#worthTiles').replaceChildren(...[
    tile('Net worth',money(now.net),`${year >= 0 ? '+' : '−'}${money(Math.abs(year))} in a year`,{open:()=>pick('net'),pressed:on === 'net'}),
    tile('Cash',money(now.cash),'Accounts and cards',{open:()=>pick('cash'),pressed:on === 'cash'}),
    live.some(a=>a.type === 'investment') ? tile('Investments',money(now.investments),'Latest values',{open:()=>pick('investments'),pressed:on === 'investments'}) : null].filter(Boolean))
  segmented($('#worthRange'),RANGES,state.ov.worthRange,v=>{ state.ov.worthRange = v; moneyView() })
  const months = monthsBack(state.ov.worthRange,monthOf(state.asOf),firstMonth(state.book,state.currency,monthOf(state.asOf)))
  const series = netWorthSeries(state.book,state.currency,months)
  $('#worthLabel').textContent = `${WORTH[on]} at the end of each month`
  place($('#worthChart'),chart({type:'line',format:money,label:$('#worthLabel').textContent,height:150,
    summary:`${WORTH[on]} ${money(series.at(-1)[on])}; ${signed(series.at(-1)[on]-series[0][on])} since ${monthLabel(months[0])}`,
    points:series.map(p=>({label:'End of '+monthLabel(p.month),tick:monthTick(p.month),value:p[on],highlight:p.month === monthOf(state.asOf),
      tips:Object.keys(WORTH).filter(k=>k !== on).map(k=>`${WORTH[k].toLowerCase()} ${money(p[k])}`),
      action:()=>showAccountsAt(p.month),actionLabel:'Accounts then →'}))}))
  // Every account in the total, by the series chosen; each opens its own history.
  const held = new Map(investmentRows(state.book,state.currency,state.asOf).map(h=>[h.id,h]))
  const shown = now.accounts.filter(a=>on === 'net' || (on === 'investments') === (a.type === 'investment')).sort((a,b)=>b.value-a.value)
  $('#accountsTitle').textContent = on === 'net' ? 'Accounts' : WORTH[on]
  $('#accounts').replaceChildren(...shown.map(a=>{
    const h = held.get(a.id)
    return el('li',{},el('button',{type:'button',className:'row-button',onclick:()=>openAccount(a.id)},
      el('span',{className:'name',textContent:a.name}),el('span',{className:'amount',textContent:money(a.value)}),
      el('span',{className:'meta',textContent:[TYPES[a.type] ?? a.type,
        h && h.percent !== null ? `${h.gain >= 0 ? '+' : '−'}${money(Math.abs(h.gain))} (${h.percent.toFixed(1)}%) on ${money(h.invested)} invested` : null,
        h ? (h.updated ? `updated ${rangeLabel(h.updated,h.updated)}` : 'never updated') : null].filter(Boolean).join(' · ')},
        h?.due ? el('span',{className:'due',textContent:' · value update due in Recorder'}) : null),
      el('span',{className:'go',textContent:'›',ariaHidden:'true'})))
  }))
}
const TYPES = {bank:'Bank',cash:'Cash',ewallet:'E-wallet',savings:'Savings',credit:'Credit card',investment:'Investment'}

// One account: its balance month by month, and every entry with the balance after it.
const ENTRIES = 200
function openAccount(id) {
  const months = monthsBack('12',monthOf(state.asOf),firstMonth(state.book,state.currency,monthOf(state.asOf)))
  const h = accountHistory(state.book,id,state.asOf,months)
  $('#accountType').textContent = `${TYPES[h.account.type] ?? h.account.type} · ${h.account.currency}`
  $('#accountName').textContent = h.account.name
  $('#accountBalance').textContent = format(h.balance,h.account.currency)
  const fmt = n => format(n,h.account.currency)
  fresh($('#accountChart')); place($('#accountChart'),chart({type:'line',format:fmt,label:`${h.account.name}, balance at the end of each month`,height:130,
    summary:`Balance at the end of each month`,points:h.months.map(m=>({label:'End of '+monthLabel(m.month),tick:monthTick(m.month),value:m.balance}))}))
  $('#accountEntries').replaceChildren(...h.entries.slice(0,ENTRIES).map(e=>el('li',{},
    el('span',{className:'name',textContent:e.label}),el('span',{className:'amount'+(e.amount > 0 ? ' plus' : ''),textContent:(e.amount > 0 ? '+' : '−')+fmt(Math.abs(e.amount))}),
    el('span',{className:'meta',textContent:[rangeLabel(e.date,e.date)+(e.time ? ' '+e.time : ''),e.category,`balance ${fmt(e.balance)}`].filter(Boolean).join(' · ')}))))
  $('#accountMore').hidden = h.entries.length <= ENTRIES
  $('#accountMore').textContent = `Showing the newest ${ENTRIES} of ${count(h.entries.length)}.`
  $('#accountSheet').showModal()
}
function showMoneyIn(month) {
  const list = state.book.deposits.filter(d=>d.currency === state.currency && monthOf(d.date) === month).sort((a,b)=>b.date.localeCompare(a.date))
  showList('Money in',monthLabel(month),`${money(list.reduce((n,d)=>n+d.amount,0))} · ${count(list.length)} ${list.length === 1 ? 'entry' : 'entries'}`,
    list.map(d=>({name:d.source || 'Money in',amount:money(d.amount),meta:[rangeLabel(d.date,d.date),d.account].filter(Boolean).join(' · ')})))
}
function showAccountsAt(month) {
  const w = netWorth(state.book,state.currency,monthEnd(month))
  showList('Accounts at the end of the month',monthLabel(month),`Net worth ${money(w.net)}`,
    [...w.accounts].sort((a,b)=>b.value-a.value).map(a=>({name:a.name,amount:money(a.value),meta:TYPES[a.type] ?? a.type,open:()=>{ $('#listSheet').close(); openAccount(a.id) }})))
}

// ---------- Explore ----------
const ns = 'http://www.w3.org/2000/svg'
const svgNode = (tag,attrs = {},text) => { const n = document.createElementNS(ns,tag); for (const k in attrs) n.setAttribute(k,attrs[k]); if (text) n.textContent = text; return n }
const count = n => new Intl.NumberFormat('en').format(n)
const valueText = v => MEASURES[state.spec.measure].money ? money(v) : count(v)
const expenses = n => `${count(n)} expense${n === 1 ? '' : 's'}`
const CHART_NAMES = {bars:'Bars',columns:'Columns',line:'Line',table:'Table',number:'Number',stacked:'Stacked',heatmap:'Heatmap'}
const SHOW = 100

// A new view goes on the undo stack. Views hold no data, only the choices.
function change(spec) {
  state.history.push(state.spec); if (state.history.length > 50) state.history.shift()
  state.spec = spec; exploreView()
}

function exploreView() {
  const spec = state.spec
  fill($('#xRows'),[['','Total only'],...Object.entries(DIMENSIONS).map(([k,d])=>[k,d.label])],spec.rows ?? '')
  fill($('#xSplit'),[['','None'],...SPLITS.filter(k=>k !== spec.rows).map(k=>[k,DIMENSIONS[k].label])],splitOf(spec) ?? '')
  $('#xSplit').disabled = !spec.rows
  fill($('#xMeasure'),Object.entries(MEASURES).map(([k,m])=>[k,m.label]),spec.measure)
  const custom = typeof spec.period === 'object'
  fill($('#xPeriod'),[...PERIODS.map(p=>[p,p[0].toUpperCase()+p.slice(1)]),['custom','Pick dates']],custom ? 'custom' : spec.period)
  $('#xRange').hidden = !custom
  if (custom) { $('#xStart').value = spec.period.start; $('#xEnd').value = spec.period.end }

  $('#xFilters').hidden = !spec.filters.length
  $('#xFilters').replaceChildren(...spec.filters.map((f,i)=>el('button',{type:'button',className:'chip filter',
    ariaLabel:'Remove filter '+filterLabel(f),onclick:()=>change(removeFilter(spec,i))},filterLabel(f),el('span',{className:'x',ariaHidden:'true',textContent:'×'}))))
  const charts = chartsFor(spec), chart = chartOf(spec)
  $('#xCharts').hidden = charts.length < 2
  $('#xCharts').replaceChildren(...charts.map(c=>el('button',{type:'button',textContent:CHART_NAMES[c],ariaPressed:String(c === chart),
    onclick:()=>change({...spec,chart:c})})))
  $('#xSort').hidden = !spec.rows || chart === 'line'
  $('#xSort').textContent = sortOf(spec) === 'value' ? 'Largest first' : DIMENSIONS[spec.rows ?? 'category'].kind === 'group' ? 'A to Z' : 'In order'
  $('#xUndo').disabled = !state.history.length

  const result = explore(state.book,spec,state.asOf), {total,period} = result
  const range = rangeLabel(period.start,period.end)
  $('#xTotal').textContent = !total.count ? `No spending in ${range}.`
    : spec.measure === 'count' ? `${expenses(total.count)} · ${range}`
    : `${valueText(total.value)}${spec.measure === 'average' ? ' each on average' : ''} · ${expenses(total.count)} · ${range}`
  $('#xHint').hidden = !spec.rows || !total.count
  $('#xShowAll').hidden = !total.count
  $('#xShowAll').textContent = `Show the ${expenses(total.count)}`
  const view = $('#xView')
  if (!total.count) return view.replaceChildren()
  view.replaceChildren(({number:numberView,bars:barsView,columns:columnsView,line:lineView,table:splitOf(spec) ? splitTableView : tableView,stacked:stackedView,heatmap:heatmapView})[chart](result))
}

function numberView({total}) {
  return el('div',{className:'tiles'},tile(MEASURES[state.spec.measure].label,valueText(total.value),expenses(total.count)))
}

const more = rows => rows.length > SHOW ? el('p',{className:'fine',textContent:`Showing ${SHOW} of ${count(rows.length)}. Filter or pick a shorter period to see the rest.`}) : null
const meta = r => [r.share !== null ? `${Math.round(r.share*100)}%` : null,expenses(r.count)].filter(Boolean).join(' · ')

function barsView({rows}) {
  const max = Math.max(...rows.map(r=>r.value),1)
  return el('div',{},el('ul',{className:'bars'},rows.slice(0,SHOW).map(r=>{
    const bar = el('span',{className:'fill'}); bar.style.setProperty('--w',`${Math.max(1,r.value/max*100)}%`)
    return el('li',{},el('button',{type:'button',className:'mark',onclick:()=>openMark(r)},
      el('span',{className:'bar-head'},el('span',{className:'name',textContent:r.label}),el('span',{className:'amount',textContent:valueText(r.value)})),
      el('span',{className:'track'},bar),el('span',{className:'meta',textContent:meta(r)})))
  })),more(rows))
}

function tableView({rows}) {
  const spec = state.spec, share = MEASURES[spec.measure].share
  return el('div',{className:'card table-card'},el('table',{className:'x-table'},
    el('thead',{},el('tr',{},el('th',{textContent:DIMENSIONS[spec.rows].label}),el('th',{textContent:MEASURES[spec.measure].label}),
      share ? el('th',{textContent:'Share'}) : null,spec.measure === 'count' ? null : el('th',{textContent:'Expenses'}))),
    el('tbody',{},rows.slice(0,SHOW).map(r=>el('tr',{},
      el('td',{},el('button',{type:'button',className:'link-cell',textContent:r.label,onclick:()=>openMark(r)})),
      el('td',{textContent:valueText(r.value)}),share ? el('td',{textContent:`${Math.round(r.share*100)}%`}) : null,
      spec.measure === 'count' ? null : el('td',{textContent:count(r.count)}))))),more(rows))
}

// Short axis labels: every slot can't carry its full name on a phone.
function tick(r,i) {
  const dim = state.spec.rows, k = r.key
  if (dim === 'month') { const name = monthLabel(k).slice(0,3); return i === 0 || k.endsWith('-01') ? `${name} ’${k.slice(2,4)}` : name }
  if (dim === 'day' || dim === 'week') return String(Number(k.slice(8)))+(i === 0 || k.endsWith('-01') || dim === 'week' && Number(k.slice(8)) <= 7 ? ' '+monthLabel(k.slice(0,7)).slice(0,3) : '')
  if (dim === 'hour') return k === 'none' ? '–' : k
  return r.label
}

// The frame both SVG charts share: a scale, ticks, the largest value, and a tap target per slot.
function frame(rows,draw) {
  const w = 340, h = 200, top = 22, bottom = 22, side = 14, n = rows.length, step = (w-2*side)/n
  const max = Math.max(...rows.map(r=>r.value),1), y = v => h-bottom-(h-top-bottom)*v/max
  const svg = svgNode('svg',{viewBox:`0 0 ${w} ${h}`,class:'chart',role:'img',
    'aria-label':`${MEASURES[state.spec.measure].label} by ${DIMENSIONS[state.spec.rows].label.toLowerCase()}`})
  svg.append(svgNode('line',{x1:0,x2:w,y1:h-bottom,y2:h-bottom,class:'baseline'}))
  draw(svg,{w,h,step,y,bottom,side})
  const every = Math.ceil(n/(state.spec.rows === 'hour' ? 6 : 7))
  rows.forEach((r,i)=>{
    if (i % every === 0) svg.append(svgNode('text',{x:side+i*step+step/2,y:h-6,class:'axis'},tick(r,i)))
    const hit = svgNode('rect',{x:side+i*step,y:0,width:step,height:h-bottom,class:'hit',tabindex:0,role:'button','aria-label':`${r.label}: ${valueText(r.value)}`})
    hit.append(svgNode('title',{},`${r.label}: ${valueText(r.value)}`))
    hit.addEventListener('click',()=>openMark(r))
    hit.addEventListener('keydown',event=>{ if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openMark(r) } })
    svg.append(hit)
  })
  const best = rows.reduce((a,b)=>b.value > a.value ? b : a)
  svg.append(svgNode('text',{x:2,y:12,class:'axis start'},`max ${valueText(best.value)} · ${best.label}`))
  return el('div',{className:'card'},svg)
}

function columnsView({rows}) {
  const shown = rows.slice(0,SHOW)
  return el('div',{},frame(shown,(svg,{step,y,h,bottom,side})=>shown.forEach((r,i)=>{
    const top = y(r.value)
    svg.append(svgNode('rect',{x:side+i*step+step*0.15,y:top,width:Math.max(step*0.7,1),height:Math.max(h-bottom-top,r.value ? 1 : 0),rx:Math.min(3,step*0.2),class:'bar'}))
  })),more(rows))
}

function lineView({rows}) {
  return frame(rows,(svg,{step,y,h,bottom,side})=>{
    const points = rows.map((r,i)=>[side+i*step+step/2,y(r.value)])
    const line = points.map(([x,v])=>`${x.toFixed(1)},${v.toFixed(1)}`).join(' ')
    svg.append(svgNode('polygon',{points:`${points[0][0]},${h-bottom} ${line} ${points.at(-1)[0]},${h-bottom}`,class:'area'}))
    svg.append(svgNode('polyline',{points:line,class:'line'}))
    if (rows.length <= 40) for (const [x,v] of points) svg.append(svgNode('circle',{cx:x,cy:v,r:2.5,class:'dot'}))
  })
}

// Split views: each column keeps its colour by position among the columns (the palette's fixed
// order), and "Other" is grey. Text stays in the text colours; the swatch carries identity.
const swatch = (columns,i) => columns[i].key === OTHER ? 'var(--s-other)' : `var(--s${i+1})`
const legend = columns => el('ul',{className:'legend'},columns.map((c,i)=>el('li',{},el('span',{className:'dot',style:`background:${swatch(columns,i)}`}),c.label)))

function stackedView({rows,columns}) {
  const max = Math.max(...rows.map(r=>r.value),1)
  return el('div',{},legend(columns),el('ul',{className:'bars'},rows.slice(0,SHOW).map(r=>{
    const track = el('span',{className:'track stack'})
    r.cells.forEach((c,i)=>{ if (c.value > 0) { const seg = el('span',{className:'seg',title:`${columns[i].label}: ${valueText(c.value)}`}); seg.style.cssText = `width:${c.value/max*100}%;background:${swatch(columns,i)}`; track.append(seg) } })
    return el('li',{},el('button',{type:'button',className:'mark',onclick:()=>openMark(r)},
      el('span',{className:'bar-head'},el('span',{className:'name',textContent:r.label}),el('span',{className:'amount',textContent:valueText(r.value)})),
      track,el('span',{className:'meta',textContent:meta(r)})))
  })),more(rows))
}

// Rows down, split columns across; shade is the value against the largest cell (one hue, light to dark).
function heatmapView({rows,columns}) {
  const shown = rows.slice(0,SHOW), max = Math.max(...shown.flatMap(r=>r.cells.map(c=>c.value)),1)
  return el('div',{},el('div',{className:'card table-card'},el('table',{className:'heatmap'},
    el('thead',{},el('tr',{},el('th',{}),columns.map(c=>el('th',{scope:'col',title:c.label,textContent:state.spec.split === 'hour' ? c.label.replace(':00','') : c.label.length > 6 ? c.label.slice(0,5)+'…' : c.label})))),
    el('tbody',{},shown.map(r=>el('tr',{},el('th',{scope:'row',textContent:r.label}),r.cells.map((c,i)=>{
      const td = el('td',{},el('button',{type:'button',className:'cell','aria-label':`${r.label}, ${columns[i].label}: ${valueText(c.value)}`,title:`${r.label} · ${columns[i].label}: ${valueText(c.value)}`,
        onclick:()=>openMark(r,i)}))
      td.firstChild.style.setProperty('--heat',c.value ? Math.round(12+80*c.value/max)+'%' : '0%')
      return td
    })))))),
    el('p',{className:'fine heat-key',textContent:`Darker is more. Largest cell: ${valueText(max)}.`}),more(rows))
}

function splitTableView({rows,columns}) {
  return el('div',{},el('div',{className:'card table-card'},el('table',{className:'x-table'},
    el('thead',{},el('tr',{},el('th',{textContent:DIMENSIONS[state.spec.rows].label}),columns.map(c=>el('th',{textContent:c.label})),el('th',{textContent:'Total'}))),
    el('tbody',{},rows.slice(0,SHOW).map(r=>el('tr',{},
      el('td',{},el('button',{type:'button',className:'link-cell',textContent:r.label,onclick:()=>openMark(r)})),
      r.cells.map(c=>el('td',{textContent:c.value ? valueText(c.value) : '–'})),el('td',{textContent:valueText(r.value)})))))),more(rows))
}

// A tapped bar, point, row or cell: its numbers, then drill in, see its expenses, or filter on it.
let marked = null
function openMark(row,column = null) {
  const spec = state.spec, columns = row.cells ? explore(state.book,spec,state.asOf).columns : null
  const col = column === null ? null : columns[column], cell = column === null ? null : row.cells[column]
  marked = {row,col}
  $('#markField').textContent = DIMENSIONS[spec.rows].label+(col ? ' · '+DIMENSIONS[spec.split].label : '')
  $('#markLabel').textContent = row.label+(col ? ' · '+col.label : '')
  const shown = cell ?? row
  $('#markValue').textContent = [spec.measure === 'count' ? null : valueText(shown.value),expenses(shown.count)].filter(Boolean).join(' · ')
  // In a split view, a row's sheet lists its parts; each opens its own expenses.
  $('#markParts').replaceChildren(...(!col && row.cells ? row.cells.map((c,i)=>c.count ? el('li',{},el('button',{type:'button',className:'part',onclick:()=>showExpenses(row,i)},
    el('span',{className:'dot',style:`background:${swatch(columns,i)}`}),
    el('span',{className:'name',textContent:columns[i].label}),el('span',{className:'amount',textContent:valueText(c.value)}))) : null).filter(Boolean) : []))
  const next = col ? null : drillLabel(spec)
  $('#markDrill').hidden = !next || !drill(spec,row); $('#markDrill').textContent = `Open its ${next}`
  $('#markShow').textContent = `Show ${shown.count === 1 ? 'the expense' : `the ${count(shown.count)} expenses`}`
  $('#markKeep').hidden = $('#markExclude').hidden = !!col || row.key === OTHER
  $('#markSheet').showModal()
}
function markFilter(exclude) {
  $('#markSheet').close()
  change(addFilter(state.spec,state.spec.rows,{key:marked.row.key,label:marked.row.label},exclude))
}

// The expenses behind the view, a row, or one cell of a split view, in a sheet.
const LIST = 200
function showExpenses(row = null,column = null) {
  const spec = state.spec, columns = column === null ? null : explore(state.book,spec,state.asOf).columns
  const list = expensesOf(state.book,spec,state.asOf,{row:row?.key ?? null,column:columns ? columns[column].key : null})
  $('#markSheet').close()
  showList('Expenses',row ? row.label+(columns ? ' · '+columns[column].label : '') : 'This view',`${money(list.reduce((n,e)=>n+e.net,0))} · ${expenses(list.length)}`,
    list.map(e=>({name:e.name,amount:money(e.net),meta:[rangeLabel(e.date,e.date)+(e.time ? ' '+e.time : ''),e.category,e.payment,e.account,
      e.received ? `${money(e.received)} paid back` : null,e.note || null].filter(Boolean).join(' · ')})))
}
// A list in a sheet: expenses, money in, or accounts at a date. An item with `open` is a button.
function showList(kind,title,total,items) {
  $('#listKind').textContent = kind; $('#listTitle').textContent = title; $('#listTotal').textContent = total
  $('#listItems').replaceChildren(...items.slice(0,LIST).map(i=>{
    const parts = [el('span',{className:'name',textContent:i.name}),el('span',{className:'amount',textContent:i.amount}),el('span',{className:'meta',textContent:i.meta})]
    return el('li',{},i.open ? el('button',{type:'button',className:'row-button',onclick:i.open},parts,el('span',{className:'go',textContent:'›',ariaHidden:'true'})) : parts)
  }))
  $('#listMore').hidden = items.length <= LIST
  $('#listMore').textContent = `Showing the newest ${LIST}. Filter or shorten the period to see the rest.`
  $('#listSheet').showModal()
}

// ---------- Insights ----------
// The full feed: what changed, then how spending is built. Filter by kind, sort, and choose how
// readily things are flagged; each evidence chart opens the data behind any of its points.
const KINDS = {expense:'Unusual',trend:'Trends',price:'Prices',weekday:'Weekday'}
const SORTS = [['money','Most money'],['recent','Newest']]
function insights() {
  const runs = Object.fromEntries(Object.keys(SENSITIVITY).map(k=>[k,findInsights(state.book,state.currency,state.asOf,{sensitivity:k})]))
  const found = runs[state.sensitivity], f = state.insights
  segmented($('#sensitivity'),Object.entries(SENSITIVITY).map(([k,s])=>[k,`${s.label} · ${runs[k].alerts.length}`]),state.sensitivity,
    v=>{ state.sensitivity = v; insights() })
  const present = Object.keys(KINDS).filter(k=>found.alerts.some(a=>a.kind === k))
  if (f.kind !== 'all' && !present.includes(f.kind)) f.kind = 'all'
  $('#insightKinds').replaceChildren(...[['all',`All · ${found.alerts.length}`],...present.map(k=>[k,`${KINDS[k]} · ${found.alerts.filter(a=>a.kind === k).length}`])]
    .map(([k,label])=>el('button',{type:'button',className:'chip choice',textContent:label,ariaPressed:String(f.kind === k),onclick:()=>{ f.kind = k; insights() }})))
  segmented($('#insightSort'),SORTS,f.sort,v=>{ f.sort = v; insights() })
  const shown = found.alerts.filter(a=>f.kind === 'all' || a.kind === f.kind)
  if (f.sort === 'recent') shown.sort((a,b)=>(b.date ?? '').localeCompare(a.date ?? '') || b.impact-a.impact)
  $('#alerts').replaceChildren(...(shown.length ? shown.map(i=>insightCard(i)) : [el('p',{className:'fine',textContent:state.sensitivity === 'cautious' && runs.balanced.alerts.length
    ? 'Nothing is strong enough to flag at this setting. Balanced shows more.' : 'Nothing has changed enough to flag.'})]))
  $('#facts').replaceChildren(...found.facts.map(i=>insightCard(i)))
  $('#factsTitle').hidden = !found.facts.length
  $('#skipped').replaceChildren(...found.skipped.map(s=>el('li',{textContent:`${s.detector}: ${s.reason}.`})))
  $('#skippedBox').hidden = !found.skipped.length
}

// One insight: what it says, its evidence as a chart to read and open, how it was found, and Explore.
function insightCard(i,{compact = false} = {}) {
  const c = i.chart
  return el('article',{className:`card insight ${i.direction}`},
    el('h3',{textContent:i.title}),el('p',{className:'detail',textContent:i.detail}),
    !compact && c?.values.some(v=>v) ? chart({type:c.type,format:money,label:i.title,height:c.type === 'line' ? 110 : 100,
      points:c.values.map((v,k)=>({label:c.labels[k],value:v,highlight:[c.highlight].flat().includes(k),
        action:c.views?.[k] ? ()=>openInExplore(c.views[k]) : null,actionLabel:'Open in Explore →'}))}) : null,
    !compact ? el('details',{className:'method'},el('summary',{textContent:'How this was found'}),el('p',{textContent:i.method})) : null,
    i.view ? el('button',{type:'button',className:'link explore-link',textContent:'Explore the data →',onclick:()=>openInExplore(i.view)}) : null,
    compact && KINDS[i.kind] ? el('button',{type:'button',className:'link explore-link',textContent:`More like this (${KINDS[i.kind]}) →`,
      onclick:()=>{ state.insights.kind = i.kind; go('insights',{top:true}) }}) : null)
}
function openInExplore(view) {
  go('explore',{top:true,before:()=>change({...defaultSpec(state.currency),...view})})
}

// ---------- Settings ----------
const releaseDate = date => rangeLabel(date,date)
function settings() {
  $('#versionName').textContent = `Recorder Lab v${VERSION}`
  $('#versionDate').textContent = `Released ${releaseDate(RELEASES[0].date)}`
  $('#releases').replaceChildren(...RELEASES.map(r=>el('li',{},
    el('span',{className:'name',textContent:`v${r.version}`+(r.version === VERSION ? ' · this version' : '')}),
    el('span',{className:'amount',textContent:releaseDate(r.date)}),
    el('span',{className:'meta',textContent:r.notes.join('. ')+'.'}))))
}
// Reads the newest release's version from the server's sw.js; the page's own version is VERSION.
async function checkForUpdate() {
  const status = $('#updateStatus'); status.textContent = 'Checking…'; $('#reload').hidden = true
  let newest
  try { newest = Number((await (await fetch('sw.js',{cache:'no-store'})).text()).match(/recorder-lab-v(\d+)/)?.[1]) }
  catch { status.textContent = 'Couldn’t check: you seem to be offline. The app still works.'; return }
  if (!newest || newest <= VERSION) { status.textContent = `You have the newest version (v${VERSION}).`; return }
  status.textContent = `v${newest} is available. Getting it…`
  const registration = await navigator.serviceWorker?.getRegistration()
  await registration?.update()
  status.textContent = `v${newest} is ready. Reload to use it.`; $('#reload').hidden = false
}

// ---------- Ask ----------
function askQuestion(text) {
  const r = ask(text,state.book,state.vocab,state.asOf,state.currency)
  $('#answers').prepend(answerCard(text,r))
}
// An answer: its rows open in Explore, and follow-ups ask the next question without typing.
function answerCard(text,r) {
  const card = el('article',{className:'card answer'},el('p',{className:'question',textContent:text}))
  if (!r.ok) {
    card.classList.add('refused')
    card.append(el('p',{textContent:r.reason}),el('p',{className:'fine',textContent:'Try one of the examples above, or use a name exactly as it appears in Recorder.'}))
    return card
  }
  const fmt = n => format(n,r.query.currency)
  card.append(el('p',{className:'reply',textContent:r.answer.text}))
  if (r.answer.rows.length) {
    const max = r.answer.scale || 1
    card.append(el('ul',{className:'bars small'},r.answer.rows.map((row,i)=>{
      const fill = el('span',{className:'fill'}); fill.style.setProperty('--w',`${Math.max(2,row.amount/max*100)}%`)
      return el('li',{},el('button',{type:'button',className:'mark',ariaLabel:`${row.label}: ${fmt(row.amount)}. Open in Explore`,onclick:()=>openInExplore(answerView(r.query,i,row.label))},
        el('span',{className:'bar-head'},el('span',{className:'name',textContent:row.label}),el('span',{className:'amount',textContent:fmt(row.amount)+' ›'})),
        el('span',{className:'track'},fill),row.detail ? el('span',{className:'meta',textContent:row.detail}) : null))
    })),el('p',{className:'fine tap-note',textContent:'Tap a row to open it in Explore.'}))
  }
  card.append(el('div',{className:'chips understood'},el('span',{className:'chips-label',textContent:'Understood as'}),r.chips.map(c=>el('span',{className:'chip',textContent:c}))))
  const next = followUps(r.query,state.asOf)
  if (next.length) card.append(el('div',{className:'chips follow'},el('span',{className:'chips-label',textContent:'Ask next'}),
    next.map(n=>el('button',{type:'button',className:'chip',textContent:n.label,onclick:()=>{
      const follow = {ok:true,query:n.query,answer:answerQuery(state.book,n.query),chips:understood(n.query)}
      card.before(answerCard(`${text} → ${n.label}`,follow)); scrollTo({top:$('#answers').offsetTop-80,behavior:'smooth'})
    }}))))
  card.append(el('button',{type:'button',className:'link explore-link',textContent:'Open in Explore →',onclick:()=>openInExplore(specFromQuery(r.query))}))
  return card
}

// ---------- Add ----------
const fill = (select,options,value) => select.replaceChildren(...options.map(([v,label])=>el('option',{value:v,textContent:label,selected:v === (value ?? '')})))
function draftFromText() {
  const text = $('#entryInput').value
  const form = $('#draft')
  if (!text.trim()) { form.hidden = true; return }
  const {draft,missing} = parseEntry(text,state.book,state.vocab,state.asOf,state.currency)
  form.hidden = false
  form.name.value = draft.name; form.date.value = draft.date; form.time.value = draft.time; form.category.value = draft.category ?? ''
  form.amount.value = draft.amount ? decimal(draft.amount,draft.currency) : ''
  fill(form.currency,state.book.currencies.map(c=>[c,c]),draft.currency)
  fill(form.payment,[['','None'],...state.book.payments.map(p=>[p,p])],draft.payment)
  fill(form.account,[['','None'],...state.book.accounts.filter(a=>!a.archived).map(a=>[a.name,`${a.name} (${a.currency})`])],draft.account)
  const note = $('#draftMissing')
  note.hidden = !missing.length
  note.textContent = missing.length ? 'Check: '+missing.join(', ')+'.' : ''
}
function addDraft(event) {
  event.preventDefault()
  const form = $('#draft'), currency = form.currency.value
  const amount = parseAmount(form.amount.value.trim(),currency)
  if (!amount) return toast('Enter the amount, like 12.50.')
  const account = state.book.accounts.find(a=>a.name === form.account.value)
  if (account && account.currency !== currency) return toast(`${account.name} holds ${account.currency}, not ${currency}.`)
  state.drafts.push({date:form.date.value,time:form.time.value,name:form.name.value.trim(),category:form.category.value.trim(),
    payment:form.payment.value || null,account:form.account.value || null,currency,amount,note:''})
  $('#entryInput').value = ''; form.hidden = true; drafts(); $('#entryInput').focus()
}
function drafts() {
  $('#draftsBox').hidden = !state.drafts.length
  $('#drafts').replaceChildren(...state.drafts.map((d,i)=>el('li',{},
    el('span',{className:'name',textContent:d.name}),el('span',{className:'amount',textContent:format(d.amount,d.currency)}),
    el('span',{className:'meta',textContent:[rangeLabel(d.date,d.date)+(d.time ? ' '+d.time : ''),d.category,d.payment,d.account].filter(Boolean).join(' · ')}),
    el('button',{type:'button',className:'remove',ariaLabel:'Remove '+d.name,textContent:'×',onclick:()=>{ state.drafts.splice(i,1); drafts() }}))))
  $('#exportDrafts').textContent = `Export ${state.drafts.length} for Recorder`
}
// The Share sheet on iPhone (Save to Files, AirDrop), or a download elsewhere.
async function exportDrafts() {
  const name = `recorder-lab-${localToday()}.csv`, file = new File([draftsCSV(state.drafts)],name,{type:'text/csv'})
  if (navigator.canShare?.({files:[file]})) {
    try { await navigator.share({files:[file],title:name}); return } catch (error) { if (error.name === 'AbortError') return }
  }
  const a = el('a',{href:URL.createObjectURL(file),download:name}); document.body.append(a); a.click(); a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}

// ---------- Frame ----------
// Every move between pages is a step in the browser's history, so Back, the back button and a swipe
// from the left edge return to the page before, where it was scrolled to. A step only names a page;
// an Explore view's choices stay in memory (`trail`), never in stored history.
// Tabs ease in from the side of their tab; opening something deeper (Explore from a chart, Settings,
// Add, all insights) slides it in over the page it came from, and going back slides it off again.
const ORDER = ['overview','insights','explore','ask']
const SHORT = {overview:'Overview',insights:'Insights',explore:'Explore',ask:'Ask',add:'Add',settings:'Settings'}
const trail = new Map(), scrolls = new Map()
const section = page => $(`main > section[data-page=${page}]`)
const here = () => history.state?.lab ? history.state : {lab:1,idx:0,page:state.page,via:'root',back:null,scroll:0}
const columnTop = node => node.getBoundingClientRect().top+scrollY
const titleOf = page => state.book || page === 'settings' ? PAGES[page] : 'Recorder Lab'
// The step being left keeps its scroll and its Explore view.
function remember() { const s = here(); trail.set(s.idx,state.spec); history.replaceState({...s,scroll:scrollY},'') }
function go(page,{top = false,via = 'drill',before = null} = {}) {
  settle()
  const from = state.page
  if (from === page && !top) return scrollTo({top:0,behavior:'smooth'})
  remember()
  const was = here(), old = section(from), oldScroll = scrollY, colTop = old && !old.hidden ? columnTop(old) : null
  before?.()
  state.scroll[from] = oldScroll
  const scroll = top || via !== 'tab' ? 0 : state.scroll[page] ?? 0
  history.pushState({lab:1,idx:was.idx+1,page,via,scroll,back:{page:from,scroll:oldScroll}},'')
  trail.set(was.idx+1,state.spec); scrolls.delete(was.idx+1)
  state.page = page; render()
  const next = section(page)
  if (via === 'drill' && state.book && colTop !== null && next && !next.hidden && next !== old && !reduced()) {
    const st = stage(next,old,{top:colTop,overScroll:scroll,underScroll:oldScroll,titles:[titleOf(page),titleOf(from)]})
    st.after = {hide:old,scroll}; st.set(1); requestAnimationFrame(()=>st.go(0).then(()=>st.end(st.after)))
    return
  }
  scrollTo(0,scroll)
  const a = ORDER.indexOf(from), b = ORDER.indexOf(page)
  if (next && !next.hidden) enter(next,a < 0 || b < 0 || a === b ? 0 : Math.sign(b-a))
}
// Arriving at a step from the history: Back, Forward, the back button, or a swipe.
let swiped = null
addEventListener('popstate',event=>{
  const s = event.state
  if (!s?.lab) return
  if (!swiped) settle()
  for (const d of $$('dialog[open]')) d.close()
  const from = state.page, old = section(from), oldScroll = scrollY, colTop = old && !old.hidden ? columnTop(old) : null
  const forward = s.idx > (shown ?? 0)
  // The step being left can't be rewritten any more, so its view and scroll are kept in memory.
  if (shown !== null) { trail.set(shown,state.spec); scrolls.set(shown,oldScroll) }
  const scroll = scrolls.get(s.idx) ?? s.scroll ?? 0
  state.page = s.page
  if (s.page === 'explore' && trail.has(s.idx)) state.spec = trail.get(s.idx)
  if (swiped) { const st = swiped; swiped = null; render(); st.end({hide:from === s.page ? null : old,scroll}); return }
  render()
  const next = section(s.page)
  // Safari may already have animated its own swipe; then the page just appears.
  if (event.hasUAVisualTransition || !state.book || colTop === null || !next || next.hidden || next === old || reduced()) {
    scrollTo(0,scroll); if (next && !next.hidden && !event.hasUAVisualTransition) enter(next); return
  }
  const st = forward ? stage(next,old,{top:colTop,overScroll:scroll,underScroll:oldScroll,titles:[titleOf(s.page),titleOf(from)]})
    : stage(old,next,{top:colTop,overScroll:oldScroll,underScroll:scroll,titles:[titleOf(from),titleOf(s.page)]})
  st.after = {hide:old,scroll}; st.set(forward ? 1 : 0)
  requestAnimationFrame(()=>st.go(forward ? 0 : 1).then(()=>st.end(st.after)))
})
// The page beneath is drawn ahead of time, so a swipe can show it from the first frame.
let prepared = null, prepTimer = 0
function prepareBack() {
  prepared = null; clearTimeout(prepTimer)
  prepTimer = setTimeout(drawBack,800)
}
function drawBack() {
  const s = here()
  if (!state.book || !s.back || s.back.page === state.page || prepared === s.idx) return
  const keep = state.spec
  if (s.back.page === 'explore' && trail.has(s.idx-1)) state.spec = trail.get(s.idx-1)
  try { ({overview,explore:exploreView,insights,settings,ask:()=>{},add:()=>{}})[s.back.page]?.() } finally { state.spec = keep }
  prepared = s.idx
}
edgeSwipe(()=>{
  const s = here(), from = state.page, old = section(from)
  if (!state.book || !s.idx || !s.back || s.back.page === from || !old || old.hidden) return null
  const under = section(s.back.page)
  if (!under) return null
  clearTimeout(prepTimer); drawBack()
  remember()
  const scroll = scrollY, st = stage(old,under,{top:columnTop(old),overScroll:scroll,underScroll:scrolls.get(s.idx-1) ?? s.back.scroll ?? 0,titles:[titleOf(from),titleOf(s.back.page)]})
  st.after = {hide:under,scroll}
  return {set:st.set,
    commit:v=>st.go(1,{velocity:v}).then(()=>{ swiped = st; history.back() }),
    cancel:v=>st.go(0,{velocity:v}).then(()=>st.end(st.after))}
})
// The back button shows where it goes, for steps that went deeper rather than across the tabs.
let shown = null
function showBack() {
  const s = here(), b = $('#back'), show = !!(state.book && s.idx > 0 && s.via === 'drill' && s.back)
  shown = s.idx
  if (show) { $('#backLabel').textContent = SHORT[s.back.page]; b.setAttribute('aria-label',`Back to ${SHORT[s.back.page]}`) }
  if (show && b.hidden) { b.hidden = false; enter(b) } else b.hidden = !show
}
function render() { draw(); showBack(); prepareBack() }
function draw() {
  const ready = !!state.book, free = state.page === 'settings'
  $('#welcome').hidden = ready || free; $('#tabs').hidden = !ready; $('#currency').hidden = !ready || state.book.currencies.length < 2
  $('#title').textContent = ready || free ? PAGES[state.page] : 'Recorder Lab'
  for (const s of $$('main > section[data-page]')) s.hidden = !(ready || free) || s.dataset.page !== state.page
  $('#settingsButton').toggleAttribute('aria-pressed',free)
  for (const b of $$('#tabs button')) b.toggleAttribute('aria-current',b.dataset.page === state.page)
  $('#dataStatus').textContent = !ready ? 'No data open.' : state.sample ? 'Showing made-up sample data.'
    : `Your backup: ${state.book.expenses.length} expenses, ${state.book.accounts.length} accounts.`
  $('#forget').hidden = !ready || state.sample
  if (free) { settings(); $('#currency').hidden = true; return }
  if (!ready) return
  fill($('#currency'),state.book.currencies.map(c=>[c,c]),state.currency)
  ;({overview,explore:exploreView,insights,ask:()=>{},add:()=>{}})[state.page]()
}

async function openFile(input) {
  const [file] = input.files
  input.value = ''
  if (!file) return
  const text = await file.text()
  try { use(text) } catch (error) { toast(error instanceof BackupError ? error.message : 'That file could not be read.'); return }
  try { await saveBackup(text) } catch { toast('Opened, but this browser would not keep it for next time.') }
  $('#dataSheet').close(); toast('Backup opened. It stays on this device.')
}

for (const input of $$('.file-input')) input.addEventListener('change',()=>openFile(input))
for (const b of $$('[data-action=sample]')) b.addEventListener('click',()=>{ useSample(); $('#dataSheet').close() })
// The data sheet, always opened through here so what it shows is current.
function openDataSheet() {
  $('#asOf').value = state.asOf
  $('#openAdd').hidden = !state.book
  $('#openAdd').textContent = 'Add expenses for Recorder'+(state.drafts.length ? ` (${state.drafts.length} waiting)` : '')
  $('#dataSheet').showModal()
}
for (const b of $$('[data-action=data]')) b.addEventListener('click',openDataSheet)
$('#dataButton').addEventListener('click',openDataSheet)
$('#forget').addEventListener('click',async()=>{
  if (!confirm('Forget the backup stored in this browser? Your data in Recorder is not touched.')) return
  await forgetBackup(); Object.assign(state,{book:null,vocab:null,spec:null,history:[],drafts:[]}); $('#answers').replaceChildren(); drafts(); render(); $('#dataSheet').close()
  toast('Forgotten. Nothing of your backup is left in this browser.')
})
$('#asOf').addEventListener('change',()=>{ state.asOf = $('#asOf').value || localToday(); render() })
$('#currency').addEventListener('change',()=>{ state.currency = $('#currency').value; state.spec = {...state.spec,currency:state.currency}; render() })
for (const b of $$('#tabs button')) b.addEventListener('click',()=>{
  if (state.page !== b.dataset.page) play(b.querySelector('svg'),[{transform:'scale(.8)'},{transform:'scale(1.1)',offset:.6},{transform:'scale(1)'}],{duration:320})
  go(b.dataset.page,{via:'tab'})
})
// Add isn't a tab: it is about getting data into Recorder, so it opens from the data sheet.
$('#openAdd').addEventListener('click',()=>{ $('#dataSheet').close(); go('add',{top:true}) })
// The gear opens Settings; pressed again it goes back where it came from.
$('#settingsButton').addEventListener('click',()=>{
  if (state.page === 'settings' && here().back && here().via === 'drill') history.back()
  else go(state.page === 'settings' ? 'overview' : 'settings',{top:true})
})
$('#back').addEventListener('click',()=>history.back())
$('#checkUpdate').addEventListener('click',checkForUpdate)
$('#reload').addEventListener('click',()=>location.reload())
$('#openData').addEventListener('click',openDataSheet)
$('#allInsights').addEventListener('click',()=>go('insights',{top:true}))
$('#monthPrev').addEventListener('click',()=>stepMonth(-1))
$('#monthNext').addEventListener('click',()=>stepMonth(1))
$('#monthToday').addEventListener('click',()=>{ state.asOf = localToday(); render() })
$('#xRows').addEventListener('change',()=>change({...state.spec,rows:$('#xRows').value || null,sort:null,chart:null}))
$('#xMeasure').addEventListener('change',()=>change({...state.spec,measure:$('#xMeasure').value}))
$('#xPeriod').addEventListener('change',()=>{
  const v = $('#xPeriod').value
  change({...state.spec,period:v === 'custom' ? {start:monthStart(monthOf(state.asOf)),end:state.asOf} : v})
})
for (const input of [$('#xStart'),$('#xEnd')]) input.addEventListener('change',()=>{
  if ($('#xStart').value && $('#xEnd').value) change({...state.spec,period:{start:$('#xStart').value,end:$('#xEnd').value}})
})
$('#xSort').addEventListener('click',()=>change({...state.spec,sort:sortOf(state.spec) === 'value' ? 'natural' : 'value'}))
// The currency is a page setting, not part of a view's history: undo keeps the one now chosen.
$('#xUndo').addEventListener('click',()=>{ if (state.history.length) { state.spec = {...state.history.pop(),currency:state.currency}; exploreView() } })
$('#markKeep').addEventListener('click',()=>markFilter(false))
$('#markDrill').addEventListener('click',()=>{ $('#markSheet').close(); change(drill(state.spec,marked.row)) })
$('#markShow').addEventListener('click',()=>showExpenses(marked.row,marked.col ? explore(state.book,state.spec,state.asOf).columns.indexOf(marked.col) : null))
$('#xShowAll').addEventListener('click',()=>showExpenses())
$('#xSplit').addEventListener('change',()=>change({...state.spec,split:$('#xSplit').value || null,chart:null}))
$('#markExclude').addEventListener('click',()=>markFilter(true))
$('#askForm').addEventListener('submit',event=>{ event.preventDefault(); const text = $('#askInput').value.trim(); if (text) { askQuestion(text); $('#askInput').value = '' } })
$('#examples').append(...EXAMPLES.map(text=>el('button',{type:'button',className:'chip',textContent:text,onclick:()=>askQuestion(text)})))
$('#entryInput').addEventListener('input',draftFromText)
$('#entryForm').addEventListener('submit',event=>{ event.preventDefault(); if (!$('#draft').hidden) $('#draft').requestSubmit() })
$('#draft').addEventListener('submit',addDraft)
$('#exportDrafts').addEventListener('click',exportDrafts)
$('#clearDrafts').addEventListener('click',()=>{ if (confirm('Clear the list? Nothing has been added to Recorder yet.')) { state.drafts = []; drafts() } })

sheets(); pressable(); disclosures(); largeTitle($('header'))
// A reload keeps the page it was on; its history steps are still there to go back through.
if (history.state?.lab) state.page = history.state.page
else history.replaceState(here(),'')

if ('serviceWorker' in navigator) {
  // A release installs in the background and takes over; this page keeps running the old code until
  // it reloads, so say so. The first install (no controller yet) is not an update.
  const updating = !!navigator.serviceWorker.controller
  navigator.serviceWorker.addEventListener('controllerchange',()=>{ if (updating) { toast('A new version is ready. Reload to use it.'); $('#reload').hidden = false } })
  navigator.serviceWorker.register('sw.js')
}
try { const text = await savedBackup(); if (text) use(text); else render() } catch { render() }
