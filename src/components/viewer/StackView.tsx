import { useRef, type PointerEvent } from 'react'
import { followInPage, go } from '@/hooks/use-query-state'
import { asset, floors, viewHref } from './model'

type Props = { hovered: string | null; onHover: (slug: string | null) => void }

/** Vertical offset per storey, as a share of one floor image's height. */
const OFFSET = 0.26
const RATIO = 1.002
const TOTAL = RATIO * (1 + 4 * OFFSET)

export function StackView({ hovered, onHover }: Props) {
  const alpha = useRef<Record<string, CanvasRenderingContext2D | null>>({})

  /** The topmost storey under the pointer, ignoring transparent pixels. */
  const floorAt = (e: PointerEvent | React.MouseEvent) => {
    const r = e.currentTarget.getBoundingClientRect()
    const h = r.width * RATIO
    for (let i = floors.length - 1; i >= 0; i--) {
      const x = (e.clientX - r.left) / r.width
      const y = (e.clientY - r.top - (4 - i) * OFFSET * h) / h
      if (x < 0 || x >= 1 || y < 0 || y >= 1) continue
      const ctx = alpha.current[floors[i].slug]
      if (ctx && ctx.getImageData(Math.floor(x * ctx.canvas.width), Math.floor(y * ctx.canvas.height), 1, 1).data[3] > 20) return floors[i].slug
    }
    return null
  }

  return (
    <div
      className={`v-stack ${hovered ? 'has-hover' : ''}`}
      style={{ aspectRatio: `1 / ${TOTAL}`, '--total': TOTAL } as React.CSSProperties}
      onPointerMove={(e) => onHover(floorAt(e))}
      onPointerLeave={() => onHover(null)}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest('a')) return
        const slug = floorAt(e)
        if (slug) go(viewHref(slug))
      }}
    >
      {floors.map((f, i) => {
        const top = (((4 - i) * OFFSET * RATIO) / TOTAL) * 100
        return (
          <img
            key={f.slug}
            className={hovered === f.slug ? 'is-on' : undefined}
            src={asset(`stack_${f.file}.webp`)}
            width={900}
            height={902}
            alt=""
            style={{ top: `${top}%`, zIndex: i + 1 }}
            onLoad={(e) => {
              const img = e.currentTarget
              const c = document.createElement('canvas')
              c.width = img.naturalWidth
              c.height = img.naturalHeight
              const ctx = c.getContext('2d', { willReadFrequently: true })
              ctx?.drawImage(img, 0, 0)
              alpha.current[f.slug] = ctx
            }}
          />
        )
      })}
      {floors.map((f, i) => (
        <a
          key={f.slug}
          className="v-stack-label"
          href={viewHref(f.slug)}
          onClick={followInPage}
          onFocus={() => onHover(f.slug)}
          onBlur={() => onHover(null)}
          style={{ top: `${((((4 - i) * OFFSET + 0.5) * RATIO) / TOTAL) * 100}%` }}
        >
          {f.label}
        </a>
      ))}
    </div>
  )
}
