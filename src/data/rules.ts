import { measured } from './plan'

export type RuleId = 'door' | 'escape' | 'routes' | 'deadend' | 'guard' | 'height' | 'daylight'

export type Rule = {
  id: RuleId
  title: string
  source: string
  requirement: string
  value: number
  digits: number
  unit: string
  note: string
  passes: (v: number) => boolean
}

/** MBO is the German model code. Each state applies its own LBO, so limits can differ. */
export const rules: Rule[] = [
  { id: 'door', title: 'Door Clear Width', source: 'DIN 18040-1', requirement: 'at least 0.90 m', value: measured.door, digits: 2, unit: 'm', note: 'Narrowest door: room 4.04, top storey.', passes: (v) => v >= 0.9 },
  { id: 'escape', title: 'Escape Distance', source: 'MBO § 35', requirement: 'at most 35 m', value: measured.escape, digits: 1, unit: 'm', note: 'Farthest room corner to the nearest stair door.', passes: (v) => v <= 35 },
  { id: 'routes', title: 'Escape Routes per Storey', source: 'MBO § 33', requirement: 'at least 2', value: measured.routes, digits: 0, unit: 'stairs', note: 'Two independent stair cores reach every storey.', passes: (v) => v >= 2 },
  { id: 'deadend', title: 'Dead-End Corridor', source: 'MBO § 36', requirement: 'at most 15 m', value: measured.deadEnd, digits: 1, unit: 'm', note: 'Corridor end to the nearest stair door.', passes: (v) => v <= 15 },
  { id: 'guard', title: 'Guard Height', source: 'MBO § 38', requirement: 'at least 1.10 m', value: measured.guard, digits: 2, unit: 'm', note: 'Roof terrace with more than 12 m fall height.', passes: (v) => v >= 1.1 },
  { id: 'height', title: 'Clear Room Height', source: 'MBO § 47', requirement: 'at least 2.40 m', value: measured.height, digits: 2, unit: 'm', note: 'Lowest occupied room.', passes: (v) => v >= 2.4 },
  { id: 'daylight', title: 'Window Area', source: 'MBO § 47', requirement: 'at least 12.5 % of floor', value: measured.daylight * 100, digits: 1, unit: '%', note: 'Lowest ratio of window opening to room area.', passes: (v) => v >= 12.5 },
]

export const isRuleId = (v: string | null): v is RuleId => rules.some((r) => r.id === v)
