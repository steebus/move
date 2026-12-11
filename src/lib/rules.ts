import type { Goal, Pattern, Target } from '../../convex/schema'
import { isLowerBody } from './muscles'
import { GOALS, INCREMENT_KG, NO_GOAL_REST } from './rules.constants'

export type LoggedSet = {
  reps?: number
  weight?: number
  seconds?: number
  distance?: number
  toFailure: boolean
  completedAt: number
  sessionId: string
}
export type Bests = { weight?: number; reps?: number; seconds?: number; distance?: number; e1rm?: number }

export function goalDefaults(goal: Goal): { reps?: Target; restBetweenSec: number; restAfterRoundSec: number } {
  if (!goal) return { ...NO_GOAL_REST }
  const g = GOALS[goal]
  return { reps: { kind: 'range', ...g.reps }, restBetweenSec: g.restBetweenSec, restAfterRoundSec: g.restAfterRoundSec }
}

/** Epley estimated one-rep max. */
export function epley(weight: number, reps: number): number | null {
  if (weight <= 0 || reps < 1) return null
  return reps === 1 ? weight : weight * (1 + reps / 30)
}

export function bests(sets: LoggedSet[]): Bests {
  const out: Bests = {}
  const max = (k: keyof Bests, v: number | null | undefined) => {
    if (v != null && v > 0 && (out[k] === undefined || v > out[k]!)) out[k] = v
  }
  for (const s of sets) {
    max('weight', s.weight)
    max('reps', s.reps)
    max('seconds', s.seconds)
    max('distance', s.distance)
    if (s.weight && s.reps) max('e1rm', epley(s.weight, s.reps))
  }
  return out
}

export function newBests(session: LoggedSet[], prior: LoggedSet[]): (keyof Bests)[] {
  const now = bests(session)
  const before = bests(prior)
  return (Object.keys(now) as (keyof Bests)[]).filter(k => before[k] !== undefined && now[k]! > before[k]!)
}

/** What to pre-fill for an exercise, from last session's sets (double progression). */
export function suggest(lastSession: LoggedSet[], repsTarget: Target | undefined, pattern: Pattern): { reps?: number; weight?: number } {
  const last = lastSession.at(-1)
  if (!last) {
    if (repsTarget?.kind === 'value') return { reps: repsTarget.value }
    if (repsTarget?.kind === 'range') return { reps: repsTarget.min }
    return {}
  }
  if (repsTarget?.kind === 'range' && last.weight && lastSession.every(s => (s.reps ?? 0) >= repsTarget.max)) {
    return { weight: last.weight + INCREMENT_KG[isLowerBody(pattern) ? 'lower' : 'upper'], reps: repsTarget.min }
  }
  return { ...(last.weight !== undefined && { weight: last.weight }), ...(last.reps !== undefined && { reps: last.reps }) }
}
