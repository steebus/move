import type { ActivityKind } from './activity'
import { colourOf } from './climb'

type Period = 'week' | 'month'
// Mirrors convex/schema.ts goalSpec, with ids as plain strings so it's testable here.
export type Goal =
  | { kind: 'habit'; perWeek: number; activity?: ActivityKind; per?: Period }
  | { kind: 'lift'; exerciseId: string; weight: number }
  | { kind: 'best'; exerciseId: string; measure: 'weight' | 'reps' | 'seconds' | 'distance'; target: number }
  | { kind: 'total'; measure: 'km' | 'minutes' | 'volume'; per: Period; target: number }
  | { kind: 'tops'; colour: string; first?: boolean; per: Period | 'session'; target: number }

/** A finished session, boiled down to what goals measure. */
export type Done = { startedAt: number; kind: ActivityKind; minutes: number; km: number; volume: number; tops: { grade: string; first?: boolean }[] }
type SetRow = { exerciseId: string; reps?: number; weight?: number; seconds?: number; distance?: number }

const NOUN: Record<ActivityKind, string> = { workout: 'workout', run: 'run', climb: 'climbing session', mixed: 'mixed session' }
const BEST = { weight: ['lift', ' kg'], reps: ['', ' reps'], seconds: ['hold', ' s'], distance: ['', ' m'] } as const
const TOTAL = { km: ['km', ' km'], minutes: ['minutes', ' min'], volume: ['kg moved', ' kg'] } as const
const s = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/** Where you stand on a goal. `from` holds the local start of this week and this month (ms). */
export function goalProgress(g: Goal, done: Done[], sets: SetRow[], from: { week: number; month: number }, nameOf: (id: string) => string) {
  const since = (per: Period) => done.filter(d => d.startedAt >= from[per])
  const out = (label: string, current: number, target: number, unit = '') => ({ label, current, target, unit, done: current >= target })
  switch (g.kind) {
    case 'habit': {
      const per = g.per ?? 'week'
      const what = g.activity ? NOUN[g.activity] : 'activit'
      const word = g.activity ? s(g.perWeek, what) : `${g.perWeek} ${what}${g.perWeek === 1 ? 'y' : 'ies'}`
      return out(`${word} a ${per}`, since(per).filter(d => !g.activity || d.kind === g.activity).length, g.perWeek)
    }
    case 'lift':
    case 'best': {
      const measure = g.kind === 'lift' ? 'weight' : g.measure
      const target = g.kind === 'lift' ? g.weight : g.target
      const [verb, unit] = BEST[measure]
      const current = Math.max(0, ...sets.filter(x => x.exerciseId === g.exerciseId).map(x => x[measure] ?? 0))
      return out(`${nameOf(g.exerciseId)}: ${verb ? `${verb} ` : ''}${target}${unit}`, current, target, unit)
    }
    case 'total': {
      const [word, unit] = TOTAL[g.measure]
      const current = Math.round(since(g.per).reduce((n, d) => n + d[g.measure], 0) * 10) / 10
      return out(`${g.target} ${word} a ${g.per}`, current, g.target, unit)
    }
    case 'tops': {
      const count = (d: Done) => d.tops.filter(t => t.grade === g.colour && (!g.first || t.first)).length
      const current = g.per === 'session' ? Math.max(0, ...done.map(count)) : since(g.per).reduce((n, d) => n + count(d), 0)
      const name = `${g.first ? 'first ' : ''}${colourOf(g.colour)?.label ?? g.colour} top${g.target === 1 ? '' : 's'}`
      return out(`${g.target} ${name} ${g.per === 'session' ? 'in a session' : `a ${g.per}`}`, current, g.target)
    }
  }
}
