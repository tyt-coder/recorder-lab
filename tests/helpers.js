import {loadBackup} from '../lib/load.js'
import {sampleBackup} from '../lib/sample.js'

export const TODAY = '2026-12-09'
// A sample backup with only these expenses: [name, currency, amount, date, categoryId, claim].
export function backup(expenses,recurring = []) {
  const data = sampleBackup(TODAY,1)
  data.expenses = expenses.map(([name,currency,amount,date,categoryId,claim],i)=>({version:5,id:'e'+i,name,currency,amount,date,time:'',categoryId,note:'',paymentId:null,accountId:null,claim}))
  data.recurring = recurring
  return loadBackup(JSON.stringify(data))
}
