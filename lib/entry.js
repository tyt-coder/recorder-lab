// Natural-language entry without AI: "grab 12.50 yesterday e-wallet" becomes a draft expense.
// Each rule takes its words out of the line in turn (date, time, amount, the user's own names);
// what's left is the expense's name. The category comes from a category word, or from how the
// same name was categorised before.
import {nameKey} from './analysis.js'
import {addDays,iso,monthOf,pad,parts,shiftMonth,weekday} from './dates.js'
import {currencyCodes,digits,parseAmount,symbol} from './money.js'
import {blank,findNames,normalize} from './match.js'
import {monthIndex} from './periods.js'

const MONTH = '(january|february|march|april|may|june|july|august|september|sept|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|oct|nov|dec)'
const WEEKDAYS = ['sunday','monday','tuesday','wednesday','thursday','friday','saturday']
// Words that join an entry together without being part of its name.
const FILLER = new Set('on at for with by via using paid pay spent spend bought buy got from in the a an of and to today this'.split(' '))
const ORDINAL = '(?:st|nd|rd|th)?'
const QUANTITY = /^ ?(?:x |people|persons|person|pax|friends|kids|adults|pcs|pieces|items|tickets|nights|cups|bottles|boxes)\b/

// A day of this year (or this month) that isn't in the future: "3 dec" in January means last December.
function past(date,today,step) { return date > today ? step(date) : date }
const lastYear = date => `${Number(date.slice(0,4))-1}${date.slice(4)}`
function valid(date) { const [y,m,d] = parts(date); return m >= 1 && m <= 12 && d >= 1 && iso(y,m,d) === addDays(date,0) }

function findDate(t,today) {
  const year = today.slice(0,4)
  const dayMonth = (d,m,y) => { const date = iso(y ?? year,m,d); return valid(date) ? (y ? date : past(date,today,lastYear)) : null }
  const rules = [
    [/ (\d{4})-(\d{2})-(\d{2}) /, m => valid(`${m[1]}-${m[2]}-${m[3]}`) ? `${m[1]}-${m[2]}-${m[3]}` : null],
    // Day first, as in Malaysia and the UK: 1/12 is 1 December. A dot needs a year, so 12.50 stays an amount.
    [/ (\d{1,2})\/(\d{1,2})(?:\/(\d{2}|\d{4}))? /, m => dayMonth(Number(m[1]),Number(m[2]),m[3] && (m[3].length === 2 ? '20'+m[3] : m[3]))],
    [/ (\d{1,2})\.(\d{1,2})\.(\d{4}) /, m => dayMonth(Number(m[1]),Number(m[2]),m[3])],
    [new RegExp(` (?:on )?(?:the )?(\\d{1,2})${ORDINAL} (?:of )?${MONTH}(?: (\\d{4}))? `), m => dayMonth(Number(m[1]),monthIndex(m[2])+1,m[3])],
    [new RegExp(` (?:on )?${MONTH} (\\d{1,2})${ORDINAL}(?: (\\d{4}))? `), m => dayMonth(Number(m[2]),monthIndex(m[1])+1,m[3])],
    [/ day before yesterday /, () => addDays(today,-2)],
    [/ yesterday(?: (?:morning|afternoon|evening|night))? | last night /, () => addDays(today,-1)],
    [/ (\d+|a|one|two|three|four|five|six) (day|week)s? ago /, m => addDays(today,-({a:1,one:1,two:2,three:3,four:4,five:5,six:6}[m[1]] ?? Number(m[1]))*(m[2] === 'week' ? 7 : 1))],
    [new RegExp(` (?:on )?(last )?(${WEEKDAYS.join('|')}|mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun) `), m => {
      const w = WEEKDAYS.findIndex(d=>d.startsWith(m[2].slice(0,3)))
      let back = (weekday(today)-w+7)%7
      if (m[1] && back === 0) back = 7
      return addDays(today,-back)
    }],
    // "on the 3rd": this month, or last month if that date hasn't come yet.
    [/ (?:on )?(?:the )?(\d{1,2})(?:st|nd|rd|th) /, m => {
      const date = `${monthOf(today)}-${pad(Number(m[1]))}`
      return valid(date) ? past(date,today,d=>`${shiftMonth(monthOf(d),-1)}-${d.slice(8)}`) : null
    }],
    [/ (?:today|tonight|this (?:morning|afternoon|evening)) /, () => today]
  ]
  for (const [pattern,make] of rules) {
    const m = pattern.exec(t)
    const date = m && make(m)
    if (date && valid(date)) return {date,rest:blank(t,{index:m.index+1,0:m[0].slice(1,-1)})}
  }
  return {date:null,rest:t}
}

function findTime(t) {
  const rules = [
    [/ (?:at )?(\d{1,2})(?:[:.](\d{2}))? ?(am|pm) /, m => { const h = Number(m[1]); return h >= 1 && h <= 12 ? (h%12+(m[3] === 'pm' ? 12 : 0)) : null }],
    [/ (?:at )?([01]?\d|2[0-3]):([0-5]\d) /, m => Number(m[1])],
    [/ (?:at )?noon /, () => 12],
    [/ (?:at )?midnight /, () => 0]
  ]
  for (const [pattern,hour] of rules) {
    const m = pattern.exec(t), h = m && hour(m)
    if (h !== null && h !== undefined && m) {
      const minutes = m[2] ?? '00'
      if (Number(minutes) < 60) return {time:`${pad(h)}:${minutes}`,rest:blank(t,{index:m.index+1,0:m[0].slice(1,-1)})}
    }
  }
  return {time:'',rest:t}
}

// Amounts with an optional currency code or symbol before or after: "12.50", "rm12.50", "12.50 sgd",
// "$5", "1,200", "12,50". A marked amount (currency or decimals) wins over a bare number.
function findAmount(t,currencies,fallback) {
  const markers = new Map()
  for (const code of currencies) {
    markers.set(code.toLowerCase(),code)
    const s = symbol(code).toLowerCase()
    if (!markers.has(s)) markers.set(s,code)
    // S$ for SGD, A$ for AUD, HK$ for HKD.
    if (s === '$') for (const prefix of [code[0],code.slice(0,2)]) markers.set(prefix.toLowerCase()+'$',code)
  }
  const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
  const mark = [...markers.keys()].sort((a,b)=>b.length-a.length).map(escape).join('|')
  const pattern = new RegExp(` (?:(${mark}) ?)?(\\d{1,3}(?:,\\d{3})+|\\d+)(?:[.,](\\d{1,3}))?(k)?(?: ?(${mark}))?(?= )`,'g')
  const candidates = []
  for (const m of t.matchAll(pattern)) {
    const code = markers.get(m[1] ?? m[5] ?? '') ?? null
    const whole = m[2].replace(/,/g,''), fraction = m[3]
    // "1,200" matched as thousands above; "12,50" reads as a decimal comma.
    candidates.push({code,text:whole+(fraction ? '.'+fraction : ''),thousand:!!m[4],marked:!!(code || fraction),match:m})
  }
  // "for 2 people", "3 pcs": a bare number counting things isn't the price.
  const quantity = c => !c.marked && (QUANTITY.test(t.slice(c.match.index+c.match[0].length)) || / for $/.test(t.slice(0,c.match.index+1)))
  const pick = candidates.find(c=>c.marked) ?? candidates.find(c=>!quantity(c)) ?? candidates[0]
  if (!pick) return {amount:null,currency:null,rest:t}
  const currency = pick.code ?? fallback
  let amount = parseAmount(pick.text,currency)
  if (amount && pick.thousand) amount *= 1000
  // Too many decimals for the currency (1.234 MYR) is not an amount we can store.
  if (pick.text.includes('.') && pick.text.split('.')[1].length > digits(currency)) amount = null
  return {amount,currency,rest:blank(t,{index:pick.match.index+1,0:pick.match[0].slice(1)}),explicit:!!pick.code}
}

const titleCase = s => s.charAt(0).toUpperCase()+s.slice(1)
// Joining words are dropped only at the ends: "lunch with colleagues" keeps its "with".
function trim(list) {
  let a = 0, b = list.length
  while (a < b && FILLER.has(list[a])) a++
  while (b > a && FILLER.has(list[b-1])) b--
  return list.slice(a,b).join(' ')
}
// Common words and the category names they usually belong to, matched against the user's own categories.
const HINTS = [
  [/^(taxi|uber|bus|train|mrt|lrt|ktm|toll|tolls|petrol|parking|flight|flights|ferry|ride|rides|car|charging)$/,['transport','travel','car']],
  [/^(lunch|dinner|breakfast|brunch|supper|coffee|tea|latte|meal|snack|snacks|drink|drinks|groceries|grocery|restaurant|cafe|bakery|pizza|burger|nasi|roti|mamak)$/,['food','dining','eating','groceries','drink']],
  [/^(shoes|shirt|clothes|dress|jeans|bag|laptop|tv|headphones|book|books|gift|gifts|watch|furniture)$/,['shopping','shop','gifts']],
  [/^(rent|electricity|water|internet|wifi|bill|insurance|mobile|subscription|netflix|spotify|streaming)$/,['bills','utilities','subscriptions']],
  [/^(movie|movies|cinema|concert|game|games)$/,['entertainment','fun','leisure']],
  [/^(doctor|clinic|pharmacy|medicine|dentist|hospital)$/,['health','medical']]
]
// No category word and no history for this exact name: an earlier name inside it ("starbucks latte"),
// then the common-word hints. Only a single clear answer counts.
function guessCategory(book,vocab,text) {
  if (!text) return null
  const earlier = findNames(normalize(text),vocab.filter(v=>v.kind === 'name')).found
  const pool = earlier.some(f=>f.whole) ? earlier.filter(f=>f.whole) : earlier
  const names = [...new Set(pool.map(f=>f.name))]
  if (names.length === 1) return history(book,nameKey(names[0])).category
  const hinted = new Set()
  for (const word of normalize(text).trim().split(' ')) for (const [pattern,hints] of HINTS)
    if (pattern.test(word)) for (const c of book.categories) if (normalize(c).trim().split(' ').some(w=>hints.includes(w))) hinted.add(c)
  return hinted.size === 1 ? [...hinted][0] : null
}
// The category used most often for this name before, and the name as it was written then.
function history(book,key) {
  const counts = new Map()
  let written = null
  for (const e of book.expenses) if (nameKey(e.name) === key) { counts.set(e.category,(counts.get(e.category) ?? 0)+1); written = e.name }
  const category = [...counts].sort((a,b)=>b[1]-a[1])[0]?.[0] ?? null
  return {category,written}
}

export function parseEntry(text,book,vocab,today,defaultCurrency) {
  let t = ' '+text.normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim()+' '
  if (!t.trim()) return {ok:false,reason:'Type an expense, like "grab 12.50 yesterday e-wallet".'}
  const date = findDate(t,today); t = date.rest
  const time = findTime(t); t = time.rest
  const money = findAmount(t,[...new Set([defaultCurrency,...book.currencies])].filter(c=>currencyCodes.has(c)),defaultCurrency); t = money.rest
  // Payment types and accounts first, then category words, on the plain words that are left.
  const words = normalize(t)
  const paid = findNames(words,vocab.filter(v=>v.kind === 'payment' || v.kind === 'account'))
  const named = findNames(paid.rest,vocab.filter(v=>v.kind === 'category'))
  const pick = (found,kind) => found.find(f=>f.kind === kind)?.name ?? null
  const payment = pick(paid.found,'payment'), account = pick(paid.found,'account')
  let category = pick(named.found,'category')
  // A payment word that fits more than one ("card", "bank") is left out of the name and asked about.
  const ambiguous = new Set(vocab.filter(v=>v.kind === 'payment' || v.kind === 'account').flatMap(v=>v.key.split(' ')))
  const unclear = named.rest.split(' ').filter(w=>ambiguous.has(w))
  const clean = text => trim(text.split(' ').filter(w=>w && !ambiguous.has(w)))
  // An earlier expense name wins over a category word inside it: "phone bill" stays "Phone bill".
  const whole = clean(paid.rest), known = history(book,nameKey(whole))
  const nameText = known.written ? whole : clean(named.rest)
  const past = known.written ? known : history(book,nameKey(nameText))
  let name = past.written ?? titleCase(nameText)
  if (!name && category) name = category
  if (!category) category = past.category ?? guessCategory(book,vocab,nameText)
  const draft = {date:date.date ?? today,time:time.time,name,category,payment,account,currency:money.currency ?? defaultCurrency,amount:money.amount,note:''}
  // An account holds one currency; an expense from it must be in that currency.
  const held = account && book.accounts.find(a=>a.name === account)
  if (held && !money.explicit) draft.currency = held.currency
  const missing = []
  if (!draft.amount) missing.push('amount')
  if (!draft.name) missing.push('name')
  if (!draft.category) missing.push('category')
  if (held && held.currency !== draft.currency) missing.push('account currency')
  if (!payment && !account && unclear.length) missing.push(`payment type ("${unclear.join(' ')}" fits more than one)`)
  return {ok:true,draft,missing}
}
