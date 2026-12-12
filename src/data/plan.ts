/**
 * Demo building. All geometry is in metres. The plan drawing, the 3D model and
 * the measured rule values are all derived from this one file.
 */
export const building = { width: 36, depth: 16, storeys: 4, storeyHeight: 3.4, clearHeight: 2.75, guard: 1.1 }
export const corridor = { y1: 7, y2: 9 }
export const coreDoorsX = [7, 29]
export const cores = [
  { x1: 5, x2: 9 },
  { x1: 27, x2: 31 },
]
export const windowSize = { width: 1.6, height: 1.8 }
export const FLAGGED_ROOM = '4.04'

export type Room = { id: string; x1: number; x2: number; side: 'south' | 'north'; doorX: number; doorWidth: number }

const south: Room[] = Array.from({ length: 6 }, (_, i) => {
  const id = `4.0${i + 1}`
  return { id, x1: i * 6, x2: i * 6 + 6, side: 'south', doorX: i * 6 + 1.2, doorWidth: id === FLAGGED_ROOM ? 0.86 : 0.95 }
})
const north: Room[] = (
  [
    [0, 5],
    [9, 18],
    [18, 27],
    [31, 36],
  ] as const
).map(([x1, x2], i) => ({ id: `4.${String(i + 7).padStart(2, '0')}`, x1, x2, side: 'north', doorX: x1 + 1.2, doorWidth: 0.95 }))

export const rooms: Room[] = [...south, ...north]

const wallY = (r: Room) => (r.side === 'south' ? corridor.y1 : corridor.y2)
const roomDepth = (r: Room) => (r.side === 'south' ? corridor.y1 : building.depth - corridor.y2)

export function windowsOf(r: Room) {
  const width = r.x2 - r.x1
  const n = Math.floor(width / 2.5)
  return Array.from({ length: n }, (_, i) => r.x1 + (width * (i + 0.5)) / n)
}

/** Walking distance from the farthest room corner to the nearest stair door. */
function escapeLength(r: Room) {
  const inside = Math.max(r.doorX - r.x1, r.x2 - r.doorX) + roomDepth(r)
  const along = Math.min(...coreDoorsX.map((x) => Math.abs(x - r.doorX)))
  const across = corridor.y2 - wallY(r)
  return inside + along + across
}

export const measured = {
  escape: Math.max(...rooms.map(escapeLength)),
  deadEnd: Math.max(coreDoorsX[0], building.width - coreDoorsX[1]),
  routes: cores.length,
  door: Math.min(...rooms.map((r) => r.doorWidth)),
  guard: building.guard,
  height: building.clearHeight,
  daylight: Math.min(
    ...rooms.map((r) => (windowsOf(r).length * windowSize.width * windowSize.height) / ((r.x2 - r.x1) * roomDepth(r))),
  ),
}
