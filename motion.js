// Motion: what makes the lab move like an iPhone app instead of jumping like a web page. Sheets slide
// up and can be dragged down, charts move from their old shape to the new one, pages and panels
// ease in, the large title shrinks on scroll. Drawing only, no data. With Reduce Motion on, movement
// becomes a short fade or nothing.
const motionQuery = matchMedia('(prefers-reduced-motion: reduce)')
export const reduced = () => motionQuery.matches
const EASE = 'cubic-bezier(.2,.8,.2,1)'
const easeOut = t => 1-Math.pow(1-t,4)

// Runs a Web Animation; with Reduce Motion, only the opacity of it, quickly. Resolves when done.
export function play(node,frames,{duration = 280,easing = EASE,delay = 0} = {}) {
  if (!node.animate) return Promise.resolve()
  if (reduced()) {
    frames = frames.map(({transform,...rest})=>rest)
    if (!frames.some(f=>'opacity' in f)) return Promise.resolve()
    duration = Math.min(duration,120); delay = 0
  }
  return node.animate(frames,{duration,easing,delay,fill:'backwards'}).finished.catch(()=>{})
}
// A page or a block of content arriving; dir slides it in from the side it came from.
export const enter = (node,dir = 0) => play(node,[{opacity:0,transform:dir ? `translateX(${dir*18}px)` : 'translateY(6px)'},{opacity:1,transform:'none'}],{duration:dir ? 300 : 260})

// A panel opening to its full height, or closing to nothing.
export function expand(node) {
  if (reduced()) return play(node,[{opacity:0},{opacity:1}])
  const h = node.scrollHeight; node.style.overflow = 'hidden'
  return play(node,[{height:'0px',opacity:0},{height:h+'px',opacity:1}],{duration:340}).then(()=>{ node.style.overflow = '' })
}
export function collapse(node) {
  if (reduced() || node.hidden) return Promise.resolve()
  const h = node.offsetHeight; node.style.overflow = 'hidden'
  return node.animate([{height:h+'px',opacity:1},{height:'0px',opacity:0}],{duration:240,easing:'ease-in',fill:'forwards'}).finished
    .catch(()=>{}).then(anim=>{ node.style.overflow = ''; node.getAnimations().forEach(a=>a.cancel()) })
}

// ---------- Charts ----------
// A chart placed where one was before moves from the old one: bars grow or shrink, and the line's
// points travel to their new places, matched by label. A first chart grows up from its baseline.
const charts = new WeakMap()
export function place(host,...nodes) {
  host.replaceChildren(...nodes)
  const g = host.querySelector('.viz')?.geometry, old = charts.get(host)
  if (g) charts.set(host,g); else charts.delete(host)
  if (g && !reduced()) morph(old,g)
}
export const fresh = host => charts.delete(host)

const mix = (a,b,t) => a+(b-a)*t
const d = pts => pts.map((q,i)=>`${i ? 'L' : 'M'}${q.x.toFixed(1)},${q.y.toFixed(1)}`).join('')
function morph(old,g) {
  const steps = [], oldBars = new Map((old?.bars ?? []).map(b=>[b.label,b]))
  for (const b of g.bars) {
    const o = oldBars.get(b.label) ?? {x:b.x,w:b.w,y:g.base,h:0}
    if (o.x === b.x && o.y === b.y && o.w === b.w && o.h === b.h) continue
    steps.push(t=>{ b.el.setAttribute('x',mix(o.x,b.x,t)); b.el.setAttribute('width',mix(o.w,b.w,t)); b.el.setAttribute('y',mix(o.y,b.y,t)); b.el.setAttribute('height',mix(o.h,b.h,t)) })
  }
  // Each point of a line starts where the same label was; a new point starts at its nearest
  // neighbour's start, so a longer range unfolds from the old line's end. No old line: the floor.
  const was = new Map((old?.lines ?? []).flatMap(l=>l.pts).map(q=>[q.label,q]))
  const startOf = new Map()
  for (const line of g.lines) {
    const starts = line.pts.map(q=>was.get(q.label) ?? null)
    const firstKnown = starts.find(Boolean)
    let last = firstKnown
    starts.forEach((s,i)=>{ if (s) last = s; else starts[i] = last ? {x:last.x,y:last.y} : {x:line.pts[i].x,y:g.floor} })
    line.pts.forEach((q,i)=>startOf.set(q.label,starts[i]))
    if (starts.every((s,i)=>s.x === line.pts[i].x && s.y === line.pts[i].y)) continue
    steps.push(t=>line.el.setAttribute('d',d(line.pts.map((q,i)=>({x:mix(starts[i].x,q.x,t),y:mix(starts[i].y,q.y,t)})))))
  }
  for (const dot of g.dots) {
    const s = startOf.get(dot.label) ?? {x:dot.x,y:g.floor}
    if (s.x !== dot.x || s.y !== dot.y) steps.push(t=>{ dot.el.setAttribute('cx',mix(s.x,dot.x,t)); dot.el.setAttribute('cy',mix(s.y,dot.y,t)) })
  }
  // Shaded ranges and reference lines fade in; tick labels fade when they changed.
  const extras = g.extras.filter(e=>!e.classList.contains('viz-base'))
  if (!old) extras.forEach(e=>play(e,[{opacity:0},{opacity:1}],{duration:300,delay:180}))
  if (!old || old.ticks.map(t=>t.textContent).join() !== g.ticks.map(t=>t.textContent).join()) g.ticks.forEach(t=>play(t,[{opacity:0},{opacity:1}],{duration:240}))
  if (!steps.length) return
  const duration = old ? 420 : 560, start = performance.now()
  const frame = now => { const t = Math.min(1,Math.max(0,(now-start)/duration)), e = easeOut(t); for (const s of steps) s(e); if (t < 1) requestAnimationFrame(frame) }
  frame(start)
  requestAnimationFrame(frame)
}

// ---------- Segmented controls ----------
// One thumb behind the chosen option, sliding to the new choice when it changes.
export function slide(host,from,to,count) {
  host.classList.add('thumbed')
  host.style.setProperty('--n',count); host.style.setProperty('--i',from)
  if (from === to) return
  host.firstElementChild.getBoundingClientRect()
  host.style.setProperty('--i',to)
}

// ---------- Sheets ----------
// Every <dialog class="sheet"> slides up from the bottom over a fading backdrop and slides back
// down to close, whether closed by code, its button, Escape, a tap above it, or a drag down.
export function sheets() {
  const native = {open:HTMLDialogElement.prototype.showModal,close:HTMLDialogElement.prototype.close}
  for (const sheet of document.querySelectorAll('dialog.sheet')) {
    sheet.prepend(Object.assign(document.createElement('div'),{className:'grabber',ariaHidden:'true'}))
    let closing = null
    const settle = () => { clearTimeout(closing?.timer); if (closing) sheet.removeEventListener('transitionend',closing.end); closing = null }
    sheet.showModal = () => {
      settle()
      if (!sheet.open) { native.open.call(sheet); sheet.scrollTop = 0 }
      sheet.style.transform = ''; sheet.style.transition = ''
      sheet.getBoundingClientRect()
      requestAnimationFrame(()=>sheet.classList.add('shown'))
    }
    sheet.close = value => {
      if (!sheet.open || closing) return
      sheet.classList.remove('shown'); sheet.style.transform = ''; sheet.style.transition = ''
      const done = () => { settle(); native.close.call(sheet,value) }
      closing = {end:e=>{ if (e.target === sheet && e.propertyName === 'transform') done() },timer:setTimeout(done,reduced() ? 0 : 520)}
      sheet.addEventListener('transitionend',closing.end)
    }
    sheet.addEventListener('close',()=>{ settle(); sheet.classList.remove('shown'); sheet.style.transform = '' })
    sheet.addEventListener('cancel',event=>{ event.preventDefault(); sheet.close() })
    sheet.addEventListener('submit',event=>{ if (event.target.method === 'dialog') { event.preventDefault(); sheet.close() } })
    sheet.addEventListener('click',event=>{ if (event.target === sheet && event.clientY < sheet.getBoundingClientRect().top) sheet.close() })
    draggable(sheet)
  }
}

// Dragging down from the top of a sheet (or anywhere on its grabber) moves it with the finger;
// let go past a third of its height, or with a flick, and it closes; otherwise it springs back.
function draggable(sheet) {
  let drag = null
  const scrolledInside = node => { for (let n = node; n && n !== sheet; n = n.parentElement) if (n.scrollTop > 0) return true; return false }
  const begin = (x,y,target,time) => { drag = {x,y,time,on:null,dy:0,grab:!!target.closest?.('.grabber'),trail:[{y,time}]} }
  const move = (x,y,time,event) => {
    if (!drag) return
    if (drag.on === null) {
      const dx = x-drag.x, dy = y-drag.y
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return
      drag.on = dy > 0 && Math.abs(dy) > Math.abs(dx) && (drag.grab || (sheet.scrollTop <= 0 && !scrolledInside(event.target)))
      if (!drag.on) return
      drag.y = y; sheet.style.transition = 'none'
    }
    if (!drag.on) return
    event.preventDefault()
    drag.dy = Math.max(0,y-drag.y)
    sheet.style.transform = `translateY(${drag.dy}px)`
    drag.trail.push({y,time}); if (drag.trail.length > 5) drag.trail.shift()
  }
  const end = () => {
    if (!drag?.on) { drag = null; return }
    const a = drag.trail[0], b = drag.trail.at(-1), speed = (b.y-a.y)/Math.max(1,b.time-a.time)
    const away = drag.dy > sheet.offsetHeight/3 || (speed > 0.5 && drag.dy > 20)
    drag = null; sheet.style.transition = ''
    if (away) sheet.close(); else sheet.style.transform = ''
  }
  sheet.addEventListener('touchstart',e=>{ if (e.touches.length === 1) begin(e.touches[0].clientX,e.touches[0].clientY,e.target,e.timeStamp); else drag = null },{passive:true})
  sheet.addEventListener('touchmove',e=>move(e.touches[0].clientX,e.touches[0].clientY,e.timeStamp,e),{passive:false})
  sheet.addEventListener('touchend',end); sheet.addEventListener('touchcancel',end)
  // A mouse drags by the grabber only.
  const grabber = sheet.querySelector('.grabber')
  grabber.addEventListener('pointerdown',e=>{ if (e.pointerType !== 'mouse') return; grabber.setPointerCapture(e.pointerId); begin(e.clientX,e.clientY,grabber,e.timeStamp) })
  grabber.addEventListener('pointermove',e=>{ if (e.pointerType === 'mouse' && drag) move(e.clientX,e.clientY,e.timeStamp,e) })
  grabber.addEventListener('pointerup',e=>{ if (e.pointerType === 'mouse') end() })
}

// ---------- Frame ----------
// The large title shrinks into the bar as the page scrolls, and a hairline appears under it.
export function largeTitle(header) {
  let queued = false
  const update = () => { queued = false; header.style.setProperty('--shrink',Math.min(1,Math.max(0,scrollY/56)).toFixed(3)) }
  addEventListener('scroll',()=>{ if (!queued) { queued = true; requestAnimationFrame(update) } },{passive:true})
  update()
}
// iPhone shows :active (the pressed look) only on pages that listen for touches.
export function pressable() { document.addEventListener('touchstart',()=>{},{passive:true}) }
// A <details> opening eases its content in.
export function disclosures() {
  document.addEventListener('toggle',event=>{
    const node = event.target
    if (node.tagName === 'DETAILS' && node.open) for (const child of node.children) if (child.tagName !== 'SUMMARY') enter(child)
  },true)
}
