import test from 'node:test'
import assert from 'node:assert/strict'
import {mannKendall,mannWhitney,normalCdf,quantile,theilSen} from '../lib/stats.js'
import {forecast,insights} from '../lib/insights.js'
import {TODAY,backup} from './helpers.js'

const e = (name,amount,date,cat = 'c0') => [name,'MYR',amount,date,cat,null]
const mm = m => String(m).padStart(2,'0')

test('robust statistics',()=>{
  assert.equal(quantile([1,2,3,4],0.5),3); assert.equal(quantile([10,20,30,40,50],0.25),20); assert.equal(quantile([],0.5),0)
  assert.ok(Math.abs(normalCdf(1.96)-0.975) < 1e-4); assert.ok(Math.abs(normalCdf(0)-0.5) < 1e-6)
  // One wild month doesn't bend the Theil–Sen line.
  assert.deepEqual(theilSen([10,20,30,400,50,60]),{slope:10,intercept:10})
  const rising = mannKendall([1,2,3,4,5,6,7,8,9,10,11,12]); assert.equal(rising.s,66); assert.ok(rising.p < 0.001)
  assert.ok(mannKendall([5,3,6,2,7,4,5,3,6,4,5,4]).p > 0.2)
  assert.ok(mannWhitney([9,10,11,12,13],[1,2,3,4,5,6,7]).p < 0.01); assert.ok(mannWhitney([1,2,3],[1,2,3]).p > 0.4)
})

test('the forecast is a range, and says when history is too short',()=>{
  const rows = []
  ;[100,200,300,400,500,600].forEach((later,i)=>rows.push(e('Rent',1000,`2026-${mm(6+i)}-01`),e('Later',later,`2026-${mm(6+i)}-20`)))
  const f = forecast(backup([...rows,e('Rent',1000,'2026-12-03'),e('Laptop',4000,'2026-12-05')]),'MYR',TODAY)
  assert.deepEqual([f.enough,f.soFar,f.months,f.low,f.likely,f.high,f.typical],[true,5000,6,5225,5350,5475,1350])
  // Spending started in October: November is the only complete month, so there's no typical month yet.
  const short = forecast(backup([e('A',500,'2026-10-02'),e('B',700,'2026-11-05'),e('C',100,'2026-12-01')]),'MYR',TODAY)
  assert.deepEqual([short.enough,short.months,short.soFar],[false,1,100])
})

test('a steady rise is a trend; a flat noisy series is not',()=>{
  const rows = []
  for (let i = 0; i < 12; i++) {
    const m = `${i < 1 ? 2025 : 2026}-${mm(i < 1 ? 12 : i)}`
    rows.push(e('Lunch',10000+i*800+(i % 3)*300,`${m}-10`),e('Bus',3000+(i % 2 ? 400 : -400),`${m}-10`,'c1'))
  }
  const {alerts} = insights(backup(rows),'MYR',TODAY)
  const trend = alerts.filter(a=>a.kind === 'trend')
  assert.deepEqual(trend.map(a=>[a.key,a.direction]),[['Food & drink','up']])
  assert.equal(trend[0].view.rows,'month'); assert.equal(trend[0].view.filters[0].items[0].key,'Food & drink')
})

test('a new price that sticks is a price change; one odd payment is not',()=>{
  const rows = []
  for (let m = 1; m <= 11; m++) rows.push(e('Streaming',m >= 9 ? 5990 : 5490,`2026-${mm(m)}-03`,'c3'))
  for (let m = 1; m <= 11; m++) rows.push(e('Phone bill',m === 11 ? 9900 : 8800,`2026-${mm(m)}-15`,'c3'))
  const prices = insights(backup(rows),'MYR',TODAY).alerts.filter(a=>a.kind === 'price')
  assert.deepEqual(prices.map(a=>[a.key,a.direction,a.impact]),[['streaming','up',500]])
})

test('an expense far above the category’s year is flagged once',()=>{
  const rows = Array.from({length:10},(_,i)=>e('Shirt',4000+i*100,`2026-${mm(i+1)}-12`,'c2'))
  rows.push(e('Sofa',90000,'2026-12-02','c2'),e('Socks',2000,'2026-12-03','c2'))
  const [alert] = insights(backup(rows),'MYR',TODAY).alerts.filter(a=>a.kind === 'expense')
  assert.equal(alert.key,'sofa'); assert.match(alert.title,/^Sofa: 18\.4× your largest Shopping/)
})

test('detectors that need history say so instead of guessing',()=>{
  const result = insights(backup([e('A',500,'2026-11-20'),e('B',700,'2026-12-05')]),'MYR',TODAY)
  assert.equal(result.month,null); assert.deepEqual(result.alerts,[])
  assert.deepEqual(result.skipped.map(s=>s.detector),['What drove this month','Trends','Weekly rhythm'])
})

test('committed costs count Recorder’s recurring rules and name the ones it lacks',()=>{
  const rows = []
  for (let m = 6; m <= 11; m++) rows.push(e('Rent',150000,`2026-${mm(m)}-01`,'c3'),e('Streaming',5490,`2026-${mm(m)}-03`,'c3'))
  const rule = {version:1,id:'r',kind:'expense',frequency:'monthly',start:'2026-06-01',next:'2027-01-01',time:'',paused:false,entry:{name:'Rent'}}
  const {facts} = insights(backup(rows,[rule]),'MYR',TODAY), committed = facts.find(f=>f.kind === 'committed'), missing = facts.find(f=>f.kind === 'not-recurring')
  assert.equal(committed.impact,155490); assert.match(missing.title,/^1 regular expense isn’t/); assert.match(missing.detail,/^Streaming\./)
})
