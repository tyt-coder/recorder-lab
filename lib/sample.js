// Made-up data in Recorder's backup format, for trying the lab without your own file. It follows the
// backup's shape but is not meant to be restored into Recorder.
import {addDays,localToday,monthKeys,monthOf,shiftMonth,weekday} from './dates.js'

const CATEGORIES = ['Food & drink','Transport','Shopping','Bills','Other']
const PAYMENTS = ['Cash','Debit card','Credit card','Bank transfer','E-wallet']
// Hours of the day each kind of expense usually happens, for the sample's times.
const HOURS = {Coffee:[7,10],Starbucks:[8,17],Lunch:[11,14],Dinner:[18,21],Groceries:[10,20],Grab:[7,22],Fuel:[7,21],
  'Gym class':[7,8],Rent:[9,9],'Phone bill':[9,9],Streaming:[0,0],'Hawker meal':[11,20]}

// A small seeded generator, so the sample is the same on every load.
function random(seed) {
  return () => { seed = (seed+0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15,1 | seed); t ^= t+Math.imul(t ^ t >>> 7,61 | t); return ((t ^ t >>> 14) >>> 0)/4294967296 }
}

export function sampleBackup(today = localToday(),months = 14,seed = 7,{plant = true} = {}) {
  const rnd = random(seed), int = (a,b) => a+Math.floor(rnd()*(b-a+1)), pick = list => list[Math.floor(rnd()*list.length)]
  const cats = CATEGORIES.map((name,i)=>({version:2,id:'c'+i,name,emoji:''}))
  const pays = PAYMENTS.map((name,i)=>({version:1,id:'p'+i,name,color:'#888888'}))
  const account = (id,name,type,currency,opening) => ({version:4,id,name,currency,opening,paymentIds:[],type,archived:false,portfolio:'',updateEvery:type === 'investment' ? 7 : 0})
  const accounts = [account('bank','Main bank','bank','MYR',500000),account('card','Credit card','credit','MYR',0),
    account('sgd','SGD account','bank','SGD',80000),account('fund','Index fund','investment','MYR',1000000)]
  const expenses = [], deposits = [], transfers = [], adjustments = []
  // Times come from their own generator, so adding them left every other sample value as it was.
  const clock = random(seed+1), time = name => {
    const [from,to] = HOURS[name] ?? [9,21], h = from+Math.floor(clock()*(to-from+1))
    return String(h).padStart(2,'0')+':'+String(Math.floor(clock()*12)*5).padStart(2,'0')
  }
  const expense = (date,name,category,amount,currency = 'MYR',payment = 2,accountId = 'card') =>
    expenses.push({version:5,id:'e'+expenses.length,name,currency,amount,date,time:time(name),categoryId:'c'+category,note:'',paymentId:'p'+payment,accountId,claim:null})

  // Planted patterns, so every insight detector has something true to find (eval/insight-cases.js
  // lists them): food costs creep up 6% a month, streaming's price rises two months ago, and
  // Saturdays bring an extra dinner out. Extras come from a third generator, so the rest stays put.
  const first = shiftMonth(monthOf(today),-(months-1)), extra = random(seed+2), priceRise = shiftMonth(monthOf(today),-2)+'-01'
  const creep = date => !plant ? 1 : 1+0.06*monthKeys(first,monthOf(date)).slice(1).length
  for (let date = first+'-01'; date <= today; date = addDays(date,1)) {
    const dom = Number(date.slice(8))
    if (rnd() < 0.8) expense(date,pick(['Lunch','Coffee','Dinner','Groceries','Starbucks']),0,Math.round(int(800,6000)*creep(date)),'MYR',4,null)
    if (plant && weekday(date) === 6 && date < today && extra() < 0.9) expense(date,'Dinner',0,Math.round((6000+Math.floor(extra()*6001))*creep(date)),'MYR',2)
    if (rnd() < 0.3) expense(date,pick(['Grab','Fuel','Parking']),1,int(500,4500),'MYR',4,null)
    if (rnd() < 0.07) expense(date,pick(['Shoes','Books','Headphones','Clothes']),2,int(3000,30000))
    if (weekday(date) === 6) expense(date,'Gym class',4,3000,'MYR',1,'bank')
    if (dom === 3) { expense(date,'Rent',3,150000,'MYR',3,'bank'); expense(date,'Streaming',3,plant && date >= priceRise ? 5990 : 5490) }
    if (dom === 15) {
      expense(date,'Phone bill',3,8800+pick([0,0,500]),'MYR',3,'bank')
      deposits.push({version:2,id:'d'+deposits.length,accountId:'bank',source:'Salary',amount:650000,date,time:''})
      transfers.push({version:3,id:'t'+transfers.length,from:'bank',to:'fund',amount:50000,received:50000,date,time:''})
      adjustments.push({version:2,id:'a'+adjustments.length,accountId:'fund',amount:int(-20000,40000),date,time:''})
    }
    if (dom === 20 && rnd() < 0.4) expense(date,'Hawker meal',0,int(500,1500),'SGD',0,'sgd')
  }
  // A recent splurge, so unusual spending has something to show.
  if (plant) expense(today,'New laptop',2,420000)
  return {version:14,recurring:[],deposits,adjustments,accounts,goals:[],transfers,paymentTypes:pays,categories:cats,expenses,
    settings:{version:5,currency:'MYR',enabled:['MYR','SGD']}}
}
