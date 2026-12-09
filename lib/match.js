// Finding the user's own names (categories, payment types, accounts and expense names) in free text.
// Shared by the question parser and the entry parser. Pure functions, no page access.
import {nameKey} from './analysis.js'

// Lowercase words separated by single spaces, with a space at each end so ' key ' matches whole words.
export const normalize = text => ' '+text.normalize('NFKC').toLowerCase().replace(/&/g,' and ').replace(/['’]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim()+' '
const STOP = new Set(['and','the','of','other','misc','my','a','an','to','for','on','at','in','by','with','from','account','type'])
// Words that mean a time or a question, never a name, even if a category happens to contain them.
const RESERVED = new Set(['month','months','monthly','week','weeks','weekly','year','years','yearly','day','days','daily','today','yesterday',
  'this','last','next','past','spend','spent','spending','total','much','many','how','what','where','when','did','do','i','me',
  'most','top','average','biggest','largest','times','time','vs','versus','than','more','less','compare','compared','so','far'])
const variants = key => [key,key+'s',key+'es',key.endsWith('s') ? key.slice(0,-1) : null].filter(Boolean)

// Every phrase that can point at a name, with its kind. Full names first; then single words that
// belong to exactly one name ("food" for "Food & drink", "wallet" for "E-wallet").
export function vocabulary(book) {
  const kinds = [['category',book.categories],['payment',book.payments],['account',book.accounts.map(a=>a.name)],
    ['name',[...new Map(book.expenses.map(e=>[nameKey(e.name),e.name])).values()]]]
  const entries = [], rank = {category:0,payment:1,account:2,name:3}
  for (const [kind,names] of kinds) for (const name of names) {
    const key = normalize(name).trim()
    if (key && !RESERVED.has(key)) entries.push({kind,name,key,whole:true})
  }
  const owners = new Map()
  for (const {kind,name,key} of entries) for (const word of key.split(' ')) {
    if (word.length < 3 || STOP.has(word) || RESERVED.has(word)) continue
    const group = kind === 'name' ? 'name' : 'named'
    owners.set(word,[...(owners.get(word) ?? []),{kind,name,group}])
  }
  // A word is useful only if it points to one thing; a category word also beats an expense name.
  for (const [word,list] of owners) {
    const named = [...new Map(list.filter(o=>o.group === 'named').map(o=>[o.kind+o.name,o])).values()]
    const names = [...new Map(list.filter(o=>o.group === 'name').map(o=>[o.name,o])).values()]
    const owner = named.length === 1 ? named[0] : !named.length && names.length === 1 ? names[0] : null
    if (owner && !entries.some(e=>e.key === word)) entries.push({kind:owner.kind,name:owner.name,key:word,whole:false})
  }
  // Joined spellings: "ewallet" for "E-wallet", "gymclass".
  for (const e of [...entries]) if (e.whole && e.key.includes(' ') && e.key.replace(/ /g,'').length >= 5)
    entries.push({...e,key:e.key.replace(/ /g,'')})
  return entries.sort((a,b)=>b.whole-a.whole || b.key.length-a.key.length || rank[a.kind]-rank[b.kind])
}

// Finds names in normalized text, longest first, each word used once. Returns the matches in the
// order they appear, and the text with matched words blanked out.
export function findNames(text,vocab) {
  let rest = text
  const found = []
  for (const entry of vocab) for (const key of variants(entry.key)) {
    let at
    while ((at = rest.indexOf(' '+key+' ')) >= 0) {
      found.push({kind:entry.kind,name:entry.name,at,whole:entry.whole})
      rest = rest.slice(0,at+1)+' '.repeat(key.length)+rest.slice(at+1+key.length)
    }
  }
  return {found:found.sort((a,b)=>a.at-b.at),rest}
}

// Blanks out a matched span so later rules don't read it again.
export const blank = (text,match) => text.slice(0,match.index)+' '.repeat(match[0].length)+text.slice(match.index+match[0].length)
