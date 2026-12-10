import test from 'node:test'
import assert from 'node:assert/strict'
import {loadBackup} from '../lib/load.js'
import {sampleBackup} from '../lib/sample.js'
import {forecast,insights,pace,SENSITIVITY} from '../lib/insights.js'
import {accountHistory,balances,savings} from '../lib/accounts.js'
import {answer,parseQuestion,followUps} from '../lib/ask.js'
import {answerView,explore} from '../lib/explore.js'
import {vocabulary} from '../lib/match.js'

const TODAY = '2026-12-10'
const book = (seed = 7) => loadBackup(JSON.stringify(sampleBackup(TODAY,14,seed)))

test('balanced sensitivity is the default, and the levels nest',()=>{
  for (const seed of [7,11,23]) {
    const b = book(seed), run = s => insights(b,'MYR',TODAY,s ? {sensitivity:s} : undefined)
    assert.deepEqual(run('balanced'),run())
    const [c,m,e] = ['cautious','balanced','eager'].map(s=>run(s).alerts.map(a=>a.kind+':'+a.key))
    assert.ok(c.every(k=>m.includes(k)),`seed ${seed}: cautious ⊆ balanced`)
    assert.ok(m.every(k=>e.includes(k)),`seed ${seed}: balanced ⊆ eager`)
  }
  assert.deepEqual(Object.keys(SENSITIVITY),['cautious','balanced','eager'])
})

test('alerts carry a date, and evidence points carry their own views',()=>{
  const found = insights(book(),'MYR',TODAY)
  for (const a of found.alerts) assert.match(a.date,/^\d{4}-\d{2}-\d{2}$/)
  for (const i of [found.month,...found.alerts,...found.facts].filter(i=>i?.chart?.views)) {
    assert.equal(i.chart.views.length,i.chart.values.length,i.title)
    for (const v of i.chart.views.filter(Boolean)) assert.ok(explore(book(),{currency:'MYR',rows:null,split:null,measure:'spent',period:'this month',filters:[],sort:null,chart:null,...v},TODAY).total)
  }
})

test('the pace ends where the forecast does',()=>{
  const b = book(), p = pace(b,'MYR',TODAY), f = forecast(b,'MYR',TODAY), last = p.points.at(-1)
  assert.equal(p.points.length,31); assert.equal(p.day,10)
  assert.deepEqual([last.low,last.likely,last.high],[f.low,f.likely,f.high])
  assert.equal(p.points[9].actual,f.soFar); assert.equal(p.points[10].actual,null)
  assert.ok(p.points.every((q,i)=>!i || q.typical >= p.points[i-1].typical),'a typical pace only grows')
  assert.equal(p.points[0].likely,undefined)
})

test('an account history matches its balance, entry by entry',()=>{
  const b = book(), totals = balances(b,TODAY)
  for (const a of b.accounts) {
    const h = accountHistory(b,a.id,TODAY,['2026-11','2026-12'])
    assert.equal(h.balance,totals.get(a.id))
    h.entries.forEach((e,i)=>assert.equal(e.balance-e.amount,h.entries[i+1]?.balance ?? a.opening))
    assert.equal(h.months.at(-1).balance,balances(b,'2026-12-31').get(a.id))
  }
  assert.equal(accountHistory(b,'nope',TODAY),null)
})

test('savings over a chosen number of months',()=>{
  const b = book()
  assert.deepEqual(savings(b,'MYR',TODAY),savings(b,'MYR',TODAY,12))
  assert.equal(savings(b,'MYR',TODAY,6).months.length,6)
  assert.ok(savings(b,'MYR',TODAY,Infinity).months.length >= 12)
  assert.equal(savings(b,'MYR',TODAY,6).months.at(-1).month,'2026-11')
})

test('Ask answers open in Explore, row by row',()=>{
  const b = book(), q = text => parseQuestion(text,b,vocabulary(b),TODAY,'MYR').query
  const top = q('top 5 categories this month'), rows = answer(b,top).rows
  const v = answerView(top,0,rows[0].label)
  assert.equal(v.rows,'name'); assert.deepEqual(v.filters,[{dim:'category',exclude:false,items:[{key:rows[0].label,label:rows[0].label}]}])
  assert.equal(explore(b,v,TODAY).total.sum,rows[0].amount)
  const cmp = q('food this month vs last month'), second = answerView(cmp,1,'last month')
  assert.deepEqual(second.period,{start:'2026-11-01',end:'2026-11-30'})
  const avg = q('average monthly transport'), months = answer(b,avg).rows
  const m = answerView(avg,2,months[2].label)
  assert.equal(explore(b,m,TODAY).total.sum,months[2].amount)
})

test('follow-ups are ready-made queries that always answer',()=>{
  const b = book(), v = vocabulary(b)
  for (const text of ['how much on food last month','top 3 categories this year','biggest expenses this week','food this month vs last month','how many times starbucks this year','spent since march'])
    for (const f of followUps(parseQuestion(text,b,v,TODAY,'MYR').query,TODAY)) {
      const a = answer(b,f.query)
      assert.ok(a.text.length,`${text} → ${f.label}`)
    }
  const labels = followUps(parseQuestion('how much on food last month',b,v,TODAY,'MYR').query,TODAY).map(f=>f.label)
  assert.ok(labels.includes('Against the period before') && labels.includes('By expense name') && !labels.includes('By category'))
})
