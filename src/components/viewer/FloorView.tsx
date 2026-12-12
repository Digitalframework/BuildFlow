import { MinusOutlined, PlusOutlined } from '@ant-design/icons'
import { Button, Switch } from 'antd'
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { asset, wholeBuilding, type Floor, type Group } from './model'

type Props = {
  floor: Floor
  groups: Group[]
  pipesOn: boolean
  onPipes: (on: boolean) => void
  selected: Group | undefined
  onSelect: (g: Group) => void
}

/** Zoom factor and offset. The offset is a share of the viewport, so resizing needs no maths. */
type Zoom = { s: number; x: number; y: number }
const START: Zoom = { s: 1, x: 0, y: 0 }
const MAX = 6

const limit = (v: number, s: number) => Math.min(0, Math.max(1 - s, v))
const clamp = (z: Zoom): Zoom => ({ s: z.s, x: limit(z.x, z.s), y: limit(z.y, z.s) })

/** Scales around a point given as a share of the viewport. */
function zoomAt(z: Zoom, factor: number, px: number, py: number): Zoom {
  const s = Math.min(MAX, Math.max(1, z.s * factor))
  return clamp({ s, x: px - ((px - z.x) / z.s) * s, y: py - ((py - z.y) / z.s) * s })
}

function zoomToGroup(g: Group): Zoom {
  const [x0, y0, x1, y1] = g.box
  const s = Math.min(5, Math.max(1, 0.7 / Math.max(x1 - x0 + 0.06, y1 - y0 + 0.06)))
  return clamp({ s, x: 0.5 - ((x0 + x1) / 2) * s, y: 0.5 - ((y0 + y1) / 2) * s })
}

export function FloorView({ floor, groups, pipesOn, onPipes, selected, onSelect }: Props) {
  const [zoom, setZoom] = useState<Zoom>(() => (selected ? zoomToGroup(selected) : START))
  const [dragging, setDragging] = useState(false)
  const [hover, setHover] = useState<{ g: Group; x: number; y: number } | null>(null)
  const viewport = useRef<HTMLDivElement>(null)
  const pointers = useRef(new Map<number, { x: number; y: number }>())

  // Bring a newly selected pipe into view. Adjusting during render avoids an extra paint.
  const [seen, setSeen] = useState(selected?.key)
  if (selected?.key !== seen) {
    setSeen(selected?.key)
    if (selected) setZoom(zoomToGroup(selected))
  }

  // React attaches wheel listeners as passive, so this one is added by hand.
  useEffect(() => {
    const el = viewport.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const r = el.getBoundingClientRect()
      const at = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]
      setZoom((z) => zoomAt(z, Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) / 300), at[0], at[1]))
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  const move = (e: PointerEvent<HTMLDivElement>) => {
    const last = pointers.current.get(e.pointerId)
    if (!last) return
    const r = e.currentTarget.getBoundingClientRect()
    const now = { x: e.clientX, y: e.clientY }
    const other = [...pointers.current].find(([id]) => id !== e.pointerId)?.[1]
    pointers.current.set(e.pointerId, now)
    if (other) {
      const before = Math.hypot(last.x - other.x, last.y - other.y)
      const after = Math.hypot(now.x - other.x, now.y - other.y)
      const px = ((now.x + other.x) / 2 - r.left) / r.width
      const py = ((now.y + other.y) / 2 - r.top) / r.height
      if (before > 0) setZoom((z) => zoomAt(z, after / before, px, py))
    } else {
      setZoom((z) => clamp({ s: z.s, x: z.x + (now.x - last.x) / r.width, y: z.y + (now.y - last.y) / r.height }))
    }
  }

  const release = (e: PointerEvent) => {
    pointers.current.delete(e.pointerId)
    if (pointers.current.size === 0) setDragging(false)
  }

  const H = floor.height / 2
  const k = 1 / Math.sqrt(zoom.s)
  const whole = floor.slug === wholeBuilding.slug

  return (
    <div className="v-floor">
      <div className="v-tools">
        <label className="v-switch">
          <Switch checked={pipesOn} onChange={onPipes} aria-label="Show Pipes" />
          <span aria-hidden="true">Show Pipes</span>
        </label>
        <div className="v-zoom">
          <Button aria-label="Zoom Out" icon={<MinusOutlined aria-hidden />} disabled={zoom.s <= 1} onClick={() => setZoom((z) => zoomAt(z, 1 / 1.4, 0.5, 0.5))} />
          <Button aria-label="Zoom In" icon={<PlusOutlined aria-hidden />} disabled={zoom.s >= MAX} onClick={() => setZoom((z) => zoomAt(z, 1.4, 0.5, 0.5))} />
          <Button disabled={zoom.s === 1} onClick={() => setZoom(START)}>
            Reset View
          </Button>
        </div>
      </div>

      <div
        ref={viewport}
        className={`v-viewport ${pipesOn ? 'is-pipes' : ''} ${dragging ? 'is-dragging' : ''} ${zoom.s > 1 ? 'is-zoomed' : ''} ${whole ? 'is-whole' : ''}`}
        style={{ aspectRatio: `2000 / ${floor.height}`, '--ar': 2000 / floor.height } as React.CSSProperties}
        onPointerDown={(e) => {
          if (e.button !== 0) return
          pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
          if ((e.target as Element).closest('.v-hit')) return
          e.currentTarget.setPointerCapture(e.pointerId)
          setDragging(true)
        }}
        onPointerMove={move}
        onPointerUp={release}
        onPointerCancel={release}
        onPointerLeave={(e) => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) release(e)
        }}
      >
        <div className="v-inner" style={{ transform: `translate(${zoom.x * 100}%, ${zoom.y * 100}%) scale(${zoom.s})` }}>
          <img
            className="v-base"
            src={asset(`floor_${floor.file}.webp`)}
            width={2000}
            height={floor.height}
            draggable={false}
            fetchPriority="high"
            alt={whole ? 'Wireframe of the whole building' : `Cutaway render of ${floor.label}`}
          />
          <img className="v-pipes" src={asset(`pipes_${floor.file}.webp`)} width={2000} height={floor.height} draggable={false} alt="" />
          {/* The pipe list beside the image offers the same selection to keyboard users. */}
          <svg viewBox={`0 0 1000 ${H}`} preserveAspectRatio="none" aria-hidden="true">
            {groups.map((g) => {
              const on = g.key === selected?.key
              const near = g.key === hover?.g.key
              const width = (on ? 5 : 3.2) * k
              return (
                <g
                  key={g.key}
                  className={`v-hit ${on ? 'is-selected' : ''} ${near ? 'is-hover' : ''}`}
                  onClick={() => onSelect(g)}
                  onPointerMove={(e) => {
                    const r = viewport.current?.getBoundingClientRect()
                    if (r) setHover({ g, x: e.clientX - r.left, y: e.clientY - r.top })
                  }}
                  onPointerLeave={() => setHover(null)}
                >
                  {g.segs.map((s, i) => {
                    const p = { x1: s.a[0] * 1000, y1: s.a[1] * H, x2: s.b[0] * 1000, y2: s.b[1] * H }
                    return (
                      <g key={i}>
                        <line {...p} className="v-line" stroke={g.color} strokeWidth={width} />
                        <line {...p} className="v-target" strokeWidth={14 * k} />
                      </g>
                    )
                  })}
                  {g.at && <circle cx={g.at[0] * 1000} cy={g.at[1] * H} r={(on ? 8 : 5) * k} fill={g.color} stroke="#fff" strokeWidth={1.6 * k} />}
                </g>
              )
            })}
          </svg>
        </div>
        {hover && (
          <span className="v-tip" aria-hidden="true" style={{ left: hover.x, top: hover.y }}>
            <span lang="de">{hover.g.label}</span>
            {hover.g.kind === 'pipe' && <b> DN&nbsp;{hover.g.dn}</b>}
          </span>
        )}
      </div>
    </div>
  )
}
