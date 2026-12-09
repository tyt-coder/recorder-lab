// Recorder Lab in the browser. The backup is read here and kept only in this browser's IndexedDB;
// nothing is sent anywhere. Logic lives in lib/; this file only draws and wires up the page.
import {byGroup,inRange,monthForecast,monthlyTotals,recurringCandidates,spent,sum,unusualGroups} from './lib/analysis.js'
import {ask,EXAMPLES} from './lib/ask.js'
import {draftsCSV} from './lib/csv.js'
import {localToday,monthKeys,monthLabel,monthOf,monthStart,parts,rangeLabel,shiftMonth} from './lib/dates.js'
import {parseEntry} from './lib/entry.js'
import {BackupError,loadBackup} from './lib/load.js'
import {vocabulary} from './lib/match.js'
import {decimal,format,parseAmount} from './lib/money.js'
import {sampleBackup} from './lib/sample.js'

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)]
const el = (tag,props = {},...children) => { const e = Object.assign(document.createElement(tag),props); e.append(...children.flat().filter(c=>c !== null && c !== undefined)); return e }
const state = {book:null,vocab:null,sample:false,currency:null,asOf:localToday(),page:'overview',field:'category',drafts:[]}
const money = n => format(n,state.currency)
const PAGES = {overview:'Overview',breakdown:'Breakdown',insights:'Insights',ask:'Ask your money',add:'Add expenses'}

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
  render()
}
const useSample = () => use(JSON.stringify(sampleBackup(state.asOf)),{sample:true})

// ---------- Overview ----------
function overview() {
  $('#sampleBanner').hidden = !state.sample
  const f = monthForecast(state.book.expenses,state.currency,state.asOf)
  const diff = f.projected-f.typical
  $('#forecast').replaceChildren(
    tile('Spent this month',money(f.soFar),`Day ${f.day} of ${f.days}`),
    tile('On pace for',money(f.projected),f.typical ? `${money(Math.abs(diff))} ${diff > 0 ? 'above' : 'below'} typical` : 'Not enough history yet',diff > 0 && f.typical ? 'up' : 'down'),
    tile('Typical month',money(f.typical),'Median of the 6 months before'))
  const first = state.book.expenses.reduce((m,e)=>e.date < m ? e.date : m,state.asOf)
  const months = monthKeys(monthOf(first) > shiftMonth(monthOf(state.asOf),-11) ? monthOf(first) : shiftMonth(monthOf(state.asOf),-11),monthOf(state.asOf))
  barChart($('#monthChart'),monthlyTotals(state.book.expenses,state.currency,months))
  $('#asOfNote').textContent = state.asOf === localToday() ? '' : `As of ${rangeLabel(state.asOf,state.asOf)}.`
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

// ---------- Breakdown ----------
function breakdown() {
  if (!$('#rangeStart').value) { $('#rangeStart').value = monthStart(monthOf(state.asOf)); $('#rangeEnd').value = state.asOf }
  const start = $('#rangeStart').value, end = $('#rangeEnd').value
  for (const b of $$('#groupBy button')) b.setAttribute('aria-pressed',String(b.dataset.field === state.field))
  const groups = byGroup(state.book.expenses,state.currency,start,end,state.field)
  $('#rangeTotal').textContent = groups.length ? `${money(groups.reduce((n,g)=>n+g.amount,0))} · ${rangeLabel(start,end)}` : `No spending in ${rangeLabel(start,end)}.`
  const max = groups[0]?.amount ?? 1
  $('#groups').replaceChildren(...groups.map(g=>{
    const fill = el('span',{className:'fill'}); fill.style.setProperty('--w',`${Math.max(2,g.amount/max*100)}%`)
    const rows = inRange(spent(state.book.expenses,state.currency),start,end).filter(e=>(e[state.field] ?? 'None') === g.group).sort((a,b)=>b.date.localeCompare(a.date))
    const details = el('details',{},el('summary',{},
      el('span',{className:'bar-head'},el('span',{className:'name',textContent:g.group}),el('span',{className:'amount',textContent:money(g.amount)})),
      el('span',{className:'track'},fill),el('span',{className:'meta',textContent:`${Math.round(g.share*100)}% · ${g.count} expense${g.count === 1 ? '' : 's'}`})),
      el('ul',{className:'rows'},rows.slice(0,200).map(e=>el('li',{},el('span',{textContent:`${rangeLabel(e.date,e.date)} · ${e.name}`}),el('span',{textContent:money(e.net)})))))
    return el('li',{},details)
  }))
}

// ---------- Insights ----------
function insights() {
  const unusual = unusualGroups(state.book.expenses,state.currency,state.asOf)
  $('#unusual').replaceChildren(...(unusual.length ? unusual.map(u=>el('li',{},
    el('span',{className:'name',textContent:u.group}),el('span',{className:'amount',textContent:money(u.amount)}),
    el('span',{className:'meta',textContent:u.times ? `${u.times.toFixed(1)}× the usual ${money(u.usual)}` : 'New this month: usually nothing by now'}))) : [el('li',{className:'empty',textContent:'Nothing unusual this month.'})]))
  const regular = recurringCandidates(state.book.expenses,state.currency,state.book.recurring.map(r=>r.name))
  $('#regulars').replaceChildren(...(regular.length ? regular.map(r=>el('li',{},
    el('span',{className:'name',textContent:r.name}),el('span',{className:'amount',textContent:money(r.typical)}),
    el('span',{className:'meta',textContent:`${r.frequency} · ${r.count} times · last ${rangeLabel(r.last,r.last)} · ${r.category}`}))) : [el('li',{className:'empty',textContent:'No regular expenses found that aren\'t already recurring.'})]))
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
  const ready = !!state.book
  $('#welcome').hidden = ready; $('#tabs').hidden = !ready; $('#currency').hidden = !ready || state.book.currencies.length < 2
  $('#title').textContent = ready ? PAGES[state.page] : 'Recorder Lab'
  for (const s of $$('main > section[data-page]')) s.hidden = !ready || s.dataset.page !== state.page
  for (const b of $$('#tabs button')) b.toggleAttribute('aria-current',b.dataset.page === state.page)
  $('#dataStatus').textContent = !ready ? 'No data open.' : state.sample ? 'Showing made-up sample data.'
    : `Your backup: ${state.book.expenses.length} expenses, ${state.book.accounts.length} accounts.`
  $('#forget').hidden = !ready || state.sample
  if (!ready) return
  fill($('#currency'),state.book.currencies.map(c=>[c,c]),state.currency)
  ;({overview,breakdown,insights,ask:()=>{},add:()=>{}})[state.page]()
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
for (const b of $$('[data-action=data]')) b.addEventListener('click',()=>$('#dataSheet').showModal())
$('#dataButton').addEventListener('click',()=>{ $('#asOf').value = state.asOf; $('#dataSheet').showModal() })
$('#forget').addEventListener('click',async()=>{
  if (!confirm('Forget the backup stored in this browser? Your data in Recorder is not touched.')) return
  await forgetBackup(); Object.assign(state,{book:null,vocab:null,drafts:[]}); $('#answers').replaceChildren(); drafts(); render(); $('#dataSheet').close()
  toast('Forgotten. Nothing of your backup is left in this browser.')
})
$('#asOf').addEventListener('change',()=>{ state.asOf = $('#asOf').value || localToday(); $('#rangeStart').value = ''; render() })
$('#currency').addEventListener('change',()=>{ state.currency = $('#currency').value; render() })
for (const b of $$('#tabs button')) b.addEventListener('click',()=>{ state.page = b.dataset.page; render(); scrollTo(0,0) })
for (const b of $$('#groupBy button')) b.addEventListener('click',()=>{ state.field = b.dataset.field; breakdown() })
for (const input of [$('#rangeStart'),$('#rangeEnd')]) input.addEventListener('change',breakdown)
$('#askForm').addEventListener('submit',event=>{ event.preventDefault(); const text = $('#askInput').value.trim(); if (text) { askQuestion(text); $('#askInput').value = '' } })
$('#examples').append(...EXAMPLES.map(text=>el('button',{type:'button',className:'chip',textContent:text,onclick:()=>askQuestion(text)})))
$('#entryInput').addEventListener('input',draftFromText)
$('#entryForm').addEventListener('submit',event=>{ event.preventDefault(); if (!$('#draft').hidden) $('#draft').requestSubmit() })
$('#draft').addEventListener('submit',addDraft)
$('#exportDrafts').addEventListener('click',exportDrafts)
$('#clearDrafts').addEventListener('click',()=>{ if (confirm('Clear the list? Nothing has been added to Recorder yet.')) { state.drafts = []; drafts() } })

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js')
try { const text = await savedBackup(); if (text) use(text); else render() } catch { render() }
