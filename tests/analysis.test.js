import test from 'node:test'
import assert from 'node:assert/strict'
import {byGroup,monthForecast,monthlyTotals,recurringCandidates,unusualGroups} from '../lib/analysis.js'
import {decimal,format,parseAmount} from '../lib/money.js'
import {BackupError,loadBackup} from '../lib/load.js'
import {sampleBackup} from '../lib/sample.js'
import {rangeLabel,shiftMonth,weekday} from '../lib/dates.js'
import {TODAY,backup} from './helpers.js'

const e = (name,amount,date,cat = 'c0',cur = 'MYR',claim = null) => [name,cur,amount,date,cat,claim]

test('currency digits follow Recorder',()=>{
  assert.equal(decimal(12345,'MYR'),'123.45'); assert.equal(decimal(12345,'JPY'),'12345'); assert.equal(decimal(12345,'KWD'),'12.345')
  assert.equal(format(123456789,'MYR'),'MYR 1,234,567.89'); assert.equal(format(-5,'MYR'),'MYR -0.05')
  assert.equal(parseAmount('12.5','MYR'),1250); assert.equal(parseAmount('12.5','JPY'),null); assert.equal(parseAmount('0','MYR'),null)
})

test('dates stay local calendar dates',()=>{
  assert.equal(shiftMonth('2026-01',-1),'2025-12'); assert.equal(weekday('2026-12-09'),3)
  assert.equal(rangeLabel('2026-11-01','2026-11-30'),'1–30 Nov 2026'); assert.equal(rangeLabel('2025-12-29','2026-01-04'),'29 Dec 2025 – 4 Jan 2026')
})

test('the loader reads every table and reimbursements',()=>{
  const book = loadBackup(JSON.stringify(sampleBackup(TODAY)))
  assert.deepEqual(book.currencies,['MYR','SGD'])
  assert.equal(book.accounts.length,4); assert.ok(book.deposits.length && book.transfers.length)
  const [row] = backup([e('Taxi',5000,'2026-12-01','c0','MYR',{mode:'partial',expected:3000,received:2000})]).expenses
  assert.deepEqual([row.amount,row.received,row.net,row.category],[5000,2000,3000,'Food & drink'])
})

test('the loader refuses other files whole',()=>{
  assert.throws(()=>loadBackup('date,name\n'),BackupError,/not a JSON/)
  assert.throws(()=>loadBackup('{"hello":1}'),/doesn't look like/)
  const old = sampleBackup(TODAY,1); old.version = 13
  assert.throws(()=>loadBackup(JSON.stringify(old)),/version 13/)
  const bad = sampleBackup(TODAY,1); bad.expenses[0].amount = 12.5
  assert.throws(()=>loadBackup(JSON.stringify(bad)),/invalid amount/)
})

test('monthly totals keep currencies apart and count empty months',()=>{
  const book = backup([e('A',1000,'2026-10-05'),e('B',500,'2026-12-01'),e('C',900,'2026-12-02','c0','SGD'),
    e('Paid back',700,'2026-12-03','c0','MYR',{mode:'full',expected:700,received:700})])
  assert.deepEqual(monthlyTotals(book.expenses,'MYR',['2026-10','2026-11','2026-12']).map(m=>m.amount),[1000,0,500])
  assert.deepEqual(monthlyTotals(book.expenses,'SGD',['2026-12']).map(m=>m.amount),[900])
})

test('breakdown by category with shares',()=>{
  const book = backup([e('A',3000,'2026-12-01','c0'),e('B',1000,'2026-12-02','c1'),e('C',9999,'2026-11-30','c1')])
  const rows = byGroup(book.expenses,'MYR','2026-12-01','2026-12-31')
  assert.deepEqual(rows.map(r=>[r.group,r.amount,r.share]),[['Food & drink',3000,0.75],['Transport',1000,0.25]])
})

test('the forecast adds the usual rest of the month',()=>{
  const rows = []
  ;[100,200,300,400,500,600].forEach((later,i)=>{ const m = String(6+i).padStart(2,'0'); rows.push(e('Rent',1000,`2026-${m}-03`),e('Later',later,`2026-${m}-20`)) })
  const f = monthForecast(backup([...rows,e('Rent',1000,'2026-12-03'),e('Laptop',4000,'2026-12-05')]).expenses,'MYR',TODAY)
  assert.deepEqual([f.soFar,f.days,f.day,f.projected,f.typical],[5000,31,9,5350,1350])
})

test('unusual compares the same dates of previous months',()=>{
  const rows = []
  for (let m = 6; m < 12; m++) { const mm = String(m).padStart(2,'0'); rows.push(e('Food',1000,`2026-${mm}-05`),e('Late food',5000,`2026-${mm}-25`),e('Bus',300,`2026-${mm}-05`,'c1')) }
  rows.push(e('Food',1100,'2026-12-05'),e('Feast',2000,'2026-12-06'),e('Bus',310,'2026-12-05','c1'),e('Shoes',4000,'2026-12-07','c2'))
  const flagged = unusualGroups(backup(rows).expenses,'MYR',TODAY)
  assert.deepEqual(flagged.map(f=>f.group),['Shopping','Food & drink'])
  assert.equal(flagged[1].usual,1000); assert.ok(Math.abs(flagged[1].times-3.1) < 1e-9); assert.equal(flagged[0].times,null)
})

test('regular expenses not yet recurring are found',()=>{
  const rows = [7,8,9,10,11,12].map(m=>e('Streaming',5490,`2026-${String(m).padStart(2,'0')}-03`))
  rows.push(...[7,8,9,10,11].map(m=>e('Phone bill',m % 2 ? 8800 : 9300,`2026-${String(m).padStart(2,'0')}-15`)))
  rows.push(...['07','14','21','28'].map(d=>e('gym class!',3000,`2026-11-${d}`)))
  rows.push(e('Lunch',900,'2026-11-01'),e('Lunch',2500,'2026-12-01'),e('Lunch',1200,'2026-10-01'))
  rows.push(...[9,10,11,12].map(m=>e('Rent',150000,`2026-${String(m).padStart(2,'0')}-01`)))
  const rule = {version:1,id:'r',kind:'expense',frequency:'monthly',start:'2026-09-01',next:'2027-01-01',time:'',paused:false,entry:{name:'Rent'}}
  const book = backup(rows,[rule])
  const found = recurringCandidates(book.expenses,'MYR',book.recurring.map(r=>r.name))
  assert.deepEqual(found.map(f=>[f.name,f.frequency]),[['Phone bill','Monthly'],['Streaming','Monthly'],['gym class!','Weekly']])
  assert.equal(found[1].count,6)
})
