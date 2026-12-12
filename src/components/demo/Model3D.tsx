import { Edges, OrbitControls } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Group } from 'three'
import { MathUtils } from 'three'
import { building as b, coreDoorsX, cores, corridor, FLAGGED_ROOM, rooms, windowsOf, windowSize } from '@/data/plan'
import type { RuleId } from '@/data/rules'

type Kind = 'slab' | 'facade' | 'wall' | 'core' | 'glass' | 'door' | 'flagged' | 'corridor' | 'guard'
type Box = { k: Kind; x: number; y: number; z: number; w: number; d: number; h: number }

const H = b.storeyHeight
const T = 0.3

/** Which elements each rule governs. */
const litBy: Partial<Record<Kind, RuleId[]>> = {
  door: ['door'],
  flagged: ['door'],
  core: ['escape', 'routes'],
  corridor: ['escape', 'deadend'],
  guard: ['guard'],
  wall: ['height'],
  glass: ['daylight'],
}

const color: Record<Kind, string> = {
  slab: '#cfcbc8',
  facade: '#e6ddd2',
  wall: '#f4f2f1',
  core: '#9aa1a5',
  glass: '#57646b',
  door: '#8b6a4c',
  flagged: '#c2410c',
  corridor: '#dcd9d7',
  guard: '#57646b',
}

/** x and y are plan coordinates, z is height above the storey floor. */
function mk(k: Kind, x1: number, y1: number, x2: number, y2: number, z1: number, z2: number): Box {
  return { k, x: (x1 + x2) / 2, y: (y1 + y2) / 2, z: (z1 + z2) / 2, w: x2 - x1, d: y2 - y1, h: z2 - z1 }
}

function storeyBoxes(level: number): Box[] {
  const out: Box[] = []
  const add = (...args: Parameters<typeof mk>) => out.push(mk(...args))

  add('slab', 0, 0, b.width, b.depth, 0, 0.2)
  add('corridor', T, corridor.y1 + 0.1, b.width - T, corridor.y2 - 0.1, 0.2, 0.24)
  add('facade', 0, 0, T, b.depth, 0.2, H)
  add('facade', b.width - T, 0, b.width, b.depth, 0.2, H)

  const sill = 0.95
  const head = sill + windowSize.height
  for (const side of ['south', 'north'] as const) {
    const y1 = side === 'south' ? 0 : b.depth - T
    add('facade', T, y1, b.width - T, y1 + T, 0.2, sill)
    add('facade', T, y1, b.width - T, y1 + T, head, H)
    let from = T
    for (const x of rooms.filter((r) => r.side === side).flatMap(windowsOf)) {
      const l = x - windowSize.width / 2
      const r = x + windowSize.width / 2
      add('facade', from, y1, l, y1 + T, sill, head)
      add('glass', l, y1 + 0.1, r, y1 + 0.2, sill, head)
      from = r
    }
    add('facade', from, y1, b.width - T, y1 + T, sill, head)
  }

  for (const r of rooms) {
    const y = r.side === 'south' ? corridor.y1 : corridor.y2
    const half = r.doorWidth / 2
    add('wall', r.x1, y - 0.06, r.doorX - half, y + 0.06, 0.2, H)
    add('wall', r.doorX + half, y - 0.06, r.x2, y + 0.06, 0.2, H)
    add('wall', r.doorX - half, y - 0.06, r.doorX + half, y + 0.06, 2.3, H)
    add((level === 0 || level === b.storeys - 1) && r.id === FLAGGED_ROOM ? 'flagged' : 'door', r.doorX - half, y - 0.1, r.doorX + half, y + 0.1, 0.2, 2.3)
    if (r.side === 'south' && r.x1 > 0) add('wall', r.x1 - 0.06, T, r.x1 + 0.06, corridor.y1 - 0.06, 0.2, H)
    if (r.id === '4.08') add('wall', r.x2 - 0.06, corridor.y2 + 0.06, r.x2 + 0.06, b.depth - T, 0.2, H)
  }

  cores.forEach((c, i) => {
    add('core', c.x1, corridor.y2, c.x1 + 0.25, b.depth - T, 0.2, H)
    add('core', c.x2 - 0.25, corridor.y2, c.x2, b.depth - T, 0.2, H)
    add('core', c.x1 + 0.25, corridor.y2, coreDoorsX[i] - 0.6, corridor.y2 + 0.25, 0.2, H)
    add('core', coreDoorsX[i] + 0.6, corridor.y2, c.x2 - 0.25, corridor.y2 + 0.25, 0.2, H)
    for (let s = 0; s < 8; s++) add('core', c.x1 + 0.4, 14.5 - s * 0.5, c.x1 + 1.8, 15 - s * 0.5, 0.2, 0.35 + s * 0.36)
  })
  return out
}

/** Terrace on the left half. The right half of the top storey stays open as a cutaway. */
function roofBoxes(): Box[] {
  const e = 18
  const top = 0.2 + b.guard
  return [
    mk('slab', 0, 0, e, b.depth, 0, 0.2),
    mk('guard', 0, 0, e, 0.1, 0.2, top),
    mk('guard', 0, b.depth - 0.1, e, b.depth, 0.2, top),
    mk('guard', 0, 0.1, 0.1, b.depth - 0.1, 0.2, top),
    mk('guard', e - 0.1, 0.1, e, b.depth - 0.1, 0.2, top),
  ]
}

function BoxMesh({ box, rule, fixed, flat }: { box: Box; rule: RuleId; fixed: boolean; flat: boolean }) {
  const lit = litBy[box.k]?.includes(rule) ?? false
  const warn = box.k === 'flagged' && !fixed
  const base = box.k === 'flagged' ? color.door : color[box.k]
  return (
    <mesh position={[box.x, box.z, -box.y]}>
      <boxGeometry args={[box.w, box.h, box.d]} />
      <meshLambertMaterial color={warn ? color.flagged : lit ? '#009060' : base} />
      {(box.k === 'slab' || box.k === 'core' || flat) && <Edges color="#1b2227" threshold={20} />}
    </mesh>
  )
}

type Props = { rule: RuleId; fixed: boolean; flat: boolean }

function Building({ rule, fixed, flat, still }: Props & { still: boolean }) {
  const ref = useRef<Group>(null)
  const grow = useRef(still && !flat ? 1 : 0)
  const invalidate = useThree((s) => s.invalidate)
  const root = useRef<Group>(null)
  const first = useRef(true)
  const levels = useMemo(() => [...Array.from({ length: b.storeys }, (_, i) => storeyBoxes(i)), roofBoxes()], [])
  useEffect(() => invalidate(), [flat, rule, fixed, invalidate])

  useFrame(({ controls }, dt) => {
    const before = grow.current
    const target = flat ? 0 : 1
    const diff = target - grow.current
    const step = diff * Math.min(1, Math.min(dt, 0.05) * 3.2)
    grow.current = still || Math.abs(diff) < 0.002 ? target : grow.current + step
    ref.current?.children.forEach((g, i) => {
      // Storeys rise one after another: each starts when the one below is done.
      const local = Math.min(1, Math.max(0, grow.current * levels.length - i))
      g.scale.y = Math.max(0.015, local)
      g.visible = i === 0 || local > 0.001
      g.position.y = i * H
    })
    if (root.current) root.current.position.y = -6 * grow.current
    // Look down on the drawing, then tilt to the axonometric as the model rises.
    if (grow.current !== before || first.current) {
      first.current = false
      const orbit = controls as unknown as { setPolarAngle: (a: number) => void; setAzimuthalAngle: (a: number) => void } | null
      orbit?.setPolarAngle(MathUtils.lerp(0.02, 0.97, grow.current))
      orbit?.setAzimuthalAngle(MathUtils.lerp(0, 0.55, grow.current))
    }
    if (grow.current !== target) invalidate()
  })

  return (
    <group ref={root} position={[-b.width / 2, 0, b.depth / 2]}>
      <group ref={ref}>
        {levels.map((boxes, i) => (
          <group key={i}>
            {boxes.map((box, j) => (
              <BoxMesh key={j} box={box} rule={rule} fixed={fixed} flat={flat && i === 0} />
            ))}
          </group>
        ))}
      </group>
    </group>
  )
}

/** Keeps the whole building in frame on narrow stages. */
function FitCamera() {
  const { camera, size, invalidate } = useThree()
  useEffect(() => {
    const aspect = size.width / size.height
    const distance = 62 * Math.max(1, 1.25 / aspect)
    camera.position.setLength(distance)
    camera.updateProjectionMatrix()
    invalidate()
  }, [camera, size, invalidate])
  return null
}

export default function Model3D(props: Props) {
  const [still] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  return (
    <Canvas frameloop="demand" dpr={[1, 2]} camera={{ position: [0, 60, 10], fov: 34, near: 1, far: 250 }}>
      <ambientLight intensity={1.5} />
      <directionalLight position={[10, 30, 24]} intensity={1.6} />
      <FitCamera />
      <Building {...props} still={still} />
      <OrbitControls makeDefault enablePan={false} enableZoom={false} minPolarAngle={0.02} maxPolarAngle={1.4} />
    </Canvas>
  )
}
