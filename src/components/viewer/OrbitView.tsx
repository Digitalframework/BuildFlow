import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { asset } from './model'

/** Turntable render of the building: one full turn in 71 frames, a little over 5° apart. */
const FRAMES = 71
const STEP = 360 / FRAMES
/** Drag distance for one full turn, in widths of the view. */
const TURN_WIDTHS = 1.5
/** Slow spin before the first interaction, in frames per second. */
const IDLE_FPS = 3.5
/** How long a flick keeps gliding. Speed drops to about a third in this time. */
const GLIDE_MS = 320
/** Above this canvas width (in device pixels) the 1600 px frames are loaded. */
const LARGE_FROM = 820

const frameSrc = (size: 800 | 1600, i: number) => asset(`orbit/${size}/${String(i).padStart(2, '0')}.webp`)
const wrap = (f: number) => ((f % FRAMES) + FRAMES) % FRAMES
const degrees = (i: number) => Math.round(i * STEP) % 360

/** Every 8th frame first, then the gaps, so a rough turn works while the rest loads. */
const loadOrder: number[] = []
for (const stride of [8, 4, 2, 1]) for (let i = 0; i < FRAMES; i += stride) if (!loadOrder.includes(i)) loadOrder.push(i)

async function loadFrames(size: 800 | 1600, onFrame: (i: number, img: HTMLImageElement) => void, cancelled: () => boolean) {
  let next = 0
  const worker = async () => {
    while (next < loadOrder.length && !cancelled()) {
      const i = loadOrder[next++]
      const img = new Image()
      img.decoding = 'async'
      img.src = frameSrc(size, i)
      try {
        await img.decode()
        if (!cancelled()) onFrame(i, img)
      } catch {
        // A missing frame is covered by its nearest neighbour.
      }
    }
  }
  await Promise.all(Array.from({ length: 6 }, worker))
}

type Drag = { id: number; x: number; t: number }

/** The building from outside. Drag, flick or use the arrow keys to turn it. */
export function OrbitView() {
  const box = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const hint = useId()
  const [loaded, setLoaded] = useState(0)
  const [dragging, setDragging] = useState(false)

  const st = useRef({
    pos: 0,
    vel: 0,
    spin: false,
    touched: false,
    reduced: false,
    drag: null as Drag | null,
    small: [] as (HTMLImageElement | undefined)[],
    large: [] as (HTMLImageElement | undefined)[],
    drawn: null as HTMLImageElement | null,
    raf: 0,
    last: 0,
    kick: () => {},
    draw: () => {},
  })

  useEffect(() => {
    const s = st.current
    const c = canvas.current!
    const ctx = c.getContext('2d', { alpha: false })!
    let cancelled = false
    let wantLarge = false
    s.small = []
    s.large = []
    s.drawn = null
    s.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const nearest = (i: number) => {
      for (let d = 0; d <= FRAMES / 2; d++) {
        const img = s.small[wrap(i + d)] ?? s.small[wrap(i - d)]
        if (img) return img
      }
      return undefined
    }

    s.draw = () => {
      const i = wrap(Math.round(s.pos))
      const img = s.large[i] ?? s.small[i] ?? nearest(i)
      if (!img || img === s.drawn) return
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(img, 0, 0, c.width, c.height)
      s.drawn = img
      box.current?.setAttribute('aria-valuenow', String(degrees(i)))
      box.current?.setAttribute('aria-valuetext', `Turned ${degrees(i)}°`)
    }

    const tick = (t: number) => {
      const dt = s.last ? Math.min(64, t - s.last) : 16
      s.last = t
      let moving = false
      if (!s.drag) {
        if (Math.abs(s.vel) > 0.0004) {
          s.pos += s.vel * dt
          s.vel *= Math.exp(-dt / GLIDE_MS)
          moving = true
        } else if (s.spin) {
          s.pos += (IDLE_FPS * dt) / 1000
          moving = true
        }
      }
      s.draw()
      if (moving) s.raf = requestAnimationFrame(tick)
      else {
        s.raf = 0
        s.last = 0
      }
    }
    s.kick = () => {
      if (!s.raf) s.raf = requestAnimationFrame(tick)
    }

    const loadLarge = () => {
      if (wantLarge) return
      wantLarge = true
      void loadFrames(1600, (i, img) => {
        s.large[i] = img
        if (wrap(Math.round(s.pos)) === i) s.draw()
      }, () => cancelled)
    }

    const fit = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      c.width = Math.round(c.clientWidth * dpr)
      c.height = Math.round(c.clientHeight * dpr)
      s.drawn = null
      s.draw()
      if (c.width > LARGE_FROM && s.small.filter(Boolean).length === FRAMES) loadLarge()
    }
    const ro = new ResizeObserver(fit)
    ro.observe(c)

    let count = 0
    void loadFrames(800, (i, img) => {
      s.small[i] = img
      setLoaded(++count)
      // Redraw when this frame is closer to the angle than the one on screen.
      s.drawn = null
      s.draw()
    }, () => cancelled).then(() => {
      if (cancelled) return
      if (c.width > LARGE_FROM) loadLarge()
      if (!s.touched && !s.reduced) {
        s.spin = true
        s.kick()
      }
    })

    return () => {
      cancelled = true
      ro.disconnect()
      cancelAnimationFrame(s.raf)
      s.raf = 0
      s.last = 0
      s.spin = false
    }
  }, [])

  const hold = () => {
    const s = st.current
    s.touched = true
    s.spin = false
    s.vel = 0
  }

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    hold()
    e.currentTarget.setPointerCapture(e.pointerId)
    st.current.drag = { id: e.pointerId, x: e.clientX, t: e.timeStamp }
    setDragging(true)
  }

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const s = st.current
    if (!s.drag || s.drag.id !== e.pointerId) return
    const width = e.currentTarget.clientWidth || 1
    // Dragging right turns the near side of the building to the right.
    const frames = ((e.clientX - s.drag.x) / (width * TURN_WIDTHS)) * FRAMES
    const dt = Math.max(1, e.timeStamp - s.drag.t)
    s.pos += frames
    s.vel = 0.7 * (frames / dt) + 0.3 * s.vel
    s.drag = { id: e.pointerId, x: e.clientX, t: e.timeStamp }
    s.kick()
  }

  const onPointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    const s = st.current
    if (!s.drag || s.drag.id !== e.pointerId) return
    // A pause before letting go means no flick.
    if (e.type === 'pointercancel' || e.timeStamp - s.drag.t > 80 || s.reduced) s.vel = 0
    s.vel = Math.max(-0.06, Math.min(0.06, s.vel))
    s.drag = null
    setDragging(false)
    s.kick()
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const s = st.current
    const steps: Record<string, number> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 9, PageDown: -9 }
    if (e.key in steps) s.pos = Math.round(s.pos) + steps[e.key]
    else if (e.key === 'Home') s.pos = 0
    else return
    e.preventDefault()
    hold()
    s.kick()
  }

  const ready = loaded >= 9

  return (
    <>
      <div
        ref={box}
        className={`v-orbit ${dragging ? 'is-dragging' : ''}`}
        role="slider"
        tabIndex={0}
        aria-label="Turn the building"
        aria-describedby={hint}
        aria-valuemin={0}
        aria-valuemax={355}
        aria-valuenow={0}
        aria-valuetext="Turned 0°"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onKeyDown={onKeyDown}
      >
        <canvas ref={canvas} />
        {!ready && (
          <p className="v-orbit-status" role="status">
            Loading the building…
          </p>
        )}
        {loaded < FRAMES && <span className="v-orbit-bar" style={{ width: `${(loaded / FRAMES) * 100}%` }} aria-hidden="true" />}
      </div>
      <p className="v-orbit-hint" id={hint}>
        Drag to turn the building, or use the arrow keys. Pick a floor from the list to go inside.
      </p>
    </>
  )
}
