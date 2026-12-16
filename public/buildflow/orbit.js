/* The hero stage of the BuildFlow page: the turntable render of the building.
   Same frames as the demo model in the React app (public/viewer/orbit). Drag, flick or use the arrow keys to turn it.
   The turn starts at file 05 (0°) and goes round through 06 … 71, 00 … 04 back to 05 (360°).
   The stage holds a still of file 05 first; the canvas covers it once frames are decoded.
   With a mouse, hovering the stage plays the zoom film (viewer/zoom); leaving plays it back. */
(() => {
//
const FRAMES = 72                     // one full turn, 5° apart
const STEP = 360 / FRAMES
const TURN_WIDTHS = 1.4               // drag distance for one full turn, in stage widths
const IDLE_FPS = 3                    // slow spin until the first interaction
const GLIDE_MS = 320                  // how long a flick keeps gliding
// const START = 5                    // was: the file shown at 0°, file 05
const START = 1                       // the rest frame: file 01 (340° when 05 was 0°), the zoom film's first frame
const ZOOM_FILE = 1                   // the turntable file the zoom film starts from (its first frame)
const ALIGN_FPS = 60                  // how fast the building turns to that view before zooming
const BASE = new URL('../viewer/orbit/', document.currentScript.src).href
const ZOOM_BASE = new URL('../viewer/zoom/', document.currentScript.src).href
const src = (size, i) => `${BASE}${size}/${String(i).padStart(2, '0')}.webp`
const wrap = f => ((f % FRAMES) + FRAMES) % FRAMES
const deg = i => Math.round(i * STEP) % 360
const file = i => wrap(i + START)     // a position on the turn (0 = 0°) to its frame file
const $ = id => document.getElementById(id)

const stage = $('stage'), orbit = $('orbit'), cv = $('cv'), degEl = $('deg')
if (!stage || !cv) return
const ctx = cv.getContext('2d', { alpha: false })
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
const small = [], large = []
const s = { pos: 0, vel: 0, spin: false, touched: false, drag: null, drawn: null, raf: 0, last: 0, visible: true }

/* Every 8th frame first, then the gaps, so a rough turn works while the rest loads. */
const order = []
for (const stride of [8, 4, 2, 1]) for (let i = 0; i < FRAMES; i += stride) if (!order.includes(file(i))) order.push(file(i))

async function load(size, onFrame) {
  let next = 0
  const worker = async () => {
    while (next < order.length) {
      const i = order[next++], img = new Image()
      img.decoding = 'async'
      img.src = src(size, i)
      try { await img.decode(); onFrame(i, img) } catch { /* a missing frame is covered by its neighbour */ }
    }
  }
  await Promise.all(Array.from({ length: 6 }, worker))
}

function nearest(i) {
  for (let d = 0; d <= FRAMES / 2; d++) {
    const img = small[wrap(i + d)] || small[wrap(i - d)]
    if (img) return img
  }
}

/* The frame covers the stage, centred, like the still under it. */
function paint(src, iw, ih) {
  const W = cv.width, H = cv.height
  ctx.imageSmoothingQuality = 'high'
  const k = Math.max(W / iw, H / ih), w = iw * k, h = ih * k
  ctx.drawImage(src, (W - w) / 2, (H - h) / 2, w, h)
}
function draw(force) {
  const i = wrap(Math.round(s.pos)), f = file(i)
  ahead(f)
  // while the zoom film runs, its current frame is the picture
  if (z.on && z.cur && z.cur.readyState >= 2) { paint(z.cur, z.cur.videoWidth, z.cur.videoHeight); s.drawn = z.cur; return }
  const img = large[f] || small[f] || nearest(f)
  if (!img || (!force && img === s.drawn)) return
  paint(img, img.naturalWidth, img.naturalHeight)
  if (!s.drawn) stage.classList.add('is-live')
  s.drawn = img
  const d = deg(i)
  if (orbit) {
    orbit.setAttribute('aria-valuenow', d)
    orbit.setAttribute('aria-valuetext', `${d}°`)
  }
  if (degEl) degEl.textContent = `${String(d).padStart(3, '0')}°`
}

function tick(t) {
  const dt = s.last ? Math.min(64, t - s.last) : 16
  s.last = t
  let moving = false
  if (z.align !== null) {
    // turning to the zoom's view, the short way round, then the film starts
    const step = (ALIGN_FPS * dt) / 1000, d = z.align - s.pos
    if (Math.abs(d) <= step) { s.pos = z.align; z.align = null; if (z.want > 0) zoomRun(1) }
    else s.pos += Math.sign(d) * step
    moving = true
  } else if (z.on) {
    moving = !!z.cur && !z.cur.paused
  } else if (!s.drag && s.visible) {
    if (Math.abs(s.vel) > 0.0004) {
      s.pos += s.vel * dt
      s.vel *= Math.exp(-dt / GLIDE_MS)
      moving = true
    } else if (s.spin) {
      s.pos += (IDLE_FPS * dt) / 1000
      moving = true
    }
  }
  draw()
  if (moving) s.raf = requestAnimationFrame(tick)
  else { s.raf = 0; s.last = 0 }
}
const kick = () => { if (!s.raf) s.raf = requestAnimationFrame(tick) }
const hold = () => { s.touched = true; s.spin = false; s.vel = 0; loadAllLarge() }

/* Sharp frames (1600px) only on a stage wider than 820 device px. While the building spins on its
   own, only the frame on screen and the next two are fetched, so the full set never loads unasked;
   the first drag or arrow key loads the rest, six at a time. */
let bigOK = false, wantAll = false
const pending = new Set()
function fetchLarge(i) {
  if (large[i] || pending.has(i)) return Promise.resolve()
  pending.add(i)
  const img = new Image()
  img.decoding = 'async'
  img.src = src(1600, i)
  return img.decode().then(() => { large[i] = img; if (file(wrap(Math.round(s.pos))) === i) draw(true) }, () => {})
}
function ahead(i) {
  if (!bigOK) return
  const dir = s.vel < 0 ? -1 : 1
  for (let d = 0; d < 3; d++) fetchLarge(wrap(i + d * dir))
}
function loadAllLarge() {
  if (!bigOK || wantAll) return
  wantAll = true
  let next = 0
  const worker = async () => { while (next < order.length) await fetchLarge(order[next++]) }
  for (let k = 0; k < 6; k++) worker()
}

function fit() {
  const dpr = Math.min(devicePixelRatio || 1, 2)
  cv.width = Math.max(1, Math.round(cv.clientWidth * dpr))
  cv.height = Math.max(1, Math.round(cv.clientHeight * dpr))
  bigOK = cv.width > 820
  draw(true)
  if (s.touched) loadAllLarge()
}
new ResizeObserver(fit).observe(cv)

/* Pause the spin while the stage is out of view. */
new IntersectionObserver(([e]) => { s.visible = e.isIntersecting; if (s.visible) kick() }).observe(stage)

/* Turning is off for now (only the hover zoom runs): the building rests on file 01.
   To turn it on again, undo the lines marked TURNING OFF here and below. */
const home = () => Math.round(s.pos / FRAMES) * FRAMES   // the nearest rest position, file 01

load(800, (i, img) => { small[i] = img; draw(true) }).then(() => {
  // TURNING OFF: if (!s.touched && !reduce) { s.spin = true; kick() }
})

/* Hover zoom, with a mouse only: the camera flies in and the building turns see-through. The zoom
   film's first frame is turntable file 01, so entering the stage first turns the building to that
   view, then plays zoom-in.mp4. Leaving plays zoom-out.mp4 (the same frames reversed) from the
   matching point, so it always ends on the starting frame, and the turntable takes over again.
   A press on the stage cancels the zoom, so a drag still turns the building. It runs under reduced
   motion too, since only a deliberate hover starts it; the building then never spins on its own. */
const canHover = matchMedia('(hover: hover) and (pointer: fine)').matches
const z = { fwd: null, rev: null, cur: null, on: false, want: 0, align: null, token: 0 }
const hero = stage.closest('.hero')
// while the zoom runs, the hero's texts and their shade fade out, so the pipes are clear (CSS: .is-zoom)
const zoomLook = on => hero?.classList.toggle('is-zoom', on)

function zoomVideos() {
  if (z.fwd || !canHover) return
  const make = name => {
    const v = document.createElement('video')
    v.muted = true; v.playsInline = true; v.preload = 'auto'
    v.setAttribute('aria-hidden', 'true')
    v.style.cssText = 'position:absolute;width:1px;height:1px;opacity:0;pointer-events:none'
    v.src = ZOOM_BASE + name
    v.addEventListener('ended', zoomEnded)
    stage.appendChild(v)
    return v
  }
  z.fwd = make('zoom-in.mp4')
  z.rev = make('zoom-out.mp4')
}

/* Play one way (1: in, -1: out) from the point the other film had reached. */
async function zoomRun(dir) {
  const a = dir > 0 ? z.fwd : z.rev, b = dir > 0 ? z.rev : z.fwd
  if (!a) return
  const t = z.cur === b && b.duration ? Math.max(0, b.duration - b.currentTime) : 0
  const token = ++z.token
  await new Promise(done => {
    const ok = () => { clearTimeout(timer); a.removeEventListener('seeked', ok); a.removeEventListener('loadeddata', ok); done() }
    const timer = setTimeout(ok, 1500)
    a.addEventListener('seeked', ok)
    a.addEventListener('loadeddata', ok)
    try { a.currentTime = t } catch { ok() }
    if (a.readyState >= 2 && !a.seeking) ok()
  })
  if (token !== z.token) return
  if (z.cur && z.cur !== a) z.cur.pause()
  z.cur = a
  z.on = true
  a.playbackRate = dir > 0 ? 1 : 1.5            // back out a little faster than in
  a.play().catch(() => {})
  kick()
}

function zoomEnded(e) {
  // zoom-out reached the starting frame: hand back to the turntable (zoom-in just rests on its last frame)
  if (e.target !== z.rev || z.cur !== z.rev) return
  z.on = false; z.cur = null; z.want = 0
  draw(true)
  // TURNING OFF: if (!s.touched && !reduce) s.spin = true
  z.align = home()                                // back to the rest frame (already there now that it is file 01)
  kick()
}

function zoomCancel() {
  if (!z.on && z.align === null) return
  z.token++
  z.align = null; z.want = 0
  zoomLook(false)
  z.cur?.pause()
  z.on = false; z.cur = null
  draw(true)
}

stage.closest('.hero')?.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') zoomVideos() })
stage.addEventListener('pointerenter', e => {
  if (e.pointerType !== 'mouse' || !canHover || s.drag) return
  zoomVideos()
  z.want = 1
  zoomLook(true)
  s.spin = false; s.vel = 0
  if (z.on) { zoomRun(1); return }                // was backing out: zoom in again from here
  const cur = Math.round(s.pos), goal = wrap(ZOOM_FILE - START)
  let d = wrap(goal - wrap(cur)); if (d > FRAMES / 2) d -= FRAMES
  z.align = cur + d
  kick()
})
stage.addEventListener('pointerleave', e => {
  if (e.pointerType !== 'mouse' || z.want <= 0) return
  z.want = -1
  zoomLook(false)
  if (z.on) { zoomRun(-1); return }
  // still turning to the zoom's view or waiting for the film: just stop and spin on
  z.token++
  z.want = 0
  // TURNING OFF: z.align = null
  // TURNING OFF: if (!s.touched && !reduce) s.spin = true
  z.align = home()                                // back to the rest frame
  kick()
})

/* Drag anywhere on the stage. */
/* TURNING OFF (drag) start
stage.addEventListener('pointerdown', e => {
  if (e.target.closest('a,button') || (e.pointerType === 'mouse' && e.button !== 0)) return
  zoomCancel()
  hold()
  stage.setPointerCapture(e.pointerId)
  s.drag = { id: e.pointerId, x: e.clientX, t: e.timeStamp }
  stage.classList.add('is-drag')
})
stage.addEventListener('pointermove', e => {
  if (!s.drag || s.drag.id !== e.pointerId) return
  // Dragging right turns the near side of the building to the right.
  const frames = ((e.clientX - s.drag.x) / (stage.clientWidth * TURN_WIDTHS)) * FRAMES
  const dt = Math.max(1, e.timeStamp - s.drag.t)
  s.pos += frames
  s.vel = 0.7 * (frames / dt) + 0.3 * s.vel
  s.drag = { id: e.pointerId, x: e.clientX, t: e.timeStamp }
  kick()
})
const end = e => {
  if (!s.drag || s.drag.id !== e.pointerId) return
  if (e.type === 'pointercancel' || e.timeStamp - s.drag.t > 80 || reduce) s.vel = 0
  s.vel = Math.max(-0.06, Math.min(0.06, s.vel))
  s.drag = null
  stage.classList.remove('is-drag')
  kick()
}
stage.addEventListener('pointerup', end)
stage.addEventListener('pointercancel', end)
TURNING OFF (drag) end */

/* Arrow keys turn the building while the stage has the focus. */
/* TURNING OFF (arrow keys) start
orbit?.addEventListener('keydown', e => {
  const steps = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 9, PageDown: -9 }
  if (e.key in steps) s.pos = Math.round(s.pos) + steps[e.key]
  else if (e.key === 'Home') s.pos = 0
  else return
  e.preventDefault()
  hold()
  kick()
})
TURNING OFF (arrow keys) end */
})()
