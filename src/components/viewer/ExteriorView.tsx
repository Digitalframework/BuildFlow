import { useState } from 'react'
import { go } from '@/hooks/use-query-state'
import { asset, floors, viewHref } from './model'

type Props = { hovered: string | null; onHover: (slug: string | null) => void }

/** Facade bands of each storey, in shares of the image. From exterior_bands.json,
 * with the right end shortened to the corner of the rendered building. */
const bands: Record<string, [number, number][]> = {
  eg: [[0.04994, 0.41475], [0.47179, 0.91106], [0.875, 0.67861], [0.875, 0.72299], [0.47179, 0.95544], [0.04994, 0.45912]],
  'og-1': [[0.04994, 0.37777], [0.47179, 0.87408], [0.875, 0.64163], [0.875, 0.67861], [0.47179, 0.91106], [0.04994, 0.41475]],
  'og-2': [[0.04994, 0.34079], [0.47179, 0.8371], [0.875, 0.60465], [0.875, 0.64163], [0.47179, 0.87408], [0.04994, 0.37777]],
  'og-3': [[0.04994, 0.30381], [0.47179, 0.80012], [0.875, 0.56767], [0.875, 0.60465], [0.47179, 0.8371], [0.04994, 0.34079]],
  'og-4': [[0.13267, 0.32584], [0.52516, 0.09957], [0.80014, 0.42307], [0.80014, 0.46005], [0.40764, 0.68632], [0.13267, 0.36282]],
}

/** Old outside view: one still render with clickable storeys.
 * Not in use. PipeViewer shows OrbitView instead; see the note at the top of PipeViewer.tsx. */
export function ExteriorView({ hovered, onHover }: Props) {
  const [tip, setTip] = useState({ x: 0, y: 0 })
  const active = floors.find((f) => f.slug === hovered)
  return (
    <div
      className="v-exterior"
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect()
        setTip({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 })
      }}
      onPointerLeave={() => onHover(null)}
    >
      <img src={asset('exterior.webp')} width={1600} height={1658} alt="Render of the office building from outside" fetchPriority="high" />
      {/* The floor list beside the image offers the same links to keyboard and screen reader users. */}
      <svg viewBox="0 0 1000 1036" aria-hidden="true">
        {floors.map((f) => (
          <a key={f.slug} href={viewHref(f.slug)} tabIndex={-1} onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
            e.preventDefault()
            go(viewHref(f.slug))
          }}>
            <polygon
              className={hovered === f.slug ? 'is-on' : undefined}
              points={bands[f.slug].map(([x, y]) => `${x * 1000},${y * 1036}`).join(' ')}
              onPointerEnter={() => onHover(f.slug)}
              onPointerLeave={() => onHover(null)}
            />
          </a>
        ))}
      </svg>
      {active && tip.x > 0 && (
        <span className="v-tip" aria-hidden="true" style={{ left: `${tip.x}%`, top: `${tip.y}%` }}>
          Open {active.label}
        </span>
      )}
    </div>
  )
}
