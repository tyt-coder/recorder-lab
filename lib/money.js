// Amounts are integer minor units. Digits per currency come from Intl, as in Recorder; never 100.
const places = new Map()
export const currencyCodes = new Set(Intl.supportedValuesOf('currency'))
export function digits(code) {
  if (!places.has(code)) places.set(code,new Intl.NumberFormat('en',{style:'currency',currency:code}).resolvedOptions().maximumFractionDigits)
  return places.get(code)
}
// An exact decimal string: 12345 MYR -> "123.45", JPY -> "12345", KWD -> "12.345".
export function decimal(minor,code) {
  const p = digits(code), s = String(Math.abs(minor)).padStart(p+1,'0')
  return (minor < 0 ? '-' : '')+(p ? s.slice(0,-p)+'.'+s.slice(-p) : s)
}
const group = s => s.replace(/\B(?=(\d{3})+(?!\d))/g,',')
export function format(minor,code) {
  const [whole,fraction] = decimal(minor,code).split('.')
  return `${code} ${group(whole)}${fraction === undefined ? '' : '.'+fraction}`
}
// "12.5" -> 1250 for MYR. Returns null when the text isn't a positive amount the currency can hold.
export function parseAmount(text,code) {
  const match = /^(\d+)(?:\.(\d+))?$/.exec(text)
  const p = digits(code)
  if (!match || (match[2] || '').length > p) return null
  const n = Number(match[1]+(match[2] || '').padEnd(p,'0'))
  return Number.isSafeInteger(n) && n > 0 ? n : null
}
// For charts only; sums always use integer minor units.
export const toNumber = (minor,code) => minor/10**digits(code)
// The short symbol a person types, like RM for MYR or $ for SGD.
export function symbol(code) {
  return new Intl.NumberFormat('en',{style:'currency',currency:code,currencyDisplay:'narrowSymbol'}).formatToParts(0).find(p=>p.type === 'currency').value
}
