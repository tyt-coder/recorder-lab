// Scoring for the rule-based parsers: accuracy per field, whole cases right, and every miss.
import {parseQuestion} from '../lib/ask.js'
import {parseEntry} from '../lib/entry.js'
import {loadBackup} from '../lib/load.js'
import {vocabulary} from '../lib/match.js'
import {sampleBackup} from '../lib/sample.js'
import {TODAY,entries,heldOutEntries,heldOutQuestions,questions} from './cases.js'

const book = loadBackup(JSON.stringify(sampleBackup(TODAY))), vocab = vocabulary(book)
const same = (a,b) => JSON.stringify(a) === JSON.stringify(b)

// The parts of a parsed question that a case can check.
function questionFields(text) {
  const parsed = parseQuestion(text,book,vocab,TODAY,'MYR')
  if (!parsed.ok) return {refuse:true}
  const {intent,currency,filters,periods,n,by,unit} = parsed.query
  return {intent,currency,filters:Object.values(filters).flat().sort(),periods:periods.map(p=>[p.start,p.end]),
    ...(n === undefined ? {} : {n}),...(by === undefined ? {} : {by}),...(unit === undefined ? {} : {unit})}
}
function entryFields(text) {
  const {draft} = parseEntry(text,book,vocab,TODAY,'MYR')
  return draft
}

export function score(cases,read) {
  const fields = {}, misses = []
  let whole = 0
  for (const c of cases) {
    const got = read(c.text), wrong = []
    for (const [key,want] of Object.entries(c.expect)) {
      const ok = same(got[key] ?? null,want)
      fields[key] ??= {right:0,total:0}; fields[key].total++; if (ok) fields[key].right++
      if (!ok) wrong.push(`${key}: wanted ${JSON.stringify(want)}, got ${JSON.stringify(got[key] ?? null)}`)
    }
    // A refusal that wasn't expected, or an answer that should have been a refusal, is wrong whole.
    if (got.refuse && !c.expect.refuse) wrong.push('refused')
    if (wrong.length) misses.push({text:c.text,wrong}); else whole++
  }
  return {cases:cases.length,whole,fields,misses}
}

export const evaluate = () => ({
  'questions (dev)':score(questions,questionFields),'questions (held out)':score(heldOutQuestions,questionFields),
  'entries (dev)':score(entries,entryFields),'entries (held out)':score(heldOutEntries,entryFields)
})
