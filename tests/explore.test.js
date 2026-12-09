import test from 'node:test'
import assert from 'node:assert/strict'
import {addFilter,chartOf,chartsFor,defaultSpec,explore,filterLabel,removeFilter,resolvePeriod} from '../lib/explore.js'
import {loadBackup} from '../lib/load.js'
import {sampleBackup} from '../lib/sample.js'
import {TODAY,backup} from './helpers.js'

const e = (name,amount,date,cat = 'c0',cur = 'MYR',claim = null) => [name,cur,amount,date,cat,claim]
const book = backup([
  e('Lunch',1000,'2026-12-01'),e('lunch',500,'2026-12-02'),e('Grab',2000,'2026-12-02','c1'),
  e('Shoes',9000,'2026-11-20','c2'),e('Hawker',800,'2026-12-03','c0','SGD'),
  e('Taxi',5000,'2026-12-04','c1','MYR',{mode:'full',expected:5000,received:5000})])
const view = over => ({...defaultSpec('MYR'),...over})

test('rows add up net spending in one currency, largest first',()=>{
  const {total,rows,period} = explore(book,view({}),TODAY)
  assert.equal(period.label,'this month')
  // Fully reimbursed taxi and the SGD meal are left out; November is outside the period.
  assert.deepEqual(total,{sum:3500,count:3,value:3500})
  assert.deepEqual(rows.map(r=>[r.label,r.value,r.count]),[['Transport',2000,1],['Food & drink',1500,2]])
  assert.ok(Math.abs(rows[1].share-1500/3500) < 1e-12)
})

test('names group regardless of case, and measures count or average',()=>{
  const names = explore(book,view({rows:'name',measure:'count'}),TODAY).rows
  assert.deepEqual(names.map(r=>[r.label,r.value]),[['Lunch',2],['Grab',1]])
  const avg = explore(book,view({measure:'average',period:'all time'}),TODAY)
  assert.equal(avg.total.value,Math.round(12500/4))
  assert.equal(avg.rows.find(r=>r.label === 'Food & drink').value,750)
  assert.equal(avg.rows[0].share,null)
})

test('time rows fill empty slots with zero and keep calendar order',()=>{
  const days = explore(book,view({rows:'day'}),TODAY).rows
  assert.equal(days.length,9)
  assert.deepEqual(days.slice(0,4).map(r=>[r.key,r.value]),[['2026-12-01',1000],['2026-12-02',2500],['2026-12-03',0],['2026-12-04',0]])
  // All time starts at the first spending in this currency, not in 1900.
  const months = explore(book,view({rows:'month',period:'all time'}),TODAY).rows
  assert.deepEqual(months.map(r=>[r.label,r.value]),[['Nov 2026',9000],['Dec 2026',3500]])
  assert.deepEqual(explore(book,view({period:'all time'}),TODAY).period,{start:'2026-11-20',end:TODAY,label:'all time'})
  const weekdays = explore(book,view({rows:'weekday',period:'all time'}),TODAY).rows
  assert.deepEqual(weekdays.map(r=>r.label),['Mon','Tue','Wed','Thu','Fri','Sat','Sun'])
  assert.equal(weekdays[1].value,1000) // 1 Dec 2026 is a Tuesday
  const sorted = explore(book,view({rows:'weekday',period:'all time',sort:'value'}),TODAY).rows
  assert.equal(sorted[0].label,'Fri') // the shoes, 20 Nov 2026
})

test('weeks start on Monday and hours read the time',()=>{
  const weeks = explore(book,view({rows:'week'}),TODAY).rows
  assert.deepEqual(weeks.map(r=>r.key),['2026-11-30','2026-12-07'])
  assert.equal(weeks[0].label,'Week of 30 Nov 2026')
  const sample = loadBackup(JSON.stringify(sampleBackup(TODAY)))
  const hours = explore(sample,view({rows:'hour',period:'last 12 months'}),TODAY).rows
  assert.equal(hours.length,24)
  assert.equal(hours.reduce((n,r)=>n+r.sum,0),explore(sample,view({rows:null,period:'last 12 months'}),TODAY).total.sum)
})

test('filters keep only, exclude, and come off again',()=>{
  const food = {key:'Food & drink',label:'Food & drink'}
  let spec = addFilter(view({rows:'name'}),'category',food,false)
  assert.deepEqual(explore(book,spec,TODAY).rows.map(r=>r.label),['Lunch'])
  assert.equal(filterLabel(spec.filters[0]),'Category: Food & drink')
  // Excluding the only kept item drops the filter.
  assert.deepEqual(addFilter(spec,'category',food,true).filters,[])
  spec = addFilter(addFilter(view({}),'category',food,true),'category',{key:'Transport',label:'Transport'},true)
  assert.equal(filterLabel(spec.filters[0]),'Not Category: Food & drink, Transport')
  assert.equal(explore(book,spec,TODAY).total.count,0)
  assert.deepEqual(removeFilter(spec,0).filters,[])
  // A filter on the row field shows only what's kept, without empty slots around it.
  const day = addFilter(view({rows:'day'}),'day',{key:'2026-12-02',label:'2 Dec'},false)
  assert.deepEqual(explore(book,day,TODAY).rows.map(r=>r.key),['2026-12-02'])
})

test('periods and charts',()=>{
  assert.deepEqual(resolvePeriod('last month',TODAY),{start:'2026-11-01',end:'2026-11-30',label:'last month'})
  assert.deepEqual(resolvePeriod({start:'2026-12-05',end:'2026-12-01'},TODAY),{start:'2026-12-01',end:'2026-12-05',label:'1–5 Dec 2026'})
  assert.deepEqual(chartsFor(view({rows:null})),['number'])
  assert.equal(chartOf(view({rows:'month'})),'line')
  assert.equal(chartOf(view({rows:'category',chart:'line'})),'bars')
  assert.equal(chartOf(view({rows:'category',chart:'table'})),'table')
})
