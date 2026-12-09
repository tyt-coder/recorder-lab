// Draft expenses as a CSV file that Recorder imports (Settings › Backup & data › Import CSV):
// Recorder's version 3 columns, UTF-8 with a BOM, every cell quoted.
import {decimal} from './money.js'

export const HEADER = ['date','time','type','name','category','payment type','account','to account','currency','amount','received currency','received amount','note','claim','claim amount','claim received']
// A cell that a spreadsheet would read as a formula gets a leading apostrophe, as Recorder does.
const safe = s => /^[\s]*[=+@-]|^[\t\r\n']/.test(s) ? "'"+s : s
const quote = s => '"'+String(s).replaceAll('"','""')+'"'

export function draftsCSV(drafts) {
  const rows = drafts.map(d=>[d.date,d.time,'Expense',safe(d.name),safe(d.category),safe(d.payment ?? ''),safe(d.account ?? ''),'',
    d.currency,decimal(d.amount,d.currency),'','',safe(d.note ?? ''),'','',''])
  return '﻿'+[HEADER,...rows].map(row=>row.map(quote).join(',')).join('\r\n')+'\r\n'
}
