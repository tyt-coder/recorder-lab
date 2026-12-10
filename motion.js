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
const shrinkAt = scroll => Math.min(1,Math.max(0,scroll/56))
let titleBar = null
export function largeTitle(header) {
  titleBar = header
  let queued = false
  const update = () => { queued = false; if (!staged) header.style.setProperty('--shrink',shrinkAt(scrollY).toFixed(3)) }
  addEventListener('scroll',()=>{ if (!queued) { queued = true; requestAnimationFrame(update) } },{passive:true})
  update()
}

// ---------- Going back and forward ----------
// Two pages on stage at once, as on iPhone: the deeper page lies on top and slides off to the right
// (back) or in from the right (forward), while the page beneath moves a third as far and is shaded.
// p is how far the top page has moved off: 0 covers the screen, 1 is gone. Each page keeps its own
// scroll while on stage; only transforms and opacity change from frame to frame.
let staged = null
const CURVE = 'cubic-bezier(.2,.9,.25,1)'
export function stage(over,under,{top,overScroll,underScroll,titles = null}) {
  staged?.finish()
  const main = over.parentElement, box = main.getBoundingClientRect(), pad = parseFloat(getComputedStyle(main).paddingLeft)
  const W = innerWidth, title = titleBar?.querySelector('h1'), shade = document.createElement('div')
  // The page keeps its height so the document's scroll can't jump while both pages are fixed.
  main.style.height = Math.max(main.offsetHeight,scrollY+innerHeight)+'px'
  const pin = (node,scroll,cls) => {
    node.hidden = false; node.classList.add(cls)
    Object.assign(node.style,{position:'fixed',top:(top-scroll)+'px',left:'0',width:'100%',paddingLeft:(box.left+pad)+'px',
      paddingRight:(W-box.right+pad)+'px',minHeight:(innerHeight-(top-scroll))+'px'})
  }
  pin(under,underScroll,'stage-under'); pin(over,overScroll,'stage-over')
  shade.className = 'stage-shade'; document.body.append(shade)
  const parts = [over,under,shade,...(title ? [title] : [])]
  const set = (p,withTitle = true) => {
    over.style.transform = `translate3d(${(p*W).toFixed(1)}px,0,0)`
    under.style.transform = `translate3d(${(-0.3*W*(1-p)).toFixed(1)}px,0,0)`
    shade.style.opacity = ((1-p)*0.12).toFixed(3)
    // The title crossfades halfway, and the bar's title size follows the page being uncovered.
    if (withTitle && title && titles) { title.textContent = p < 0.5 ? titles[0] : titles[1]; title.style.opacity = Math.abs(2*p-1).toFixed(3) }
    titleBar?.style.setProperty('--shrink',(shrinkAt(overScroll)*(1-p)+shrinkAt(underScroll)*p).toFixed(3))
  }
  let at = 0, timer = 0, pending = null, ended = false
  const self = {
    set:p=>{ at = p; for (const n of parts) n.style.transition = 'none'; set(p) },
    // Moves to `to` (0 or 1) at a speed that carries on from the finger's.
    go:(to,{velocity = 0} = {}) => new Promise(resolve=>{
      const left = Math.abs(to-at)*W, speed = Math.abs(velocity)
      const ms = reduced() ? 0 : Math.round(Math.min(420,Math.max(200,speed > 0.3 ? left/speed*1.6 : 160+left*0.6)))
      at = to
      if (!ms) { set(to); return resolve() }
      for (const n of [over,under,shade]) n.style.transition = `transform ${ms}ms ${CURVE}, opacity ${ms}ms ${CURVE}`
      set(to,false)
      // The title fades out, changes, and fades back in over the same time.
      if (title && titles) {
        const next = titles[to], from = +(title.style.opacity || 1)
        title.style.transition = 'none'; title.style.opacity = ''
        if (title.textContent !== next) title.animate([{opacity:from},{opacity:0}],{duration:ms/2,easing:'ease-in'}).finished
          .then(()=>{ if (ended) return; title.textContent = next; title.animate([{opacity:0},{opacity:1}],{duration:ms/2,easing:'ease-out'}) }).catch(()=>{})
        else title.animate([{opacity:from},{opacity:1}],{duration:ms/2})
      }
      pending = resolve; timer = setTimeout(()=>{ pending = null; resolve() },ms+30)
    }),
    // Back to normal: both pages back in the flow, one hidden, the document at the given scroll.
    end:({hide,scroll}) => {
      if (ended) return
      ended = true; clearTimeout(timer); pending?.(); pending = null
      for (const n of [over,under]) { n.classList.remove('stage-over','stage-under'); for (const k of ['position','top','left','width','paddingLeft','paddingRight','minHeight','transform','transition']) n.style[k] = '' }
      if (title) { title.getAnimations().forEach(a=>a.cancel()); title.style.opacity = ''; title.style.transition = '' }
      shade.remove(); main.style.height = ''; if (hide) hide.hidden = true
      if (staged === self) staged = null
      scrollTo(0,scroll)
      titleBar?.style.setProperty('--shrink',shrinkAt(scrollY).toFixed(3))
    },
    finish:() => self.end(self.after ?? {hide:under,scroll:overScroll}),
    after:null
  }
  staged = self; set(0)
  return self
}

// A move that starts while another is still sliding finishes that one first, where it was going.
export const settle = () => staged?.finish()

// A swipe from the left edge. `start` is asked once the finger has moved right, and returns a stage
// to drive (set, then commit or cancel with the finger's speed), or nothing if there is nowhere to go.
// The listener that can stop scrolling exists only while such a swipe is under way, so ordinary
// scrolling never waits for it.
export function edgeSwipe(start) {
  let g = null, frame = 0
  const move = e => {
    const t = e.touches[0], dx = t.clientX-g.x, dy = t.clientY-g.y
    if (!g.on) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return
      if (dx <= 0 || Math.abs(dy) > Math.abs(dx) || !(g.ctl = start())) return stop()
      g.on = true; g.x = t.clientX
    }
    e.preventDefault()
    g.p = Math.max(0,Math.min(1,(t.clientX-g.x)/innerWidth))
    g.trail.push({x:t.clientX,time:e.timeStamp}); if (g.trail.length > 6) g.trail.shift()
    if (!frame) frame = requestAnimationFrame(()=>{ frame = 0; g?.on && g.ctl.set(g.p) })
  }
  const end = e => {
    const done = g; stop()
    if (!done?.on) return
    const a = done.trail[0], b = done.trail.at(-1), v = (b.x-a.x)/Math.max(1,b.time-a.time)
    if (e.type !== 'touchcancel' && (done.p > 0.4 || (v > 0.35 && done.p > 0.04))) done.ctl.commit(v); else done.ctl.cancel(v)
  }
  const stop = () => { g = null; cancelAnimationFrame(frame); frame = 0
    document.removeEventListener('touchmove',move); document.removeEventListener('touchend',end); document.removeEventListener('touchcancel',end) }
  document.addEventListener('touchstart',e=>{
    const t = e.touches[0]
    if (e.touches.length !== 1 || t.clientX > 22 || staged || document.querySelector('dialog[open]')) return
    g = {x:t.clientX,y:t.clientY,on:false,p:0,trail:[{x:t.clientX,time:e.timeStamp}]}
    document.addEventListener('touchmove',move,{passive:false}); document.addEventListener('touchend',end); document.addEventListener('touchcancel',end)
  },{passive:true})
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
