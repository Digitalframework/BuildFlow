import { building as b, coreDoorsX, cores, corridor, FLAGGED_ROOM, rooms, windowsOf, windowSize } from '@/data/plan'

const Y = (y: number) => b.depth - y

/** Typical floor plan. `stage` adds the checker's green ink, step by step (0 to 3). */
export function PlanSvg({ stage = 0, title }: { stage?: number; title: string }) {
  const flagged = rooms.find((r) => r.id === FLAGGED_ROOM)!
  return (
    <svg className="plan" viewBox="-0.6 -0.8 37.2 17.6" role="img" aria-label={title}>
      <g className="plan-lines">
        <rect x="0" y="0" width={b.width} height={b.depth} />
        {rooms.map((r) => {
          const s = r.side === 'south'
          const y = s ? corridor.y1 : corridor.y2
          return (
            <g key={r.id}>
              <path d={`M${r.x1} ${Y(y)}H${r.doorX - 0.5}M${r.doorX + 0.5} ${Y(y)}H${r.x2}`} />
              <path d={s ? `M${r.x1} ${Y(0)}V${Y(y)}` : `M${r.x1} ${Y(b.depth)}V${Y(y)}M${r.x2} ${Y(b.depth)}V${Y(y)}`} />
              <path className="thin" d={`M${r.doorX - 0.5} ${Y(y)}v${s ? 1 : -1}a1 1 0 0 ${s ? 0 : 1} 1 ${s ? -1 : 1}`} />
            </g>
          )
        })}
        {cores.map((c, i) => (
          <g key={c.x1}>
            <path d={`M${c.x1} ${Y(corridor.y2)}H${coreDoorsX[i] - 0.6}M${coreDoorsX[i] + 0.6} ${Y(corridor.y2)}H${c.x2}`} />
            {Array.from({ length: 9 }, (_, k) => (
              <path key={k} className="thin" d={`M${c.x1 + 0.3} ${Y(15.2 - k * 0.45)}H${c.x2 - 0.3}`} />
            ))}
          </g>
        ))}
      </g>
      <g className="plan-windows">
        {rooms.flatMap((r) =>
          windowsOf(r).map((x) => <path key={`${r.id}-${x}`} d={`M${x - windowSize.width / 2} ${Y(r.side === 'south' ? 0 : b.depth)}h${windowSize.width}`} />),
        )}
      </g>
      <g className="plan-text">
        {rooms.map((r) => (
          <text key={r.id} x={(r.x1 + r.x2) / 2} y={Y(r.side === 'south' ? 3 : 12.5)}>
            {r.id}
          </text>
        ))}
      </g>
      <g className="ink">
        {stage >= 1 && (
          <>
            <path d={`M${flagged.x2 - 0.3} ${Y(0.4)}H${flagged.doorX}V${Y(8.6)}H${coreDoorsX[1]}V${Y(10)}`} strokeDasharray="0.7 0.4" />
            <text x="23.6" y={Y(7.35)} textAnchor="start" className="ink-text">
              ≤ 35 m
            </text>
          </>
        )}
        {stage >= 2 && (
          <>
            <ellipse cx={flagged.doorX} cy={Y(corridor.y1) + 0.2} rx="1.7" ry="1.35" transform={`rotate(-8 ${flagged.doorX} ${Y(corridor.y1)})`} />
            <text x={flagged.doorX + 0.5} y={Y(4.4)} textAnchor="start" className="ink-text">
              {stage === 2 ? '0.86 m' : '0.90 m'}
            </text>
          </>
        )}
        {stage >= 3 && <path className="tick" d={`M${flagged.doorX + 3.2} ${Y(3.3)}l0.4 0.5 0.8-1.2`} />}
      </g>
    </svg>
  )
}
