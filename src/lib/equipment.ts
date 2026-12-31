import type { Block, Pattern, Track } from '../../convex/schema'
import { atPlace } from './places'
import { type LoggedSet, prefill } from './rules'
import { BAR_KG, PLATES_KG } from './rules.constants'

type Ex = { name: string; equipment: string; tracks: Track[]; pattern: Pattern }
/** One thing to get out. `load` is its weight (undefined = nothing to load), `uses` the exercises it's for. */
export type Line = { load?: string; detail?: string; uses: string[] }
export type Kit = { name: string; lines: Line[] }

// What a starter exercise needs besides the equipment it's filed under.
const FLAT = 'Flat bench', INCLINE = 'Incline bench', RACK = 'Rack', PULL_UP = 'Pull-up bar'
const ALSO: Record<string, string[]> = {
  'bench press': [RACK, FLAT], 'incline bench press': [RACK, INCLINE], 'dumbbell bench press': [FLAT], 'incline dumbbell press': [INCLINE],
  'chest fly': [FLAT], 'skull crushers': [FLAT], 'dumbbell row': [FLAT], 'hip thrust': [FLAT], 'bulgarian split squat': [FLAT],
  'overhead press': [RACK], 'back squat': [RACK], 'front squat': [RACK], 'good morning': [RACK],
  'pull-ups': [PULL_UP], 'chin-ups': [PULL_UP], 'dips': ['Dip bars'], 'inverted row': ['Low bar'],
}
const NOTHING = /^(bodyweight|body weight|none|running|)$/i
const ORDER = ['Rack', INCLINE, FLAT, 'Barbell', 'EZ bar', 'Plates', 'Dumbbells', 'Kettlebells']

const rank = (n: string) => (ORDER.includes(n) ? ORDER.indexOf(n) : ORDER.length)

const kg = (n: number) => `${Math.round(n * 100) / 100} kg`

const cap = (s: string) => s[0].toUpperCase() + s.slice(1)
/** One spelling for the same thing: "dumbbell" and "Dumbbells", "bar" and "pull-up bar". '' = nothing needed. */
const gearName = (part: string) =>
  NOTHING.test(part) ? ''
  : /^barbell$/i.test(part) ? 'Barbell'
  : /^ez[ -]?bar$/i.test(part) ? 'EZ bar'
  : /^dumbbells?$/i.test(part) ? 'Dumbbells'
  : /^kettlebells?$/i.test(part) ? 'Kettlebells'
  : /^plates?$/i.test(part) ? 'Plates'
  : /^(bar|pull-?up bar)$/i.test(part) ? PULL_UP
  : /^(flat )?bench$/i.test(part) ? FLAT
  : /^(incline|adjustable) bench$/i.test(part) ? INCLINE
  : /^(squat |power )?rack$/i.test(part) ? RACK
  : cap(part)
/** Your own exercises may name several things ("Dumbbells, bench"). */
const partsOf = (equipment: string) => equipment.trim().split(/\s*[,+&/]\s*/)

/** Everything an exercise can't be done without. Empty = bodyweight. */
export const gearFor = (ex: Pick<Ex, 'name' | 'equipment'>): string[] =>
  [...new Set([...(ALSO[ex.name.trim().toLowerCase()] ?? []), ...partsOf(ex.equipment).map(gearName)])].filter(Boolean)

/** Whether you can do it with what you have. An incline bench also lies flat. */
export const canDo = (ex: Pick<Ex, 'name' | 'equipment'>, have: readonly string[]) =>
  gearFor(ex).every(g => have.includes(g) || (g === FLAT && have.includes(INCLINE)))

export type TrainWith = { trainWith: 'gym' | 'mine' | 'bodyweight'; gear: readonly string[] | null }
/** Whether you can do it with what you've said you train with. */
export const usableWith = ({ trainWith, gear }: TrainWith, ex: Pick<Ex, 'name' | 'equipment'>) =>
  trainWith === 'mine' ? !gear || canDo(ex, gear) : atPlace(trainWith, ex.equipment)

/** All the equipment these exercises call for, big things first. */
export const allGear = (exercises: readonly Pick<Ex, 'name' | 'equipment'>[]): string[] =>
  [...new Set(exercises.flatMap(gearFor))].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))

/** The plates for one side of a bar, heaviest first. null = lighter than the bar, or these plates can't make it. */
export function platesPerSide(total: number, bar: number): number[] | null {
  let side = (total - bar) / 2
  if (side < 0) return null
  const out: number[] = []
  for (const p of PLATES_KG) while (side >= p - 1e-9) { out.push(p); side -= p }
  return side > 1e-9 ? null : out
}

const tally = (sizes: number[]) => {
  const n = new Map<number, number>()
  for (const s of sizes) n.set(s, (n.get(s) ?? 0) + 1)
  return n
}

/**
 * Everything to set up or gather for a workout, at the weights the coach will suggest: it asks the same `prefill`,
 * from the same last session. Blocks are done one after another, so one bar and its plates serve them all; a
 * superset swaps between exercises, so there each different load needs its own.
 */
export function equipmentFor(blocks: Block[], exOf: (id: string) => Ex | undefined, last: Record<string, LoggedSet[]>, planned = false): Kit[] {
  const kits = new Map<string, Line[]>()
  const add = (name: string, use: string, load?: string, detail?: string) => {
    const lines = kits.get(name) ?? kits.set(name, []).get(name)!
    const line = lines.find(l => l.load === load)
    if (!line) lines.push({ load, detail, uses: [use] })
    else if (!line.uses.includes(use)) line.uses.push(use)
  }
  const weights = new Map<string, number | undefined>() // an exercise done again starts from what you just used
  const pairs = new Map<string, number>() // most of each dumbbell weight needed: 2 for a pair, 1 for a single
  const plates = new Map<number, number>() // most of each plate size on bars at once
  const bars = { Barbell: 1, 'EZ bar': 1 }

  const seen = blocks.flatMap(b => b.exercises)
  for (const { exerciseId, targets } of seen) {
    const ex = exOf(exerciseId)
    if (ex && !weights.has(exerciseId)) weights.set(exerciseId, prefill(ex.tracks, targets, last[exerciseId] ?? [], undefined, ex.pattern, planned).weight || undefined)
    if (ex && /^dumbbell/i.test(ex.equipment)) {
      const k = String(weights.get(exerciseId))
      pairs.set(k, Math.max(pairs.get(k) ?? 1, /^dumbbells/i.test(ex.equipment) ? 2 : 1))
    }
  }

  for (const b of blocks) {
    const loaded = new Map<string, { bar: keyof typeof bars; plates: number[] }>()
    for (const { exerciseId } of b.exercises) {
      const ex = exOf(exerciseId)
      if (!ex) continue
      const w = weights.get(exerciseId)
      const unknown = ex.tracks.includes('weight') ? 'Pick a weight' : undefined
      ALSO[ex.name.trim().toLowerCase()]?.forEach(x => add(x, ex.name))
      // The weight goes with the first thing named.
      partsOf(ex.equipment).forEach((part, i) => {
        const load = i ? undefined : w
        const none = i ? undefined : unknown
        const gear = gearName(part)
        if (!gear) { if (load) add('Added weight', ex.name, kg(load)) }
        else if (gear === 'Barbell' || gear === 'EZ bar') {
          const side = load ? platesPerSide(load, gear === 'EZ bar' ? BAR_KG.ez : BAR_KG.barbell) : null
          add(gear, ex.name, load ? kg(load) : none, side ? (side.length ? `${side.join(' + ')} each side` : 'just the bar') : undefined)
          loaded.set(`${gear} ${load}`, { bar: gear, plates: side ?? [] })
        } else if (gear === 'Dumbbells') add(gear, ex.name, load ? `${pairs.get(String(w))} × ${kg(load)}` : none)
        else if (gear === 'Plates') add(gear, ex.name, load ? `1 × ${kg(load)}` : none)
        else if (gear === PULL_UP) add(gear, ex.name, load ? `+${kg(load)}` : undefined)
        else add(gear, ex.name, load ? kg(load) : none)
      })
    }
    const now = [...loaded.values()]
    for (const bar of ['Barbell', 'EZ bar'] as const) bars[bar] = Math.max(bars[bar], now.filter(x => x.bar === bar).length)
    for (const [size, n] of tally(now.flatMap(x => x.plates))) plates.set(size, Math.max(plates.get(size) ?? 0, n * 2))
  }

  if (plates.size) {
    const load = [...plates].sort((a, b) => b[0] - a[0]).map(([size, n]) => `${n} × ${kg(size)}`).join(', ')
    kits.set('Plates', [{ load, uses: ['For the bar'] }, ...(kits.get('Plates') ?? [])])
  }
  return [...kits].sort((a, b) => rank(a[0]) - rank(b[0]))
    .map(([name, lines]) => ({ name: (name === 'Barbell' || name === 'EZ bar') && bars[name] > 1 ? `${name} × ${bars[name]}` : name, lines }))
}
