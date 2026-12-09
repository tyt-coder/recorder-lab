// Recorder Lab in the browser. The backup is read here and kept only in this browser's IndexedDB;
// nothing is sent anywhere. Logic lives in lib/; this file only draws and wires up the page.
import {investments as investmentRows,netWorth,netWorthSeries,savings} from './lib/accounts.js'
import {monthlyTotals} from './lib/analysis.js'
import {ask,EXAMPLES} from './lib/ask.js'
import {draftsCSV} from './lib/csv.js'
import {addDays,localToday,monthKeys,monthLabel,monthOf,monthStart,parts,rangeLabel,shiftMonth} from './lib/dates.js'
import {DIMENSIONS,MEASURES,OTHER,PERIODS,SPLITS,addFilter,chartOf,chartsFor,defaultSpec,drill,drillLabel,expensesOf,explore,filterLabel,removeFilter,sortOf,specFromQuery,splitOf} from './lib/explore.js'
import {parseEntry} from './lib/entry.js'
import {insights as findInsights} from './lib/insights.js'
import {BackupError,loadBackup} from './lib/load.js'
import {vocabulary} from './lib/match.js'
import {decimal,format,parseAmount} from './lib/money.js'
import {sampleBackup} from './lib/sample.js'
import {RELEASES,VERSION} from './lib/version.js'

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)]
const el = (tag,props = {},...children) => { const e = Object.assign(document.createElement(tag),props); e.append(...children.flat().filter(c=>c !== null && c !== undefined)); return e }
const state = {book:null,vocab:null,sample:false,currency:null,asOf:localToday(),page:'overview',spec:null,history:[],drafts:[]}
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

function toast(message) {
  const t = $('#toast'); t.textContent = message; t.hidden = false
  clearTimeout(toast.timer); toast.timer = setTimeout(()=>{ t.hidden = true },3200)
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
// This month and why: where it is heading, what drove it, and the few insights most worth a look.
function overview() {
  $('#sampleBanner').hidden = !state.sample
  const found = findInsights(state.book,state.currency,state.asOf), f = found.forecast
  const range = f.enough ? `Between ${decimal(f.low,state.currency)} and ${decimal(f.high,state.currency)}` : 'Needs 3 complete months of history'
  $('#forecast').replaceChildren(
    tile('Spent this month',money(f.soFar),`Day ${f.day} of ${f.days}`),
    tile('Month end, likely',f.enough ? money(f.likely) : '—',range,f.enough && f.likely > f.typical ? 'up' : null),
    tile('Typical month',f.enough ? money(f.typical) : '—',f.enough ? `Median of the last ${f.months} complete months` : 'Not enough history yet'))
  $('#monthWhy').replaceChildren(...(found.month ? [insightCard(found.month)] : []))
  const top = found.alerts.slice(0,3)
  $('#topInsights').replaceChildren(...(top.length ? top.map(i=>insightCard(i,{compact:true})) : [el('p',{className:'fine',textContent:'Nothing stands out right now.'})]))
  $('#allInsights').hidden = !found.alerts.length && !found.facts.length
  $('#allInsights').textContent = `All insights (${found.alerts.length+found.facts.length})`
  const first = state.book.expenses.reduce((m,e)=>e.date < m ? e.date : m,state.asOf)
  const months = monthKeys(monthOf(first) > shiftMonth(monthOf(state.asOf),-11) ? monthOf(first) : shiftMonth(monthOf(state.asOf),-11),monthOf(state.asOf))
  barChart($('#monthChart'),monthlyTotals(state.book.expenses,state.currency,months))
  $('#asOfNote').textContent = state.asOf === localToday() ? '' : `As of ${rangeLabel(state.asOf,state.asOf)}.`
  moneyView()
}

// Money in against spending, and what you own: the side of the money that isn't spending.
function moneyView() {
  const s = savings(state.book,state.currency,state.asOf)
  $('#flowSection').hidden = !s.in
  if (s.in) {
    const n = s.months.length
    $('#flowTiles').replaceChildren(
      tile('Kept',s.rate === null ? '—' : `${Math.round(s.rate*100)}%`,`of money in, over ${n} complete month${n === 1 ? '' : 's'}`,s.saved < 0 ? 'up' : null),
      tile('Money in',money(s.in),`${money(Math.round(s.in/n))} a month`),
      tile('Spent',money(s.out),`${money(Math.round(s.out/n))} a month`))
    $('#flowChart').replaceChildren(miniChart({type:'bars',labels:s.months.map(m=>monthLabel(m.month).slice(0,3)),values:s.months.map(m=>m.saved)},120))
  }
  const live = state.book.accounts.filter(a=>!a.archived && a.currency === state.currency)
  $('#worthSection').hidden = !live.length
  if (!live.length) return
  const now = netWorth(state.book,state.currency,state.asOf)
  const months = monthKeys(shiftMonth(monthOf(state.asOf),-12),monthOf(state.asOf))
  // The same year as the net worth insight: today against the same date a year ago.
  const series = netWorthSeries(state.book,state.currency,months), year = now.net-netWorth(state.book,state.currency,addDays(state.asOf,-365)).net
  $('#worthTiles').replaceChildren(...[
    tile('Net worth',money(now.net),`${year >= 0 ? '+' : '−'}${money(Math.abs(year))} in a year`),
    tile('Cash',money(now.cash),'Accounts and cards'),
    live.some(a=>a.type === 'investment') ? tile('Investments',money(now.investments),'Latest values') : null].filter(Boolean))
  $('#worthChart').replaceChildren(miniChart({type:'line',labels:months.map(m=>monthLabel(m).slice(0,3)),values:series.map(p=>p.net)},120))
  const held = investmentRows(state.book,state.currency,state.asOf)
  $('#holdings').replaceChildren(...held.map(h=>el('li',{},
    el('span',{className:'name',textContent:h.name}),el('span',{className:'amount',textContent:money(h.value)}),
    el('span',{className:'meta',textContent:[
      h.percent === null ? null : `${h.gain >= 0 ? '+' : '−'}${money(Math.abs(h.gain))} (${h.percent.toFixed(1)}%) on ${money(h.invested)} invested`,
      h.updated ? `updated ${rangeLabel(h.updated,h.updated)}` : 'never updated'].filter(Boolean).join(' · ')},
      h.due ? el('span',{className:'due',textContent:' · value update due in Recorder'}) : null))))
  $('#holdingsTitle').hidden = !held.length
}
const tile = (label,value,note,tone) => el('div',{className:'tile'},el('span',{className:'tile-label',textContent:label}),
  el('strong',{className:'tile-value',textContent:value}),el('span',{className:'tile-note'+(tone ? ' '+tone : ''),textContent:note}))

function barChart(svg,rows) {
  const w = 340, h = 180, top = 18, bottom = 22, max = Math.max(...rows.map(r=>r.amount),1), step = w/rows.length
  const ns = 'http://www.w3.org/2000/svg', node = (tag,attrs,text) => { const n = document.createElementNS(ns,tag); for (const k in attrs) n.setAttribute(k,attrs[k]); if (text) n.textContent = text; return n }
  svg.setAttribute('viewBox',`0 0 ${w} ${h}`); svg.replaceChildren()
  rows.forEach((r,i)=>{
    const bh = Math.round((h-top-bottom)*r.amount/max), x = i*step+step*0.18, current = i === rows.length-1
    const bar = node('rect',{x,y:h-bottom-bh,width:step*0.64,height:Math.max(bh,1),rx:3,class:current ? 'bar current' : 'bar'})
    bar.append(node('title',{},`${monthLabel(r.month)}: ${money(r.amount)}`))
    svg.append(bar)
    const [,m] = parts(r.month+'-01')
    svg.append(node('text',{x:x+step*0.32,y:h-6,class:'axis'},'JFMAMJJASOND'[m-1]))
  })
  const best = rows.reduce((a,b)=>b.amount > a.amount ? b : a)
  svg.append(node('text',{x:4,y:12,class:'axis'},`max ${money(best.amount)} · ${monthLabel(best.month)}`))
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
  const total = list.reduce((n,e)=>n+e.net,0)
  $('#listTitle').textContent = row ? row.label+(columns ? ' · '+columns[column].label : '') : 'This view'
  $('#listTotal').textContent = `${money(total)} · ${expenses(list.length)}`
  $('#listItems').replaceChildren(...list.slice(0,LIST).map(e=>el('li',{},
    el('span',{className:'name',textContent:e.name}),el('span',{className:'amount',textContent:money(e.net)}),
    el('span',{className:'meta',textContent:[rangeLabel(e.date,e.date)+(e.time ? ' '+e.time : ''),e.category,e.payment,e.account,
      e.received ? `${money(e.received)} paid back` : null,e.note || null].filter(Boolean).join(' · ')}))))
  $('#listMore').hidden = list.length <= LIST
  $('#listMore').textContent = `Showing the newest ${LIST}. Filter or shorten the period to see the rest.`
  $('#markSheet').close(); $('#listSheet').showModal()
}

// ---------- Insights ----------
// The full feed: what changed (ranked by money a month at stake), then how spending is built.
function insights() {
  const found = findInsights(state.book,state.currency,state.asOf)
  $('#alerts').replaceChildren(...(found.alerts.length ? found.alerts.map(i=>insightCard(i)) : [el('p',{className:'fine',textContent:'Nothing has changed enough to flag.'})]))
  $('#facts').replaceChildren(...found.facts.map(i=>insightCard(i)))
  $('#factsTitle').hidden = !found.facts.length
  $('#skipped').replaceChildren(...found.skipped.map(s=>el('li',{textContent:`${s.detector}: ${s.reason}.`})))
  $('#skippedBox').hidden = !found.skipped.length
}

// One insight: what it says, a small chart of the evidence, how it was found, and a way into Explore.
function insightCard(i,{compact = false} = {}) {
  return el('article',{className:`card insight ${i.direction}`},
    el('h3',{textContent:i.title}),el('p',{className:'detail',textContent:i.detail}),
    !compact && i.chart?.values.some(v=>v) ? miniChart(i.chart) : null,
    !compact ? el('details',{className:'method'},el('summary',{textContent:'How this was found'}),el('p',{textContent:i.method})) : null,
    i.view ? el('button',{type:'button',className:'link explore-link',textContent:'Explore the data →',onclick:()=>openInExplore(i.view)}) : null)
}
function miniChart({type,labels,values,highlight},h = 86) {
  const w = 320, top = 6, bottom = 16, side = 4
  const svg = svgNode('svg',{viewBox:`0 0 ${w} ${h}`,class:'mini',role:'img','aria-label':labels.map((l,k)=>`${l} ${money(values[k])}`).join(', ')})
  // Bars start at zero; a line shows change, so it spans only its own values.
  const floor = type === 'line' ? Math.min(...values) : 0, max = Math.max(...values,floor), min = Math.min(...values,floor), span = max-min || 1, y = v => top+(h-top-bottom)*(max-v)/span
  const step = (w-2*side)/values.length
  if (type === 'line') {
    const x = k => side+step*(k+0.5), points = values.map((v,k)=>`${x(k)},${y(v)}`).join(' ')
    svg.append(svgNode('polyline',{points,class:'mini-line'}),svgNode('circle',{cx:x(values.length-1),cy:y(values.at(-1)),r:3,class:'mini-dot'}))
  } else values.forEach((v,k)=>{
    const bh = Math.max(Math.abs(y(v)-y(0)),1)
    svg.append(svgNode('rect',{x:side+step*k+step*0.15,y:y(Math.max(v,0)),width:step*0.7,height:bh,rx:2,class:[highlight].flat().includes(k) ? 'mini-bar on' : 'mini-bar'}))
  })
  if (type !== 'line' && min < 0) svg.append(svgNode('line',{x1:side,x2:w-side,y1:y(0),y2:y(0),class:'mini-base'}))
  const every = Math.ceil(labels.length/6)
  labels.forEach((l,k)=>{ if (k % every === 0 || k === labels.length-1) svg.append(svgNode('text',{x:side+step*(k+0.5),y:h-3,class:'axis'},l.length > 12 ? l.slice(0,11)+'…' : l)) })
  return svg
}
function openInExplore(view) {
  state.page = 'explore'
  change({...defaultSpec(state.currency),...view})
  render(); scrollTo(0,0)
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
  const card = el('article',{className:'card answer'},el('p',{className:'question',textContent:text}))
  if (!r.ok) {
    card.classList.add('refused')
    card.append(el('p',{textContent:r.reason}),el('p',{className:'fine',textContent:'Try one of the examples above, or use a name exactly as it appears in Recorder.'}))
  } else {
    card.append(el('p',{className:'reply',textContent:r.answer.text}))
    if (r.answer.rows.length) {
      const max = r.answer.scale || 1
      card.append(el('ul',{className:'bars small'},r.answer.rows.map(row=>{
        const fill = el('span',{className:'fill'}); fill.style.setProperty('--w',`${Math.max(2,row.amount/max*100)}%`)
        return el('li',{},el('span',{className:'bar-head'},el('span',{className:'name',textContent:row.label}),el('span',{className:'amount',textContent:money(row.amount)})),
          el('span',{className:'track'},fill),row.detail ? el('span',{className:'meta',textContent:row.detail}) : null)
      })))
    }
    card.append(el('div',{className:'chips understood'},el('span',{className:'chips-label',textContent:'Understood as'}),r.chips.map(c=>el('span',{className:'chip',textContent:c}))))
    card.append(el('button',{type:'button',className:'link explore-link',textContent:'Open in Explore →',onclick:()=>openInExplore(specFromQuery(r.query))}))
  }
  $('#answers').prepend(card)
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
function render() {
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
for (const b of $$('#tabs button')) b.addEventListener('click',()=>{ state.page = b.dataset.page; render(); scrollTo(0,0) })
// Add isn't a tab: it is about getting data into Recorder, so it opens from the data sheet.
$('#openAdd').addEventListener('click',()=>{ $('#dataSheet').close(); state.page = 'add'; render(); scrollTo(0,0) })
$('#settingsButton').addEventListener('click',()=>{ state.page = state.page === 'settings' ? 'overview' : 'settings'; render(); scrollTo(0,0) })
$('#checkUpdate').addEventListener('click',checkForUpdate)
$('#reload').addEventListener('click',()=>location.reload())
$('#openData').addEventListener('click',openDataSheet)
$('#allInsights').addEventListener('click',()=>{ state.page = 'insights'; render(); scrollTo(0,0) })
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

if ('serviceWorker' in navigator) {
  // A release installs in the background and takes over; this page keeps running the old code until
  // it reloads, so say so. The first install (no controller yet) is not an update.
  const updating = !!navigator.serviceWorker.controller
  navigator.serviceWorker.addEventListener('controllerchange',()=>{ if (updating) { toast('A new version is ready. Reload to use it.'); $('#reload').hidden = false } })
  navigator.serviceWorker.register('sw.js')
}
try { const text = await savedBackup(); if (text) use(text); else render() } catch { render() }
