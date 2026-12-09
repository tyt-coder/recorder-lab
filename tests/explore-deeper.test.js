import test from 'node:test'
import assert from 'node:assert/strict'
import {parseQuestion} from '../lib/ask.js'
import {nameKey,spent} from '../lib/analysis.js'
import {OTHER,SPLIT_MAX,chartsFor,defaultSpec,drill,expensesOf,explore,specFromQuery} from '../lib/explore.js'
import {loadBackup} from '../lib/load.js'
import {vocabulary} from '../lib/match.js'
import {sampleBackup} from '../lib/sample.js'
import {questions} from '../eval/cases.js'
import {TODAY} from './helpers.js'

const book = loadBackup(JSON.stringify(sampleBackup(TODAY)))
const view = over => ({...defaultSpec('MYR'),period:'last 12 months',...over})

test('drilling opens the level below, with the same expenses',()=>{
  const spec = view({}), [food] = explore(book,spec,TODAY).rows.filter(r=>r.key === 'Food & drink')
  const names = drill(spec,food)
  assert.equal(names.rows,'name'); assert.deepEqual(names.filters.map(f=>[f.dim,f.items[0].key]),[['category','Food & drink']])
  assert.equal(explore(book,names,TODAY).total.sum,food.sum)
  const months = explore(book,view({rows:'month'}),TODAY).rows, june = months.find(r=>r.key === '2026-06')
  const days = drill(view({rows:'month'}),june)
  assert.deepEqual([days.rows,days.period],['day',{start:'2026-06-01',end:'2026-06-30'}])
  const dayRows = explore(book,days,TODAY).rows
  assert.equal(dayRows.length,30); assert.equal(dayRows.reduce((n,r)=>n+r.sum,0),june.sum)
  assert.equal(drill(view({rows:'name'}),{key:'lunch',label:'Lunch'}),null)
  assert.equal(drill(view({rows:'weekday'}),{key:'5',label:'Sat'}).rows,'hour')
})

test('the expenses behind a view, a row or a cell add up to it',()=>{
  const spec = view({rows:'category',split:'payment'}), result = explore(book,spec,TODAY)
  assert.equal(expensesOf(book,spec,TODAY).reduce((n,e)=>n+e.net,0),result.total.sum)
  const row = result.rows[0], list = expensesOf(book,spec,TODAY,{row:row.key})
  assert.equal(list.length,row.count); assert.ok(list.every((e,i)=>!i || list[i-1].date >= e.date))
  for (const cell of row.cells) assert.equal(expensesOf(book,spec,TODAY,{row:row.key,column:cell.key}).reduce((n,e)=>n+e.net,0),cell.sum)
})

test('split cells add up to their row, and many groups fold into Other',()=>{
  const byName = explore(book,view({rows:'month',split:'name'}),TODAY)
  assert.equal(byName.columns.length,SPLIT_MAX+1); assert.equal(byName.columns.at(-1).key,OTHER)
  for (const r of byName.rows) {
    assert.equal(r.cells.reduce((n,c)=>n+c.sum,0),r.sum); assert.equal(r.cells.reduce((n,c)=>n+c.count,0),r.count)
  }
  const week = explore(book,view({rows:'category',split:'weekday'}),TODAY)
  assert.deepEqual(week.columns.map(c=>c.label),['Mon','Tue','Wed','Thu','Fri','Sat','Sun'])
  // A split on the row field, or averages stacked, would be meaningless.
  assert.equal(explore(book,view({split:'category'}),TODAY).columns,undefined)
  assert.deepEqual(chartsFor(view({split:'payment',measure:'average'})),['heatmap','table'])
})

// Opening an Ask answer in Explore must show the same expenses the answer counted.
test('every dev question opens in Explore on the same expenses',()=>{
  const vocab = vocabulary(book)
  let checked = 0
  for (const {text} of questions) {
    const parsed = parseQuestion(text,book,vocab,TODAY,'MYR')
    if (!parsed.ok) continue
    const {query} = parsed, spec = specFromQuery(query)
    assert.ok(explore(book,spec,TODAY),text)
    if (query.intent === 'compare') continue
    const [p] = query.periods
    const want = spent(book.expenses,query.currency).filter(e=>e.date >= p.start && e.date <= p.end &&
      Object.entries(query.filters).every(([k,names])=>!names.length || (k === 'name' ? names.map(nameKey).includes(nameKey(e.name)) : names.includes(e[k]))))
    assert.equal(explore(book,spec,TODAY).total.sum,want.reduce((n,e)=>n+e.net,0),text); checked++
  }
  assert.ok(checked > 40,`only ${checked} questions checked`)
})
