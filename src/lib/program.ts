import type { Block, Goal, Pattern, ProgramChange, Target, Targets, Track } from '../../convex/schema'
import { exerciseKind } from './activity'
import { decay } from './load'
import { isLowerBody } from './muscles'
import { goalDefaults, type LoggedSet, nextWeight } from './rules'
import { DELOAD, EFFORT_STEP, ESTIMATE, INCREMENT_KG, SET_RAMP } from './rules.constants'

// A program is a list of workouts done in order, round and round: once through is a "week", however many days it
// takes. This file works out what each session should be from where you are in it and what you did last time.

export type ProgramGoal = Exclude<Goal, null>
export type Ex = { _id: string; name: string; tracks: Track[]; pattern: Pattern; equipment: string; activity?: 'workout' | 'run' | 'climb' }

/** Which week and day a position (sessions done or skipped so far) lands on. Weeks count from 1, days from 0. */
export const slotAt = (position: number, days: number) => ({ week: Math.floor(position / days) + 1, day: position % days })

/** Every nth week is a deload. */
export const deloadWeeks = (weeks: number, every: number | null): number[] =>
  every ? Array.from({ length: Math.floor(weeks / every) }, (_, i) => (i + 1) * every) : []

/** Weeks of hard training up to and including `week`, since the last deload (or the start). */
export const weeksSinceDeload = (week: number, deloads: readonly number[]) => week - Math.max(0, ...deloads.filter(d => d < week))

/**
 * A deload brought forward to `at`: later ones move to keep the same spacing after it, earlier ones stay.
 */
export function bringDeload(deloads: readonly number[], at: number, weeks: number, every: number | null): number[] {
  const out = [...deloads.filter(d => d < at), at]
  if (every) for (let d = at + every; d <= weeks; d += every) out.push(d)
  return out
}

/** The first week a deload can start from here: this one if none of it is done, else the next. */
export const nextFreshWeek = (position: number, days: number) => Math.ceil(position / days) + 1

/** Days added or removed: stay in the same week, on the same day where there still is one. */
export function movePosition(position: number, from: number, to: number) {
  if (from === to || !from) return position
  return Math.floor(position / from) * to + Math.min(position % from, to - 1)
}

const isWork = (e: Ex | undefined) => !!e && exerciseKind(e) === 'workout'

/** Sets this week adds to each exercise, before your own changes. */
export function extraSets(goal: ProgramGoal, week: number, deloads: readonly number[]) {
  const ramp = SET_RAMP[goal]
  return ramp[Math.min(weeksSinceDeload(week, deloads), ramp.length) - 1]
}

/** What a week is for, in a line. */
export function weekLabel(goal: ProgramGoal, week: number, deloads: readonly number[]) {
  if (deloads.includes(week)) return 'Deload: half the sets, 10% lighter'
  const extra = extraSets(goal, week, deloads)
  const first = weeksSinceDeload(week, deloads) === 1
  if (extra) return `+${extra} ${extra === 1 ? 'set' : 'sets'} per exercise`
  return first ? 'Find your working weights' : goal === 'strength' ? 'Add weight where you hit every rep' : 'Add reps, then weight'
}

const val = (value: number): Target => ({ kind: 'value', value })
const top = (t: Target | undefined) => (t?.kind === 'range' ? t.max : t?.kind === 'value' ? t.value : undefined)
const roundTo = (n: number, step: number) => Math.round(n / step) * step
const kg = (n: number) => `${Math.round(n * 100) / 100} kg`

/**
 * One exercise's targets for its next session, and why. Double progression: when every set at your working weight
 * reached the top of its reps (or time, or distance), the weight goes up. With no weight to add, the reps, time or
 * distance do. Too few reps and it comes down (`nextWeight`, the coach's own rule). Otherwise the same again. A gap of three weeks or more brings the weight down.
 * `last` is the sets of the exercise's last session that wasn't a deload, oldest first.
 */
export function nextTargets(ex: Ex, planned: Targets, last: LoggedSet[], goal: ProgramGoal, now: number, reset?: { weight: number; at: number }): { targets: Targets; note?: string } {
  const has = (t: Track) => ex.tracks.includes(t)
  const t: Targets = { ...planned }
  if (has('reps') && !t.reps) t.reps = goalDefaults(goal).reps
  if (!last.length) return { targets: t }
  const at = last.at(-1)!.completedAt
  const work = Math.max(0, ...last.map(s => s.weight ?? 0))

  // What has to be reached before anything goes up: reps if it has them, else whichever of time and distance is set.
  const measure = has('reps') ? 'reps' as const : has('distance') && (t.distance || !has('time')) ? 'distance' as const : 'time' as const
  const key = measure === 'time' ? 'seconds' as const : measure
  const goalReps = goalDefaults(goal).reps
  const aim = top(t[measure]) ?? (measure === 'reps' ? top(goalReps) : undefined)
  const counted = work ? last.filter(s => s.weight === work) : last
  const least = Math.min(...counted.map(s => s[key] ?? 0))
  const hit = aim !== undefined && least >= aim
  const unit = measure === 'reps' ? 'reps' : measure === 'time' ? 's' : 'm'

  if (has('weight') && work > 0) {
    if (reset && at < reset.at) return { targets: { ...t, weight: val(reset.weight) }, note: `Back to ${kg(reset.weight)} to build up again` }
    const d = decay(now - at)
    if (d < 1) {
      const lighter = Math.min(work, roundTo(work * d, 2.5) || work)
      return { targets: { ...t, weight: val(lighter) }, note: `${kg(lighter)}: a little lighter after the time off` }
    }
    const step = INCREMENT_KG[isLowerBody(ex.pattern) ? 'lower' : 'upper']
    const next = measure === 'reps' ? nextWeight(last, top(t.reps) === undefined ? goalReps : t.reps, ex.pattern) : undefined
    if (next?.change === 'down') return { targets: { ...t, weight: val(next.weight) }, note: `−${kg(next.from - next.weight)}: you got ${next.reps} ${next.reps === 1 ? 'rep' : 'reps'} last time` }
    if (next ? next.change === 'up' : hit) return { targets: { ...t, weight: val(next?.weight ?? work + step) }, note: `+${kg(step)}: you got ${aim} ${unit} on every set` }
    return { targets: { ...t, weight: val(work) } }
  }

  // No weight to add. Climbing keeps to what the workout says: more problems isn't the aim.
  if (t[measure]?.kind === 'failure' || !isWork(ex) && exerciseKind(ex) !== 'run') return { targets: t }
  if (!hit) return { targets: t }
  const more = measure === 'reps' ? least + 1 : measure === 'time' ? Math.max(least + 5, roundTo(least * (1 + EFFORT_STEP), 5)) : Math.max(least + 10, roundTo(least * (1 + EFFORT_STEP), 10))
  return { targets: { ...t, [measure]: val(more) }, note: `${more} ${unit}: you got ${least} last time` }
}

export type Planned = { blocks: Block[]; notes: Record<string, string> }

/** A program session: the saved workout with your accepted changes, this week's sets, and the next targets worked in. */
export function planSession(blocks: Block[], o: {
  goal: ProgramGoal; week: number; deloads: readonly number[]; changes: readonly ProgramChange[]
  exOf: (id: string) => Ex | undefined; lastOf: (id: string) => LoggedSet[]; now: number
}): Planned {
  const deload = o.deloads.includes(o.week)
  const notes: Record<string, string> = {}
  const ramp = deload ? 0 : extraSets(o.goal, o.week, o.deloads)
  const swaps = o.changes.filter(c => c.kind === 'swap')
  // Swaps can chain (A to B, later B to C); each is applied once, in the order it was accepted.
  const swapped = (id: string) => swaps.reduce((cur, c) => (cur === c.exerciseId ? c.to : cur), id)

  const out = blocks.map((b): Block => {
    const exercises = b.exercises.map(e => {
      const id = swapped(e.exerciseId) as typeof e.exerciseId
      const ex = o.exOf(id)
      const reps = o.changes.findLast(c => c.kind === 'reps' && c.exerciseId === id)
      const reset = o.changes.findLast(c => c.kind === 'reset' && c.exerciseId === id)
      const planned: Targets = {
        ...(id === e.exerciseId ? e.targets : { reps: e.targets.reps }), // a swapped-in exercise starts from its own weights
        ...(reps?.kind === 'reps' && { reps: reps.reps }),
      }
      if (!ex || b.kind === 'timed') return { exerciseId: id, targets: planned }
      const next = nextTargets(ex, planned, o.lastOf(id), o.goal, o.now, reset?.kind === 'reset' ? reset : undefined)
      if (!deload) {
        if (next.note) notes[id] = next.note
        return { exerciseId: id, targets: next.targets }
      }
      // Deload: from the weight you're on, not the one you'd go up to, and never to failure.
      const last = Math.max(0, ...o.lastOf(id).map(s => s.weight ?? 0)) || top(planned.weight) || 0
      const targets = { ...next.targets }
      if (ex.tracks.includes('weight') && last) targets.weight = val(roundTo(last * DELOAD.load, 2.5) || last)
      if (targets.reps?.kind === 'range') targets.reps = val(targets.reps.min)
      if (targets.reps?.kind === 'failure') targets.reps = val(goalDefaults(o.goal).reps?.kind === 'range' ? (goalDefaults(o.goal).reps as { min: number }).min : 8)
      if (targets.time?.kind === 'failure') delete targets.time
      if (b.rounds === 1) {
        for (const k of ['time', 'distance'] as const) {
          const full = top(targets[k])
          if (full) targets[k] = val(Math.max(1, roundTo(full * DELOAD.effort, k === 'time' ? 5 : 10)))
        }
      }
      return { exerciseId: id, targets }
    })
    if (deload) {
      const rounds = Math.max(1, Math.ceil((b.rounds ?? ESTIMATE.openRounds) * DELOAD.sets))
      return { ...b, exercises, rounds }
    }
    if (b.kind === 'timed' || b.rounds === null) return { ...b, exercises }
    const mine = exercises.map(e => o.exOf(e.exerciseId))
    const grows = b.rounds > 1 && mine.every(isWork) // never a second 10 km
    const own = o.changes.reduce((n, c) => n + (c.kind === 'sets' && exercises.some(e => c.exerciseIds.includes(e.exerciseId)) ? c.delta : 0), 0)
    return { ...b, exercises, rounds: Math.max(1, b.rounds + (grows ? ramp : 0) + own) }
  })
  return { blocks: out, notes }
}

// Splits for generated days, by how many there are. Muscles are listed in the order they're filled.
const FULL = ['chest', 'upper-back', 'quadriceps', 'hamstring', 'deltoids', 'abs']
const FULL_B = ['gluteal', 'deltoids', 'upper-back', 'chest', 'quadriceps', 'obliques']
const UPPER = ['chest', 'upper-back', 'deltoids', 'biceps', 'triceps']
const LOWER = ['quadriceps', 'hamstring', 'gluteal', 'calves', 'abs']
const PUSH = ['chest', 'deltoids', 'triceps']
const PULL = ['upper-back', 'biceps', 'trapezius', 'forearm']
type Split = { name: string; areas: string[]; count: number }
const day = (name: string, areas: string[], count = 5): Split => ({ name, areas, count })
export const SPLITS: Record<number, Split[]> = {
  1: [day('Full body', FULL, 6)],
  2: [day('Full body A', FULL, 6), day('Full body B', FULL_B, 6)],
  3: [day('Full body A', FULL, 6), day('Full body B', FULL_B, 6), day('Full body C', [...FULL].reverse(), 6)],
  4: [day('Upper A', UPPER), day('Lower A', LOWER), day('Upper B', UPPER), day('Lower B', LOWER)],
  5: [day('Push', PUSH), day('Pull', PULL), day('Legs', LOWER), day('Upper', UPPER), day('Lower', LOWER)],
  6: [day('Push A', PUSH), day('Pull A', PULL), day('Legs A', LOWER), day('Push B', PUSH), day('Pull B', PULL), day('Legs B', LOWER)],
}

/** The exercises that pass, plus any whose main muscle would otherwise have none. */
export function prefer<E extends { primaryMuscles: string[] }>(pool: E[], ok: (e: E) => boolean): E[] {
  const covered = new Set(pool.filter(ok).flatMap(e => e.primaryMuscles))
  return pool.filter(e => ok(e) || !e.primaryMuscles.some(m => covered.has(m)))
}
