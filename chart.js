// The one interactive chart the lab draws outside Explore: bars or a line, with a readout above the
// plot that follows a finger, the mouse or the arrow keys, a crosshair on the chosen point, and a
// way into what is behind each point. Every chart can also be read as a table. Drawing only: the
// numbers arrive ready, already formatted by the caller where they are text.
//
// chart({type, points, format, summary, label, height, ref, band, likely})
//   points: [{label, tick, value, tips:[text], highlight, action, actionLabel}]; value may be null
//   ref:    {values, label}      a dashed reference line (a typical pace, say)
//   band:   {low, high, label}   a shaded range, null where it doesn't apply
//   likely: {values, label}      a dashed line inside the band
// The returned element carries `geometry`: where each bar, line point and dot sits, keyed by point
// label, so motion.js can move a redrawn chart from its old shape to its new one.
import {expand} from './motion.js'
const ns = 'http://www.w3.org/2000/svg'
const svg = (tag,attrs = {},text) => { const n = document.createElementNS(ns,tag); for (const k in attrs) n.setAttribute(k,attrs[k]); if (text) n.textContent = text; return n }
const html = (tag,props = {},...children) => { const e = Object.assign(document.createElement(tag),props); e.append(...children.flat().filter(c=>c !== null && c !== undefined)); return e }
const path = pts => pts.map(([x,y],i)=>`${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join('')

export function chart({type = 'bars',points,format,summary = '',label = '',height = 150,ref = null,band = null,likely = null,zero = type === 'bars'}) {
  const w = 340, h = height, top = 8, bottom = 20, side = 6, n = points.length, step = (w-2*side)/Math.max(n,1)
  const all = [...(zero ? [0] : []),...points.map(p=>p.value),...(ref?.values ?? []),...(band?.low ?? []),...(band?.high ?? []),...(likely?.values ?? [])].filter(v=>v !== null && v !== undefined)
  // Bars start at zero, so a bar's height is its size; a line spans its own values, so change shows.
  const max = Math.max(...all), min = Math.min(...all), pad = max === min ? Math.abs(max)*0.1 || 1 : 0
  const top0 = max+pad, span = max-min+2*pad || 1, lo = min-pad
  const y = v => top+(h-top-bottom)*(top0-v)/span, x = i => side+step*(i+0.5)
  const plot = svg('svg',{viewBox:`0 0 ${w} ${h}`,class:'viz-plot',role:'img','aria-label':label,tabindex:0})
  if (lo < 0 && top0 > 0) plot.append(svg('line',{x1:side,x2:w-side,y1:y(0),y2:y(0),class:'viz-zero'}))
  plot.append(svg('line',{x1:side,x2:w-side,y1:h-bottom,y2:h-bottom,class:'viz-base'}))
  if (band) {
    const idx = points.map((_,i)=>i).filter(i=>band.low[i] !== null && band.low[i] !== undefined)
    if (idx.length) plot.append(svg('path',{class:'viz-band',d:path(idx.map(i=>[x(i),y(band.high[i])]))+path(idx.reverse().map(i=>[x(i),y(band.low[i])])).replace('M','L')+'Z'}))
  }
  const marks = [], floor = h-bottom
  const geometry = {floor,base:zero ? y(0) : floor,bars:[],lines:[],dots:[],extras:[...plot.children],ticks:[]}
  if (type === 'bars') points.forEach((p,i)=>{
    const v = p.value ?? 0, y0 = y(Math.max(v,0)), bh = Math.max(Math.abs(y(v)-y(0)),v ? 1 : 0), bx = side+step*i+step*0.14, bw = Math.max(step*0.72,1)
    const bar = svg('rect',{x:bx,y:y0,width:bw,height:bh,rx:Math.min(3,step*0.2),class:'viz-bar'+(p.highlight ? ' on' : '')})
    marks.push(bar); plot.append(bar); geometry.bars.push({el:bar,label:p.label,x:bx,y:y0,w:bw,h:bh})
  })
  const line = (values,cls) => {
    const runs = [[]]
    values.forEach((v,i)=>{ if (v === null || v === undefined) { if (runs.at(-1).length) runs.push([]) } else runs.at(-1).push(i) })
    for (const run of runs) if (run.length) {
      const pts = run.map(i=>({x:x(i),y:y(values[i]),label:points[i].label})), node = svg('path',{d:path(pts.map(q=>[q.x,q.y])),class:cls})
      plot.append(node)
      if (cls === 'viz-line') geometry.lines.push({el:node,pts}); else geometry.extras.push(node)
    }
  }
  if (ref) line(ref.values,'viz-ref')
  if (likely) line(likely.values,'viz-likely')
  if (type === 'line') {
    line(points.map(p=>p.value),'viz-line')
    if (n <= 40) points.forEach((p,i)=>{ if (p.value !== null) {
      const dot = svg('circle',{cx:x(i),cy:y(p.value),r:p.highlight ? 3.5 : 2.5,class:'viz-dot'})
      plot.append(dot); geometry.dots.push({el:dot,label:p.label,x:x(i),y:y(p.value)})
    } })
  }
  const every = Math.ceil(n/6)
  points.forEach((p,i)=>{ if (i % every === 0) { const t = svg('text',{x:x(i),y:h-5,class:'viz-tick'},p.tick ?? p.label); plot.append(t); geometry.ticks.push(t) } })
  // The crosshair and ring sit at the origin and move by transform, so moving between points glides.
  const cross = svg('line',{x1:0,x2:0,y1:top-4,y2:h-bottom,class:'viz-cross',visibility:'hidden'})
  const ring = svg('circle',{cx:0,cy:0,r:5,class:'viz-ring',visibility:'hidden'})
  plot.append(cross,ring)

  const head = html('span',{className:'viz-head'}), body = html('span',{className:'viz-body'})
  const go = html('button',{type:'button',className:'viz-go',hidden:true})
  const readout = html('div',{className:'viz-readout'},html('span',{className:'viz-text',role:'status'},head,body),go)
  const tableButton = html('button',{type:'button',className:'viz-table-toggle',textContent:'Table',ariaPressed:'false'})
  const table = html('div',{className:'viz-table',hidden:true})
  const hint = points.some(p=>p.action) ? 'Touch the chart to read it; tap again to open.' : 'Touch the chart to read it.'
  const box = html('div',{className:'viz'},readout,plot,html('div',{className:'viz-foot'},
    html('span',{className:'viz-hint',textContent:summary ? hint : ''}),tableButton),table)

  let at = null
  const show = i => {
    at = i
    if (i === null) {
      head.textContent = summary || hint; body.textContent = ''; go.hidden = true; readout.classList.add('idle')
      cross.setAttribute('visibility','hidden'); ring.setAttribute('visibility','hidden')
      marks.forEach(m=>m.classList.remove('sel')); return
    }
    const p = points[i]
    readout.classList.remove('idle')
    head.textContent = p.label; body.textContent = [p.value === null ? null : format(p.value),...(p.tips ?? [])].filter(Boolean).join(' · ')
    go.hidden = !p.action; go.textContent = p.actionLabel ?? 'Open →'
    cross.style.transform = `translate(${x(i)}px,0)`; cross.setAttribute('visibility','visible')
    if (type === 'line' && p.value !== null) { ring.style.transform = `translate(${x(i)}px,${y(p.value)}px)`; ring.setAttribute('visibility','visible') }
    else ring.setAttribute('visibility','hidden')
    marks.forEach((m,k)=>m.classList.toggle('sel',k === i))
  }
  const run = i => { if (i !== null && points[i].action) points[i].action() }
  const indexAt = event => {
    const r = plot.getBoundingClientRect(), vx = (event.clientX-r.left)/r.width*w
    return Math.min(n-1,Math.max(0,Math.floor((vx-side)/step)))
  }
  let before = null
  plot.addEventListener('pointerdown',event=>{ before = at; show(indexAt(event)) })
  plot.addEventListener('pointermove',event=>{ if (event.pointerType === 'mouse' || event.buttons) show(indexAt(event)) })
  // Leaving the plot for the readout keeps the point, so its Open button can be reached.
  box.addEventListener('pointerleave',event=>{ if (event.pointerType === 'mouse') show(null) })
  // A mouse opens on the first click; a finger reads first and opens on a second tap of the same point.
  plot.addEventListener('click',event=>{ const i = indexAt(event); if (event.pointerType === 'mouse' || before === i) run(i); before = i })
  plot.addEventListener('keydown',event=>{
    const keys = {ArrowRight:1,ArrowLeft:-1}
    if (event.key in keys) { event.preventDefault(); show(Math.min(n-1,Math.max(0,(at ?? (keys[event.key] > 0 ? -1 : n))+keys[event.key]))) }
    else if (event.key === 'Home' || event.key === 'End') { event.preventDefault(); show(event.key === 'Home' ? 0 : n-1) }
    else if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); run(at) }
    else if (event.key === 'Escape') show(null)
  })
  go.addEventListener('click',()=>run(at))
  tableButton.addEventListener('click',()=>{
    const open = table.hidden
    if (open && !table.firstChild) table.append(html('table',{className:'x-table'},html('tbody',{},points.map(p=>html('tr',{},
      html('td',{},p.action ? html('button',{type:'button',className:'link-cell',textContent:p.label,onclick:p.action}) : p.label),
      html('td',{textContent:p.value === null ? '–' : format(p.value)}),
      html('td',{className:'fine',textContent:(p.tips ?? []).join(' · ')}))))))
    table.hidden = !open; tableButton.setAttribute('aria-pressed',String(open))
    if (open) expand(table)
  })
  show(null)
  box.geometry = geometry
  return box
}
