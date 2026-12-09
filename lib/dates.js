// Calendar dates as ISO strings (YYYY-MM-DD), the user's local dates as stored by Recorder.
// Arithmetic goes through day numbers counted in UTC, so a date never shifts with the time zone.
export const pad = n => String(n).padStart(2,'0')
export const iso = (y,m,d) => `${y}-${pad(m)}-${pad(d)}`
export const parts = s => s.split('-').map(Number)
export const dayNumber = s => { const [y,m,d] = parts(s); return Date.UTC(y,m-1,d)/864e5 }
export function fromDay(n) { const t = new Date(n*864e5); return iso(t.getUTCFullYear(),t.getUTCMonth()+1,t.getUTCDate()) }
export const addDays = (s,n) => fromDay(dayNumber(s)+n)
export const daysBetween = (a,b) => dayNumber(b)-dayNumber(a)
// 0 is Sunday, 1 Monday, ... 6 Saturday (1 January 1970 was a Thursday).
export const weekday = s => (dayNumber(s)+4)%7
export const monthOf = s => s.slice(0,7)
export function daysIn(month) { const [y,m] = parts(month); return new Date(Date.UTC(y,m,0)).getUTCDate() }
export function shiftMonth(month,n) { const [y,m] = parts(month), t = y*12+m-1+n; return `${Math.floor(t/12)}-${pad(t%12+1)}` }
export function monthKeys(first,last) { const keys = []; for (let m = first; m <= last; m = shiftMonth(m,1)) keys.push(m); return keys }
export const monthStart = month => month+'-01'
export const monthEnd = month => month+'-'+pad(daysIn(month))
export const localToday = (d = new Date()) => iso(d.getFullYear(),d.getMonth()+1,d.getDate())
const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
export function shortDate(s,withYear = true) { const [y,m,d] = parts(s); return `${d} ${months[m-1]}`+(withYear ? ` ${y}` : '') }
export function monthLabel(month) { const [y,m] = parts(month); return `${months[m-1]} ${y}` }
// "1–30 Nov 2026", "28 Nov – 3 Dec 2026", or one date.
export function rangeLabel(start,end) {
  if (start === end) return shortDate(start)
  const [y1,m1,d1] = parts(start), [y2,m2] = parts(end)
  if (y1 === y2 && m1 === m2) return `${d1}–${shortDate(end)}`
  return `${shortDate(start,y1 !== y2)} – ${shortDate(end)}`
}
