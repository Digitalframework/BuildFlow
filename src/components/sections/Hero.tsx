import render1254 from '@/assets/building-render-1254.webp'
import render800 from '@/assets/building-render-800.webp'
import { useQueryState } from '@/hooks/use-query-state'
import { Cta } from '../Cta'

/** Points on the render, in percent of the image, with the label at the end of the leader. */
const notes = [
  { rule: 'escape', label: 'Stair Reach', limit: '≤ 35 m', at: [38.5, 29.5], to: [64, 13] },
  { rule: 'guard', label: 'Guard Height', limit: '≥ 1.10 m', at: [78, 57.5], to: [88, 35] },
  { rule: 'door', label: 'Entrance Width', limit: '≥ 0.90 m', at: [82, 78.5], to: [88, 89] },
] as const

export function Hero() {
  const [, setRule] = useQueryState('rule')
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero-figure">
        <img
          src={render1254}
          srcSet={`${render800} 800w, ${render1254} 1254w`}
          sizes="(max-width: 1080px) 100vw, 62vw"
          width={1254}
          height={1254}
          fetchPriority="high"
          alt="Axonometric render of an office building with a limestone facade, two stair cores, a timber pergola terrace and a canopied entrance"
        />
        <svg className="leaders" viewBox="0 0 100 100" aria-hidden="true">
          {notes.map((n) => (
            <g key={n.rule}>
              <path d={`M${n.at[0]} ${n.at[1]}L${n.to[0]} ${n.to[1]}`} pathLength={1} />
              <circle cx={n.at[0]} cy={n.at[1]} r="0.7" />
            </g>
          ))}
        </svg>
        {notes.map((n) => (
          <a key={n.rule} className={`note note-${n.rule}`} href={`?rule=${n.rule}#rules`} onClick={(e) => {
              // Plain clicks stay on the page. Ctrl, Cmd and middle clicks open the deep link.
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
              e.preventDefault()
              setRule(n.rule)
              window.history.pushState(null, '', '#rules')
              document.getElementById('rules')?.scrollIntoView()
            }} style={{ top: `${n.to[1]}%` }}>
            {n.label} <b>{n.limit}</b>
          </a>
        ))}
      </div>
      <div className="hero-copy">
        <h1 id="hero-title">From Drawing Plan to Rule-Based Revit Model</h1>
        <p>You do the engineering. Our AI reads your drawing plans, prebuilds the BIM model in Revit, and applies local building rules to every element.</p>
        <div className="actions">
          <Cta href="?demo=outside">Demo Model</Cta>
          <Cta href="#review" kind="line">
            Watch the Review
          </Cta>
        </div>
      </div>
    </section>
  )
}
