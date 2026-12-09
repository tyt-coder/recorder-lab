import test from 'node:test'
import assert from 'node:assert/strict'
import {ask} from '../lib/ask.js'
import {parseEntry} from '../lib/entry.js'
import {draftsCSV,HEADER} from '../lib/csv.js'
import {vocabulary} from '../lib/match.js'
import {loadBackup} from '../lib/load.js'
import {sampleBackup} from '../lib/sample.js'
import {TODAY,backup} from './helpers.js'

const sample = loadBackup(JSON.stringify(sampleBackup(TODAY))), vocab = vocabulary(sample)

test('the vocabulary keeps one owner per word',()=>{
  const key = word => vocab.find(v=>v.key === word)
  assert.equal(key('food').name,'Food & drink')
  assert.equal(key('ewallet').name,'E-wallet')
  assert.equal(key('card'),undefined) // Debit card and Credit card
  assert.equal(key('credit card').kind,'payment') // a payment type beats the account of the same name
})

test('a question is answered from the right rows',()=>{
  const book = backup([['Lunch','MYR',1000,'2026-11-04','c0',null],['Lunch','MYR',2500,'2026-12-02','c0',null],['Bus','MYR',300,'2026-11-05','c1',null],
    ['Lunch','SGD',900,'2026-11-06','c0',null]])
  const v = vocabulary(book)
  const r = ask('how much did I spend on food last month?',book,v,TODAY,'MYR')
  assert.equal(r.answer.text,'You spent MYR 10.00 on Food & drink last month (1 expense).')
  assert.deepEqual(r.chips,['Total','Food & drink','1–30 Nov 2026','MYR'])
  assert.match(ask('sgd food last month',book,v,TODAY,'MYR').answer.text,/SGD 9\.00/)
  const compare = ask('food this month vs last month',book,v,TODAY,'MYR')
  assert.deepEqual(compare.answer.rows.map(r=>r.amount),[2500,1000])
  assert.match(compare.answer.text,/MYR 15\.00 \(150%\) more/)
})

test('a question it cannot place is refused, not guessed',()=>{
  assert.match(ask('how much on stuff',sample,vocab,TODAY,'MYR').reason,/couldn't find "stuff"/)
  assert.match(ask('what is my salary',sample,vocab,TODAY,'MYR').reason,/only answer questions about spending/)
  assert.equal(ask('hello there',sample,vocab,TODAY,'MYR').ok,false)
})

test('an entry line becomes a draft expense',()=>{
  const {draft,missing} = parseEntry('grab 12.50 yesterday e-wallet',sample,vocab,TODAY,'MYR')
  assert.deepEqual(draft,{date:'2026-12-08',time:'',name:'Grab',category:'Transport',payment:'E-wallet',account:null,currency:'MYR',amount:1250,note:''})
  assert.deepEqual(missing,[])
  const sgd = parseEntry('dinner 45 sgd last friday 8pm',sample,vocab,TODAY,'MYR').draft
  assert.deepEqual([sgd.date,sgd.time,sgd.currency,sgd.amount],['2026-12-04','20:00','SGD',4500])
  assert.deepEqual(parseEntry('doctor 80',sample,vocab,TODAY,'MYR').missing,['category'])
})

test('drafts export as a CSV Recorder imports',()=>{
  const text = draftsCSV([{date:'2026-12-08',time:'',name:'=SUM(A1)',category:'Transport',payment:'E-wallet',account:null,currency:'MYR',amount:1250,note:''}])
  const [header,row] = text.slice(1).trim().split('\r\n')
  assert.ok(text.startsWith('﻿'))
  assert.equal(header,HEADER.map(h=>`"${h}"`).join(','))
  assert.equal(row,'"2026-12-08","","Expense","\'=SUM(A1)","Transport","E-wallet","","","MYR","12.50","","","","","",""')
})
