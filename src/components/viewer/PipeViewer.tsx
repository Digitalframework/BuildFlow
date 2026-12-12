import { ArrowLeftOutlined } from '@ant-design/icons'
import { Button } from 'antd'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Highlight, HighlightItem } from '@/components/animate-ui/primitives/effects/highlight'
import { site } from '@/config/site'
import { followInPage, useQueryState } from '@/hooks/use-query-state'
// The old static facade view is kept in ExteriorView.tsx but not used. To bring it back, import it here
// and render <ExteriorView hovered={hovered} onHover={setHovered} /> instead of <OrbitView />.
import { FloorView } from './FloorView'
import { OrbitView } from './OrbitView'
import { findFloor, floors, groupFloor, loadPipes, viewHref, wholeBuilding, type Group, type PipeData } from './model'
import { PipePanel } from './PipePanel'
import { StackView } from './StackView'
import './viewer.css'

const tabs = [
  { slug: 'outside', label: 'Outside' },
  { slug: 'floors', label: 'Floors' },
  ...[...floors, wholeBuilding].map((f) => ({ slug: f.slug, label: f.label })),
]

/** The demo: a building you enter from the facade, floor by floor, down to each pipe and its rules. */
export default function PipeViewer({ view }: { view: string }) {
  const [data, setData] = useState<PipeData | null>(null)
  const [failed, setFailed] = useState(false)
  const [hovered, setHovered] = useState<string | null>(null)
  const [pipesParam, setPipes] = useQueryState('pipes')
  const [pipeKey, setPipeKey] = useQueryState('pipe')
  const heading = useRef<HTMLHeadingElement>(null)

  const [seenView, setSeenView] = useState(view)
  if (seenView !== view) {
    setSeenView(view)
    setHovered(null)
  }

  const floor = findFloor(view)
  const slug = floor?.slug ?? (view === 'floors' ? 'floors' : 'outside')
  const title = floor ? floor.label : slug === 'floors' ? 'Choose a Floor' : 'Enter the Building'

  const groups = useMemo(() => {
    const fd = floor && data?.floors.find((f) => f.name === floor.name)
    return fd ? groupFloor(fd) : []
  }, [data, floor])
  const selected = groups.find((g) => g.key === pipeKey)
  const pipesOn = pipesParam ? pipesParam === 'on' : slug === wholeBuilding.slug || Boolean(selected)

  const load = () => {
    setFailed(false)
    loadPipes().then(setData, () => setFailed(true))
  }
  useEffect(() => {
    loadPipes().then(setData, () => setFailed(true))
  }, [])

  useEffect(() => {
    const before = document.title
    document.title = `${title}: ${site.name} Demo Model`
    return () => {
      document.title = before
    }
  }, [title])

  // A new view starts at the top, with the reading position on its heading.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
    heading.current?.focus({ preventScroll: true })
    document.querySelector('.v-nav [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'instant' })
  }, [slug])

  const select = (g: Group | null) => {
    setPipeKey(g?.key ?? null)
    if (g) setPipes('on')
  }

  return (
    <div className="viewer">
      <header className="v-header">
        <a className="v-back" href={window.location.pathname} onClick={followInPage}>
          <ArrowLeftOutlined aria-hidden /> Back to <span translate="no">{site.name}</span>
        </a>
        <nav aria-label="Views" className="v-nav">
          <Highlight mode="children" controlledItems value={slug} hover={false} click={false} className="v-nav-active" transition={{ type: 'spring', stiffness: 350, damping: 35 }}>
            <ul>
              {tabs.map((t) => (
                <HighlightItem key={t.slug} value={t.slug} as="li">
                  <a href={viewHref(t.slug)} aria-current={t.slug === slug ? 'page' : undefined} onClick={followInPage}>
                    {t.label}
                  </a>
                </HighlightItem>
              ))}
            </ul>
          </Highlight>
        </nav>
      </header>

      <main className="v-main" id="main">
        <div className="v-stage">
          <h1 ref={heading} tabIndex={-1}>
            {title}
          </h1>
          {floor ? (
            <FloorView
              key={floor.slug}
              floor={floor}
              groups={groups}
              pipesOn={pipesOn}
              onPipes={(on) => {
                setPipes(on ? 'on' : 'off')
                if (!on) setPipeKey(null)
              }}
              selected={selected}
              onSelect={select}
            />
          ) : slug === 'floors' ? (
            <StackView hovered={hovered} onHover={setHovered} />
          ) : (
            <OrbitView />
          )}
        </div>

        <aside className="v-panel" aria-label={floor ? 'Pipe Data' : 'Floors'}>
          {failed ? (
            <div role="alert" className="v-message">
              <p>The pipe data did not load. Check your connection, then try again.</p>
              <Button onClick={load}>Reload Pipe Data</Button>
            </div>
          ) : !data ? (
            <p className="v-message" role="status">
              Loading pipe data…
            </p>
          ) : floor ? (
            <PipePanel key={floor.slug} groups={groups} selected={selected} onSelect={select} />
          ) : (
            <section className="v-floors">
              <h2>Pick a Floor</h2>
              <p>Office building in Frankfurt with drainage and drinking water from the Revit model.</p>
              <ul>
                {[wholeBuilding, ...[...floors].reverse()].map((f) => {
                  const fd = data.floors.find((x) => x.name === f.name)
                  if (!fd) return null
                  return (
                    <li key={f.slug}>
                      <a
                        href={viewHref(f.slug)}
                        className={hovered === f.slug ? 'is-on' : undefined}
                        onClick={followInPage}
                        onPointerEnter={() => setHovered(f.slug)}
                        onPointerLeave={() => setHovered(null)}
                        onFocus={() => setHovered(f.slug)}
                        onBlur={() => setHovered(null)}
                      >
                        <span>{f.label}</span>
                        <span className="v-count">
                          {new Set(fd.pipes.map((p) => p.label)).size} pipes, {fd.items.length} devices
                        </span>
                      </a>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}
        </aside>
      </main>
    </div>
  )
}
