import { CheckOutlined, EditOutlined } from '@ant-design/icons'
import { Button, Segmented } from 'antd'
import { useInView } from 'motion/react'
import { Component, lazy, Suspense, useRef, useState, type ReactNode } from 'react'
import { Highlight, HighlightItem } from '@/components/animate-ui/primitives/effects/highlight'
import { SlidingNumber } from '@/components/animate-ui/primitives/texts/sliding-number'
import { isRuleId, rules, type RuleId } from '@/data/rules'
import { useQueryState } from '@/hooks/use-query-state'
import { PlanSvg } from '../demo/PlanSvg'

const Model3D = lazy(() => import('../demo/Model3D'))

const fallback = (
  <div className="model-fallback">
    <PlanSvg title="Typical floor plan of the demo building" />
  </div>
)

/** Falls back to the drawing when WebGL is not available. */
class ModelBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? fallback : this.props.children
  }
}

const fmt = (v: number, digits: number) =>
  new Intl.NumberFormat('en', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v)

export function Demo() {
  const [ruleParam, setRule] = useQueryState('rule')
  const [viewParam, setView] = useQueryState('view')
  const [accepted, setAccepted] = useState<RuleId[]>([])
  const [doorFixed, setDoorFixed] = useState(false)
  const stage = useRef<HTMLDivElement>(null)
  const near = useInView(stage, { once: true, margin: '0px 0px 100px 0px' })

  const rule: RuleId = isRuleId(ruleParam) ? ruleParam : 'door'
  const view = viewParam === 'plan' ? 'plan' : 'model'
  const valueOf = (id: RuleId, v: number) => (id === 'door' && doorFixed ? 0.9 : v)
  const active = rules.find((r) => r.id === rule)!
  const value = valueOf(active.id, active.value)
  const ok = active.passes(value)
  const done = accepted.includes(rule)
  const next = rules.find((r) => r.id !== rule && !accepted.includes(r.id))

  return (
    <section id="rules" className="demo" aria-labelledby="rules-title">
      <div className="demo-head">
        <h2 id="rules-title">Rule Check</h2>
        <p>
          One floor plan becomes a four-storey office model. Pick a rule to see the elements it governs, then accept or
          correct the result yourself.
        </p>
        <Segmented
          aria-label="Show As"
          value={view}
          onChange={(v) => setView(v)}
          options={[
            { label: 'Drawing Plan', value: 'plan' },
            { label: 'BIM Model', value: 'model' },
          ]}
        />
      </div>

      <div className="demo-body">
        <div
          className="stage"
          ref={stage}
          role="img"
          aria-label="3D model of the demo office building. The rule list carries the same information as text."
        >
          <div className="stage-view">
            <ModelBoundary>
              <Suspense fallback={fallback}>
                {near ? <Model3D rule={rule} fixed={doorFixed} flat={view === 'plan'} /> : fallback}
              </Suspense>
            </ModelBoundary>
          </div>
          <p className="stage-hint">Drag to rotate. Synthetic demo building.</p>
        </div>

        <div className="rules">
          <Highlight
            mode="children"
            controlledItems
            value={rule}
            hover={false}
            click={false}
            className="rule-highlight"
            transition={{ type: 'spring', stiffness: 350, damping: 35 }}
          >
            <ul>
              {rules.map((r) => {
                const good = r.passes(valueOf(r.id, r.value))
                const reviewed = accepted.includes(r.id)
                return (
                  <li key={r.id}>
                    <HighlightItem value={r.id}>
                      <button type="button" className="rule" aria-pressed={r.id === rule} onClick={() => setRule(r.id)}>
                        <span className="rule-title">{r.title}</span>
                        <span className="rule-src" translate="no">
                          {r.source}
                        </span>
                        <span className={`rule-state ${!good ? 'is-warn' : reviewed ? 'is-done' : ''}`}>
                          {!good ? 'Check' : reviewed ? 'Accepted' : 'Met'}
                        </span>
                      </button>
                    </HighlightItem>
                  </li>
                )
              })}
            </ul>
          </Highlight>

          <div className="detail">
            <div aria-live="polite">
              <p className="detail-value">
                <span className="sr-only">
                  {active.title}: {fmt(value, active.digits)} {active.unit}
                </span>
                <span aria-hidden="true" className="detail-number">
                  <SlidingNumber key={active.id} number={value} decimalPlaces={active.digits} initiallyStable />
                  {active.unit}
                </span>
              </p>
              <p>
                Required: {active.requirement} <span translate="no">({active.source})</span>.{' '}
                {active.id === 'door' && doorFixed ? 'Room 4.04 corrected by hand.' : active.note}
              </p>
            </div>
            <div className="detail-action">
              {!ok ? (
                <Button icon={<EditOutlined aria-hidden />} onClick={() => setDoorFixed(true)}>
                  Set Door to 0.90&nbsp;m
                </Button>
              ) : !done ? (
                <Button type="primary" icon={<CheckOutlined aria-hidden />} onClick={() => setAccepted([...accepted, rule])}>
                  Accept Result
                </Button>
              ) : next ? (
                <Button onClick={() => setRule(next.id)}>Review {next.title}</Button>
              ) : (
                <p className="done">
                  <CheckOutlined aria-hidden /> All Rules Reviewed
                </p>
              )}
              <span className="count">
                {accepted.length} of {rules.length} reviewed
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
