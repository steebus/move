import { epley } from './rules'

type S = { sessionId: string; startedAt: number; reps?: number; weight?: number; seconds?: number; distance?: number }
export type Metric = 'e1rm' | 'weight' | 'reps' | 'seconds' | 'distance' | 'runKm'
export const METRIC_LABEL: Record<Metric, [string, string]> = {
  e1rm: ['Estimated 1RM', 'kg'], weight: ['Heaviest set', 'kg'], reps: ['Most reps', ''], seconds: ['Longest', 's'], distance: ['Furthest', 'm'], runKm: ['Distance per run', 'km'],
}

const value = (m: Exclude<Metric, 'runKm'>, s: S) => (m === 'e1rm' ? epley(s.weight ?? 0, s.reps ?? 0) : s[m]) ?? undefined

/** One point per session: that session's best on the most telling measure the exercise has, oldest first. `only` picks the measure. */
export function progress(sets: S[], only?: Exclude<Metric, 'runKm'>): { metric: Metric; points: { at: number; value: number }[] } {
  const metric = only ?? (['e1rm', 'weight', 'reps', 'seconds', 'distance'] as const).find(m => sets.some(s => value(m, s) !== undefined)) ?? 'reps'
  const best = new Map<string, { at: number; value: number }>()
  for (const s of sets) {
    const v = value(metric, s)
    if (v === undefined) continue
    const cur = best.get(s.sessionId)
    if (!cur || v > cur.value) best.set(s.sessionId, { at: s.startedAt, value: v })
  }
  return { metric, points: [...best.values()].sort((a, b) => a.at - b.at) }
}

export type Spot = { reps: number; weight: number; count: number; last: number; latest: boolean }

/** Every reps and weight pairing logged: how often, when last, and whether it was in the latest weighted session. */
export function repWeights(sets: S[]): Spot[] {
  const done = sets.filter(s => (s.weight ?? 0) > 0 && (s.reps ?? 0) > 0)
  const newest = done.reduce<S | undefined>((a, s) => (!a || s.startedAt > a.startedAt ? s : a), undefined)?.sessionId
  const out = new Map<string, Spot>()
  for (const s of done) {
    const key = `${s.reps}|${s.weight}`
    const p = out.get(key) ?? { reps: s.reps!, weight: s.weight!, count: 0, last: 0, latest: false }
    out.set(key, { ...p, count: p.count + 1, last: Math.max(p.last, s.startedAt), latest: p.latest || s.sessionId === newest })
  }
  return [...out.values()].sort((a, b) => a.reps - b.reps || a.weight - b.weight)
}
