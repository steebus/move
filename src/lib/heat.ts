import { RECENT_LEVELS, SECONDARY_CREDIT, WEEKLY_SETS } from './rules.constants'

export type Window = 'week' | 'month' | 'recent'
export type Level = 0 | 1 | 2 | 3

const DAY = 86_400_000

export function windowRange(w: Window, now: Date): { from: number; to: number; weeks: number } {
  const to = now.getTime()
  if (w === 'month') return { from: to - 30 * DAY, to, weeks: 30 / 7 }
  if (w === 'recent') return { from: to - 3 * DAY, to, weeks: 1 }
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7))
  return { from: monday.getTime(), to, weeks: 1 }
}

/** Hard sets per muscle in [from, to]: 1 for each primary muscle, SECONDARY_CREDIT for each secondary. */
export function muscleSets(
  sets: { exerciseId: string; completedAt: number }[],
  muscles: Map<string, { primary: string[]; secondary: string[] }>,
  from: number,
  to: number,
): Record<string, number> {
  const out: Record<string, number> = {}
  const add = (m: string, n: number) => { out[m] = (out[m] ?? 0) + n }
  for (const s of sets) {
    const ex = muscles.get(s.exerciseId)
    if (!ex || s.completedAt < from || s.completedAt > to) continue
    ex.primary.forEach(m => add(m, 1))
    ex.secondary.forEach(m => add(m, SECONDARY_CREDIT))
  }
  return out
}

/** Week/month: compared with the 10–20 weekly band. Recent: by raw count. */
export function heatLevel(setsPerWeek: number, w: Window): Level {
  if (setsPerWeek <= 0) return 0
  if (w === 'recent') return setsPerWeek <= RECENT_LEVELS.low ? 1 : setsPerWeek <= RECENT_LEVELS.mid ? 2 : 3
  return setsPerWeek < WEEKLY_SETS.min ? 1 : setsPerWeek <= WEEKLY_SETS.max ? 2 : 3
}
