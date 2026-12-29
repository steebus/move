import type { Goal, Pattern, Target, Targets, Track } from '../../convex/schema'
import { isLowerBody } from './muscles'
import { GOALS, HOLD_FROM, INCREMENT_KG, NO_GOAL_REST } from './rules.constants'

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

const topReps = (t?: Target) => (t?.kind === 'range' ? t.max : t?.kind === 'value' ? t.value : undefined)

/** The fewest reps that still hold the weight. A fixed number other than one in HOLD_FROM has no such floor. */
function repFloor(t?: Target): number | undefined {
  const top = topReps(t)
  return (top !== undefined ? HOLD_FROM[top] : undefined) ?? (t?.kind === 'range' ? t.min : undefined)
}

export type NextWeight = { weight: number; change: 'up' | 'same' | 'down'; from: number; reps?: number }

/**
 * The one rule for what to lift next, used by the coach, programs and the exercise page. It looks at the sets at last
 * session's heaviest weight (so warm-ups don't count) and goes by the one with the fewest reps: at the top of the
 * target the weight goes up a step, under the floor it comes down one, otherwise it stays.
 */
export function nextWeight(lastSession: LoggedSet[], repsTarget: Target | undefined, pattern: Pattern): NextWeight | undefined {
  const from = Math.max(0, ...lastSession.map(s => s.weight ?? 0))
  if (!from) return undefined
  const counted = lastSession.filter(s => s.weight === from).map(s => s.reps)
  if (counted.some(r => r === undefined)) return { weight: from, change: 'same', from }
  const reps = Math.min(...(counted as number[]))
  const step = INCREMENT_KG[isLowerBody(pattern) ? 'lower' : 'upper']
  const top = topReps(repsTarget)
  const floor = repFloor(repsTarget)
  if (top !== undefined && reps >= top) return { weight: from + step, change: 'up', from, reps }
  if (floor !== undefined && reps < floor && from > step) return { weight: from - step, change: 'down', from, reps }
  return { weight: from, change: 'same', from, reps }
}

/** What to pre-fill for an exercise, from last session's sets (double progression). */
export function suggest(lastSession: LoggedSet[], repsTarget: Target | undefined, pattern: Pattern): { reps?: number; weight?: number } {
  const last = lastSession.at(-1)
  if (!last) return repsTarget?.kind === 'value' || repsTarget?.kind === 'range' ? { reps: targetReps(repsTarget) } : {}
  // Outside a program a fixed number ("10 burpee thrusters") repeats last time's weight, unless it has its own rule.
  const next = nextWeight(lastSession, repsTarget?.kind === 'range' || repFloor(repsTarget) !== undefined ? repsTarget : undefined, pattern)
  if (next && next.change !== 'same') return { weight: next.weight, reps: targetReps(repsTarget) }
  const prev = next ? lastSession.findLast(s => s.weight === next.from)! : last
  return { ...(prev.weight !== undefined && { weight: prev.weight }), ...(prev.reps !== undefined && { reps: prev.reps }) }
}

export type SetValues = { reps?: number; weight?: number; seconds?: number; distance?: number; toFailure: boolean }
const targetValue = (t?: Target) => (t?.kind === 'value' ? t.value : t?.kind === 'range' ? t.min : undefined)
/** Reps to start from: a fixed number as it is, a range from the fewest reps that wouldn't bring the weight down. */
const targetReps = (t?: Target) => (t?.kind === 'range' ? repFloor(t) : targetValue(t))

/** The planned weight; reps carry over from last time only if the weight does, else start at the bottom of the range. */
function fromPlan(targets: Targets, prev: LoggedSet | undefined): { reps?: number; weight?: number } {
  const weight = targetValue(targets.weight) ?? prev?.weight
  const { reps } = targets
  const same = prev?.reps !== undefined && weight === prev.weight
  return { weight, reps: same && reps?.kind === 'range' ? Math.min(reps.max, Math.max(targetReps(reps)!, prev.reps!)) : targetReps(reps) ?? (same ? prev.reps : undefined) }
}

/**
 * What the coach pre-fills for a set: what you just did in this session if anything, otherwise the progression
 * suggestion from last session, otherwise the target. Only the exercise's tracked values are filled.
 */
export function prefill(
  tracks: Track[],
  targets: Targets,
  lastSession: LoggedSet[],
  thisSession: Omit<SetValues, 'toFailure'> | undefined,
  pattern: Pattern,
  planned = false, // a program session: its targets already have the progression (or the deload) in them, so they win
): SetValues {
  const prev = lastSession.at(-1)
  const s = planned ? fromPlan(targets, prev) : suggest(lastSession, targets.reps, pattern)
  const pick = <K extends 'reps' | 'weight' | 'seconds' | 'distance'>(k: K, track: Track, fallback: number | undefined) =>
    tracks.includes(track) ? (thisSession?.[k] ?? fallback) : undefined
  const out: SetValues = { toFailure: targets.reps?.kind === 'failure' || targets.time?.kind === 'failure' }
  const values = {
    reps: pick('reps', 'reps', s.reps ?? targetReps(targets.reps)),
    weight: pick('weight', 'weight', s.weight ?? targetValue(targets.weight) ?? prev?.weight),
    seconds: pick('seconds', 'time', targetValue(targets.time) ?? prev?.seconds),
    distance: pick('distance', 'distance', targetValue(targets.distance) ?? prev?.distance),
  }
  for (const [k, v] of Object.entries(values)) if (v !== undefined) (out as Record<string, unknown>)[k] = v
  return out
}
