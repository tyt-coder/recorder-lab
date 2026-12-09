// Reads a Recorder JSON backup into plain tables. Amounts stay integer minor units and dates stay
// the user's local calendar dates. Only the current backup version is read: an older file can be
// restored into Recorder and exported again. A bad file is refused whole.
import {currencyCodes} from './money.js'
export const SUPPORTED_VERSION = 14
export class BackupError extends Error {}
const require = (ok,message) => { if (!ok) throw new BackupError(message) }
const isDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s)

export function loadBackup(text) {
  let data
  try { data = JSON.parse(text) } catch { throw new BackupError('This is not a JSON file.') }
  require(data && typeof data === 'object' && 'expenses' in data && 'settings' in data,
    "This doesn't look like a Recorder backup. Export it from Settings › Backup & data.")
  require(data.version === SUPPORTED_VERSION,
    `Backup version ${data.version} isn't supported here (expected ${SUPPORTED_VERSION}). Restore it into Recorder and export a new backup.`)
  for (const key of ['expenses','deposits','transfers','adjustments','accounts','categories','paymentTypes','recurring'])
    require(Array.isArray(data[key]),`The backup is missing ${key}.`)

  const categories = new Map(data.categories.map(c=>[c.id,c.name]))
  const payments = new Map(data.paymentTypes.map(p=>[p.id,p.name]))
  const accounts = new Map(data.accounts.map(a=>[a.id,a]))
  for (const a of data.accounts) require(currencyCodes.has(a.currency),`The account ${a.name} has an unknown currency.`)
  // Balances add these up, so every amount must be a whole number of minor units.
  const whole = n => Number.isSafeInteger(n)
  for (const a of data.accounts) require(whole(a.opening),`The account ${a.name} has an invalid opening balance.`)
  for (const d of data.deposits) require(whole(d.amount) && isDate(d.date),'Money in has an invalid amount or date.')
  for (const t of data.transfers) require(whole(t.amount) && whole(t.received ?? t.amount) && isDate(t.date),'A transfer has an invalid amount or date.')
  for (const x of data.adjustments) require(whole(x.amount) && isDate(x.date),'A balance fix has an invalid amount or date.')
  const accountName = key => accounts.get(key)?.name ?? null
  const currencyOf = key => { require(accounts.has(key),'An entry points to a missing account.'); return accounts.get(key).currency }

  const expenses = data.expenses.map(e => {
    require(Number.isSafeInteger(e.amount) && e.amount > 0,'An expense has an invalid amount.')
    require(isDate(e.date) && currencyCodes.has(e.currency),'An expense has an invalid date or currency.')
    const received = e.claim?.received ?? 0
    return {id:e.id,date:e.date,time:e.time || '',name:e.name,category:categories.get(e.categoryId) ?? 'Unknown',
      payment:payments.get(e.paymentId) ?? null,account:accountName(e.accountId),accountId:accounts.has(e.accountId) ? e.accountId : null,currency:e.currency,
      amount:e.amount,received,net:e.amount-received,note:e.note || ''}
  })
  const deposits = data.deposits.map(d=>({date:d.date,account:accountName(d.accountId),accountId:d.accountId,source:d.source,currency:currencyOf(d.accountId),amount:d.amount}))
  const transfers = data.transfers.map(t=>({date:t.date,from:accountName(t.from),to:accountName(t.to),fromId:t.from,toId:t.to,fromCurrency:currencyOf(t.from),
    amount:t.amount,toCurrency:currencyOf(t.to),received:t.received ?? t.amount}))
  const adjustments = data.adjustments.map(a=>({date:a.date,time:a.time || '',account:accountName(a.accountId),accountId:a.accountId,currency:currencyOf(a.accountId),amount:a.amount}))
  const accountRows = data.accounts.map(a=>({id:a.id,name:a.name,type:a.type || 'bank',currency:a.currency,opening:a.opening,archived:!!a.archived,updateEvery:a.updateEvery ?? 7}))
  const recurring = data.recurring.map(r=>({kind:r.kind,frequency:r.frequency,name:r.entry?.name ?? r.entry?.source ?? '',paused:!!r.paused}))
  const defaultCurrency = data.settings.currency || 'MYR'
  const found = [...new Set([...expenses.map(e=>e.currency),...accountRows.map(a=>a.currency)])].sort()
  return {expenses,deposits,transfers,adjustments,accounts:accountRows,recurring,defaultCurrency,
    currencies:found.length ? found : [defaultCurrency],
    categories:data.categories.map(c=>c.name),payments:data.paymentTypes.map(p=>p.name)}
}
