import test from 'node:test'
import assert from 'node:assert/strict'
import {balances,cashFlow,investments,netWorth,netWorthChange,netWorthSeries,savings} from '../lib/accounts.js'
import {insights} from '../lib/insights.js'
import {loadBackup} from '../lib/load.js'
import {sampleBackup} from '../lib/sample.js'
import {TODAY} from './helpers.js'

// A small book: a bank, a credit card, an archived wallet, an investment and an SGD account.
function book() {
  const data = sampleBackup(TODAY,1)
  const account = (id,type,currency,opening,extra = {}) => ({version:4,id,name:id,currency,opening,paymentIds:[],type,archived:false,portfolio:'',updateEvery:7,...extra})
  data.accounts = [account('bank','bank','MYR',100000),account('card','credit','MYR',0),account('old','cash','MYR',5000,{archived:true}),
    account('fund','investment','MYR',200000,{updateEvery:30}),account('sgd','bank','SGD',10000)]
  const ex = (id,amount,date,accountId,received = 0) => ({version:5,id,name:'Thing',currency:'MYR',amount,date,time:'',categoryId:'c0',note:'',paymentId:null,accountId,
    claim:received ? {mode:'partial',expected:received,received} : null})
  data.expenses = [ex('e1',3000,'2026-11-05','card'),ex('e2',10000,'2026-11-20','bank',4000),ex('e3',2000,'2026-12-02',null)]
  data.deposits = [{version:2,id:'d1',accountId:'bank',source:'Salary',amount:50000,date:'2026-11-15',time:''},
    {version:2,id:'d2',accountId:'bank',source:'Salary',amount:50000,date:'2026-10-15',time:''}]
  data.transfers = [{version:3,id:'t1',from:'bank',to:'fund',amount:20000,received:20000,date:'2026-11-16',time:''},
    {version:3,id:'t2',from:'sgd',to:'bank',amount:1000,received:3300,date:'2026-11-17',time:''}]
  data.adjustments = [{version:2,id:'a1',accountId:'fund',amount:7000,date:'2026-11-30',time:'18:00'},{version:2,id:'a2',accountId:'bank',amount:-500,date:'2026-12-01',time:''}]
  return loadBackup(JSON.stringify(data))
}

test('balances follow Recorder: reimbursements give back, transfers move both amounts',()=>{
  const b = balances(book())
  assert.equal(b.get('bank'),100000-10000+4000+50000+50000-20000+3300-500)
  assert.equal(b.get('card'),-3000); assert.equal(b.get('fund'),227000); assert.equal(b.get('sgd'),9000)
})

test('net worth keeps currencies apart and leaves archived accounts out',()=>{
  const n = netWorth(book(),'MYR')
  assert.deepEqual([n.cash,n.investments,n.net],[176800-3000,227000,176800-3000+227000])
  assert.equal(netWorth(book(),'SGD').net,9000)
  assert.deepEqual(netWorthSeries(book(),'MYR',['2026-10','2026-11']).map(p=>p.net),[300000+50000,300000+50000-3000-6000+50000+3300+7000])
})

test('a change in net worth splits into parts that add up to it',()=>{
  const c = netWorthChange(book(),'MYR','2026-10-31','2026-12-09')
  assert.deepEqual(c.parts,{moneyIn:50000,spending:-9000,market:7000,fixes:-500,transfers:3300})
  assert.equal(c.change,50000-9000+7000-500+3300); assert.equal(c.unlinked,2000)
})

test('cash flow is money in against spending; transfers are neither',()=>{
  assert.deepEqual(cashFlow(book(),'MYR',['2026-10','2026-11']).map(m=>[m.in,m.out,m.saved]),[[50000,0,50000],[50000,9000,41000]])
  const s = savings(book(),'MYR',TODAY)
  assert.deepEqual([s.months.length,s.in,s.out,s.rate],[2,100000,9000,0.91])
})

test('investments: gain is the value updates; due follows the reminder setting',()=>{
  const [fund] = investments(book(),'MYR',TODAY)
  assert.deepEqual([fund.value,fund.invested,fund.gain,fund.updated,fund.due],[227000,220000,7000,'2026-11-30',false])
  assert.equal(investments(book(),'MYR','2027-01-05')[0].due,true)
})

test('money facts: savings needs 3 months of money in; net worth explains itself',()=>{
  const {facts,skipped} = insights(book(),'MYR',TODAY)
  assert.match(facts.find(f=>f.kind === 'net-worth').detail,/^money in \+MYR 1,000\.00, spending from accounts −MYR 90\.00/)
  assert.equal(facts.some(f=>f.kind === 'savings'),false); assert.ok(skipped.some(s=>s.detector === 'Savings'))
})
