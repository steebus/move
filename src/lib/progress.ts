import { epley } from './rules'

type S = { sessionId: string; startedAt: number; reps?: number; weight?: number; seconds?: number; distance?: number }
export type Metric = 'e1rm' | 'weight' | 'reps' | 'seconds' | 'distance' | 'runKm'
export const METRIC_LABEL: Record<Metric, [string, string]> = {
  e1rm: ['Estimated 1RM', 'kg'], weight: ['Heaviest set', 'kg'], reps: ['Most reps', ''], seconds: ['Longest', 's'], distance: ['Furthest', 'm'], runKm: ['Distance per run', 'km'],
}

const value = (m: Exclude<Metric, 'runKm'>, s: S) => (m === 'e1rm' ? epley(s.weight ?? 0, s.reps ?? 0) : s[m]) ?? undefined

/** One point per session: that session's best on the most telling measure the exercise has, oldest first. */
export function progress(sets: S[]): { metric: Metric; points: { at: number; value: number }[] } {
  const metric = (['e1rm', 'weight', 'reps', 'seconds', 'distance'] as const).find(m => sets.some(s => value(m, s) !== undefined)) ?? 'reps'
  const best = new Map<string, { at: number; value: number }>()
  for (const s of sets) {
    const v = value(metric, s)
    if (v === undefined) continue
    const cur = best.get(s.sessionId)
    if (!cur || v > cur.value) best.set(s.sessionId, { at: s.startedAt, value: v })
  }
  return { metric, points: [...best.values()].sort((a, b) => a.at - b.at) }
}
