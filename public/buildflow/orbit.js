/* First screen of the BuildFlow page: the turntable render of the building.
   Same frames as the demo model in the React app (public/viewer/orbit). Drag, flick or use the arrow keys to turn it. */
{
const FRAMES = 71                     // one full turn, a little over 5° apart
const STEP = 360 / FRAMES
const TURN_WIDTHS = 1.4               // drag distance for one full turn, in screen widths
const IDLE_FPS = 3                    // slow spin until the first interaction
const GLIDE_MS = 320                  // how long a flick keeps gliding
// Frames live in public/viewer/orbit, next to this script's folder.
const BASE = new URL('../viewer/orbit/', document.currentScript.src).href
const src = (size, i) => `${BASE}${size}/${String(i).padStart(2, '0')}.webp`
const wrap = f => ((f % FRAMES) + FRAMES) % FRAMES
const deg = i => Math.round(i * STEP) % 360
const $ = id => document.getElementById(id)

const stage = $('stage'), orbit = $('orbit'), cv = $('cv'), ctx = cv.getContext('2d', { alpha: false })
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
const small = [], large = []
const s = { pos: 0, vel: 0, spin: false, touched: false, drag: null, drawn: null, raf: 0, last: 0, visible: true }

/* Every 8th frame first, then the gaps, so a rough turn works while the rest loads. */
const order = []
for (const stride of [8, 4, 2, 1]) for (let i = 0; i < FRAMES; i += stride) if (!order.includes(i)) order.push(i)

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

/* Landscape: the frame covers the screen, with the building a little left of the text on wide screens.
   Portrait (phones): a darkened full-height copy fills the screen and the building is drawn large enough to show whole. */
function draw(force) {
  const i = wrap(Math.round(s.pos))
  const img = large[i] || small[i] || nearest(i)
  if (!img || (!force && img === s.drawn)) return
  const W = cv.width, H = cv.height, iw = img.naturalWidth, ih = img.naturalHeight
  ctx.imageSmoothingQuality = 'high'
  const cover = Math.max(W / iw, H / ih)
  if (W >= H) {
    const wide = innerWidth > 720
    const k = cover * (wide ? 1.08 : 1), w = iw * k, h = ih * k
    const shift = wide ? Math.min((w - W) / 2, W * 0.06) : 0
    ctx.drawImage(img, (W - w) / 2 - shift, (H - h) / 2, w, h)
  } else {
    const w0 = iw * cover, h0 = ih * cover
    ctx.drawImage(img, (W - w0) / 2, (H - h0) / 2, w0, h0)
    ctx.fillStyle = 'rgba(20,19,17,.62)'
    ctx.fillRect(0, 0, W, H)
    const k = W / (iw * 0.62), w = iw * k, h = ih * k, y = H * 0.4 - h / 2
    ctx.drawImage(img, (W - w) / 2, y, w, h)
    const fade = h * 0.18
    for (const [y0, y1] of [[y, y + fade], [y + h, y + h - fade]]) {
      const g = ctx.createLinearGradient(0, y0, 0, y1)
      g.addColorStop(0, 'rgba(20,19,17,.62)')
      g.addColorStop(1, 'rgba(20,19,17,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, Math.min(y0, y1), W, fade)
    }
  }
  s.drawn = img
  const d = deg(i)
  orbit.setAttribute('aria-valuenow', d)
  orbit.setAttribute('aria-valuetext', `${d}°`)
  $('deg').textContent = `${String(d).padStart(3, '0')}°`
  $('needle').style.transform = `rotate(${d}deg)`
}

function tick(t) {
  const dt = s.last ? Math.min(64, t - s.last) : 16
  s.last = t
  let moving = false
  if (!s.drag && s.visible) {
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
const hold = () => { s.touched = true; s.spin = false; s.vel = 0 }

let wantLarge = false
function loadLarge() {
  if (wantLarge) return
  wantLarge = true
  load(1600, (i, img) => { large[i] = img; if (wrap(Math.round(s.pos)) === i) draw() })
}

function fit() {
  const dpr = Math.min(devicePixelRatio || 1, 2)
  cv.width = Math.round(cv.clientWidth * dpr)
  cv.height = Math.round(cv.clientHeight * dpr)
  draw(true)
  if (cv.width > 820 && small.filter(Boolean).length === FRAMES) loadLarge()
}
new ResizeObserver(fit).observe(cv)

/* Pause the spin while the first screen is out of view. */
new IntersectionObserver(([e]) => { s.visible = e.isIntersecting; if (s.visible) kick() }).observe(stage)

let count = 0
load(800, (i, img) => {
  small[i] = img
  count++
  $('bar').style.width = `${(count / FRAMES) * 100}%`
  if (count >= 9) $('loading').hidden = true
  draw(true)
}).then(() => {
  $('bar').style.opacity = 0
  if (cv.width > 820) loadLarge()
  if (!s.touched && !reduce) { s.spin = true; kick() }
})

/* Drag anywhere on the first screen except on links and buttons. */
stage.addEventListener('pointerdown', e => {
  if (e.target.closest('a,button') || (e.pointerType === 'mouse' && e.button !== 0)) return
  hold()
  stage.setPointerCapture(e.pointerId)
  s.drag = { id: e.pointerId, x: e.clientX, t: e.timeStamp }
  stage.classList.add('dr')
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
  stage.classList.remove('dr')
  kick()
}
stage.addEventListener('pointerup', end)
stage.addEventListener('pointercancel', end)

/* Arrow keys work on the focused view, and anywhere on the page while the first screen is in view. */
addEventListener('keydown', e => {
  if (e.target !== orbit && e.target !== document.body) return
  if (e.target === document.body && stage.getBoundingClientRect().bottom < 200) return
  const steps = e.target === orbit
    ? { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 9, PageDown: -9 }
    : { ArrowRight: 1, ArrowLeft: -1 }
  if (e.key in steps) s.pos = Math.round(s.pos) + steps[e.key]
  else if (e.key === 'Home' && e.target === orbit) s.pos = 0
  else return
  e.preventDefault()
  hold()
  kick()
})
}
