/** Types and helpers for the pipe data exported from the Revit model. */
export type De = Record<string, string>
type Pt = [number, number]
type Pipe = { id: number; label: string; comment?: string; a: Pt; b: Pt; dn: number; len: number; type: string; system: string; de?: De }
type Item = { id: number; label?: string; comment?: string; p: Pt; cat: string; family: string; de?: De }
export type FloorData = { name: string; pipes: Pipe[]; items: Item[] }
export type PipeData = { floors: FloorData[] }

export type Group = {
  key: string
  kind: 'pipe' | 'item'
  label: string
  comment: string
  color: string
  system: string
  type: string
  dn: number
  length: number
  ids: number[]
  segs: { a: Pt; b: Pt }[]
  at: Pt | null
  de: De
  box: [number, number, number, number]
}

export type Floor = { slug: string; label: string; file: string; name: string; height: number }

/** `height` is the image height for a width of 2000. */
export const floors: Floor[] = [
  { slug: 'eg', label: 'Ground Floor', file: 'EG', name: 'EG', height: 2003 },
  { slug: 'og-1', label: 'Floor 1', file: 'OG_1', name: 'OG 1', height: 2003 },
  { slug: 'og-2', label: 'Floor 2', file: 'OG_2', name: 'OG 2', height: 2003 },
  { slug: 'og-3', label: 'Floor 3', file: 'OG_3', name: 'OG 3', height: 2003 },
  { slug: 'og-4', label: 'Floor 4', file: 'OG_4', name: 'OG 4', height: 2003 },
]
export const wholeBuilding: Floor = { slug: 'all', label: 'All Pipes', file: 'Gesamt', name: 'Gesamt', height: 2312 }
export const findFloor = (slug: string | null) => [...floors, wholeBuilding].find((f) => f.slug === slug)

export const asset = (file: string) => `${import.meta.env.BASE_URL}viewer/${file}`
export const viewHref = (slug: string) => `?demo=${slug}`

const systems: Record<string, { name: string; color: string }> = {
  Abwasser: { name: 'Wastewater', color: '#8a4b23' },
  'Abwasser fetthaltig': { name: 'Greasy Wastewater', color: '#b87503' },
  Regenwasser: { name: 'Rainwater', color: '#1f5fd6' },
  Kaltwasser: { name: 'Drinking Water, Cold (PWC)', color: '#1499d6' },
  Warmwasser: { name: 'Drinking Water, Hot (PWH)', color: '#d62f2f' },
  Belüftung: { name: 'Ventilation', color: '#2e9b55' },
}
export const systemName = (s: string) => systems[s]?.name ?? s
export const systemColor = (s: string) => systems[s]?.color ?? '#8a4b23'

const arrow = (s: string) => s.replaceAll('->', '→')
const isHeater = (family: string) => /Durchlauf/i.test(family)

/** One entry per named pipe run, plus one per valve or heater. */
export function groupFloor(fd: FloorData): Group[] {
  const map = new Map<string, Group>()
  for (const p of fd.pipes) {
    const key = `P:${p.label}`
    const g: Group = map.get(key) ?? {
      key, kind: 'pipe', label: arrow(p.label), comment: p.comment ?? '', color: systemColor(p.system), system: p.system,
      type: p.type, dn: 0, length: 0, ids: [], segs: [], at: null, de: p.de ?? {}, box: [1, 1, 0, 0],
    }
    g.segs.push({ a: p.a, b: p.b })
    g.ids.push(p.id)
    g.length += p.len
    g.dn = Math.max(g.dn, p.dn)
    g.box = [Math.min(g.box[0], p.a[0], p.b[0]), Math.min(g.box[1], p.a[1], p.b[1]), Math.max(g.box[2], p.a[0], p.b[0]), Math.max(g.box[3], p.a[1], p.b[1])]
    map.set(key, g)
  }
  for (const it of fd.items) {
    map.set(`I:${it.id}`, {
      key: `I:${it.id}`, kind: 'item', label: arrow(it.label || it.family), comment: it.comment ?? '', color: isHeater(it.family) ? '#e06c00' : '#0046b4',
      system: isHeater(it.family) ? 'heater' : 'valve', type: it.family, dn: 0, length: 0, ids: [it.id], segs: [], at: it.p, de: it.de ?? {},
      box: [it.p[0], it.p[1], it.p[0], it.p[1]],
    })
  }
  return [...map.values()]
}

/** Rule fields stored on the Revit elements, in reading order. */
export const ruleFields: [string, string][] = [
  ['DE_System', 'System'],
  ['DE_Location', 'Location'],
  ['DE_Design_Rules', 'Design Rules'],
  ['DE_Material_Standard', 'Material Standard'],
  ['DE_Test_Rule', 'Test Rule'],
  ['DE_Fire_Rule', 'Fire Rule'],
  ['DE_Legal_Basis', 'Legal Basis'],
  ['DE_Rule_Edition_Checked', 'Edition Checked'],
  ['DE_Note', 'Note'],
]

let cache: Promise<PipeData> | null = null
export function loadPipes(): Promise<PipeData> {
  cache ??= fetch(asset('pipes.json')).then((r) => {
    if (!r.ok) throw new Error(String(r.status))
    return r.json() as Promise<PipeData>
  })
  cache.catch(() => {
    cache = null
  })
  return cache
}
