import { CloseOutlined, SearchOutlined } from '@ant-design/icons'
import { Button, Input, Tag } from 'antd'
import { useMemo, useState } from 'react'
import { SlidingNumber } from '@/components/animate-ui/primitives/texts/sliding-number'
import { ruleFields, systemColor, systemName, type Group } from './model'

type Props = { groups: Group[]; selected: Group | undefined; onSelect: (g: Group | null) => void }

const meters = new Intl.NumberFormat('en', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

function Details({ group: g, onClose }: { group: Group; onClose: () => void }) {
  const link = g.de.DE_Legal_Link
  const status = g.de.DE_Compliance_Status
  const rows: [string, string][] = [
    [g.kind === 'pipe' ? 'Pipe Type' : 'Family', g.type],
    ...(g.kind === 'item' && g.comment ? [['Description', g.comment] as [string, string]] : []),
    ...ruleFields.filter(([k]) => g.de[k]).map(([k, name]) => [name, g.de[k]] as [string, string]),
    [g.ids.length > 1 ? 'Revit IDs' : 'Revit ID', g.ids.join(', ')],
  ]
  return (
    <section className="v-details" aria-label="Selected Element">
      <div className="v-details-head">
        <h2 lang="de">{g.label}</h2>
        <Button type="text" aria-label="Clear Selection" icon={<CloseOutlined aria-hidden />} onClick={onClose} />
      </div>
      <p className="v-system">
        <span className="v-swatch" style={{ background: g.color }} />
        {g.kind === 'pipe' ? systemName(g.system) : g.system === 'heater' ? 'Water Heater' : 'Valve or Fitting'}
        {status && <Tag color={status === 'open' ? 'orange' : 'green'}>{status === 'open' ? 'Review Open' : status}</Tag>}
      </p>
      {g.kind === 'pipe' && (
        <dl className="v-facts">
          <div>
            <dt>Nominal Width</dt>
            <dd>
              <span className="sr-only">DN {g.dn}</span>
              <span aria-hidden="true" className="detail-number">
                DN <SlidingNumber key={g.key} number={g.dn} initiallyStable />
              </span>
            </dd>
          </div>
          <div>
            <dt>Length</dt>
            <dd>{meters.format(g.length / 1000)}&nbsp;m</dd>
          </div>
          <div>
            <dt>Segments</dt>
            <dd>{g.segs.length}</dd>
          </div>
        </dl>
      )}
      <dl className="v-rows">
        {rows.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd lang="de">{value}</dd>
          </div>
        ))}
      </dl>
      {link && (
        <a href={link} target="_blank" rel="noopener noreferrer">
          Open Legal Source
        </a>
      )}
    </section>
  )
}

export function PipePanel({ groups, selected, onSelect }: Props) {
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()
  const shown = useMemo(
    () => groups.filter((g) => !q || `${g.label} ${g.comment} dn${g.dn} dn ${g.dn} ${systemName(g.system)}`.toLowerCase().includes(q)),
    [groups, q],
  )
  const count = (system: string) => groups.filter((g) => g.system === system).length
  const present = useMemo(() => [...new Set(groups.filter((g) => g.kind === 'pipe').map((g) => g.system))], [groups])

  return (
    <>
      {selected ? (
        <Details group={selected} onClose={() => onSelect(null)} />
      ) : (
        <section className="v-legend" aria-label="Legend">
          <h2>Pipe Systems</h2>
          <ul>
            {present.map((s) => (
              <li key={s}>
                <span className="v-swatch" style={{ background: systemColor(s) }} />
                {systemName(s)}
                <span className="v-count">{count(s)}</span>
              </li>
            ))}
            {count('valve') > 0 && (
              <li>
                <span className="v-swatch is-dot" style={{ background: '#0046b4' }} />
                Valves &amp; Fittings
                <span className="v-count">{count('valve')}</span>
              </li>
            )}
            <li>
              <span className="v-swatch is-dot" style={{ background: '#e06c00' }} />
              Water Heaters
              <span className="v-count">{count('heater')}</span>
            </li>
          </ul>
          <p>Pick a pipe in the image or in the list to see the rules applied to it.</p>
        </section>
      )}
      <section className="v-list" aria-label="Pipes & Devices">
        <Input
          type="search"
          name="pipe-search"
          aria-label="Search Pipes & Devices"
          autoComplete="off"
          spellCheck={false}
          allowClear
          prefix={<SearchOutlined aria-hidden />}
          placeholder="Search, e.g. SW-1, DN100…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <p className="sr-only" aria-live="polite">
          {q ? `${shown.length} found` : ''}
        </p>
        {shown.length === 0 ? (
          <p className="v-empty">Nothing matches “{query.trim()}”. Try a pipe name such as SW-1 or a width such as DN100.</p>
        ) : (
          <ul>
            {shown.map((g) => (
              <li key={g.key}>
                <button type="button" aria-pressed={g.key === selected?.key} onClick={() => onSelect(g)}>
                  <span className={`v-swatch ${g.kind === 'item' ? 'is-dot' : ''}`} style={{ background: g.color }} />
                  <span className="v-name" lang="de">
                    {g.label}
                  </span>
                  <span className="v-count">{g.kind === 'pipe' ? `DN ${g.dn}` : 'Device'}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <p className="v-disclaimer">Preliminary design. Diameters and rules are provisional and need final sizing by a building services engineer.</p>
    </>
  )
}
