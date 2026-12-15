import type { Block, Targets } from '../../convex/schema'
import { atPlace } from './places'

// Every kind of training is an activity: a workout (strength and conditioning), a run, a climb, or a mix. The kind
// is picked first wherever you start, plan, log or generate something, and it gates which exercises are offered.
export const ACTIVITY_KINDS = ['workout', 'run', 'climb', 'mixed'] as const
export type ActivityKind = (typeof ACTIVITY_KINDS)[number]

export const ACTIVITY: Record<ActivityKind, { label: string; hint: string; icon: 'zap' | 'wind' | 'triangle' | 'shuffle' }> = {
  workout: { label: 'Workout', hint: 'Sets, supersets, circuits, Tabata', icon: 'zap' },
  run: { label: 'Run', hint: 'Easy runs, tempo, intervals', icon: 'wind' },
  climb: { label: 'Climb', hint: 'Tops by colour, hangboard, campus', icon: 'triangle' },
  mixed: { label: 'Mixed', hint: 'Anything: lifts with a run, climbing and core', icon: 'shuffle' },
}

const CLIMB_GEAR = ['Climbing wall', 'Hangboard', 'Campus board']
type Ex = { equipment: string; activity?: 'workout' | 'run' | 'climb' }

/** What an exercise belongs to: its own setting, else worked out from its equipment. */
export function exerciseKind(e: Ex): 'workout' | 'run' | 'climb' {
  if (e.activity) return e.activity
  if (e.equipment === 'Running') return 'run'
  if (CLIMB_GEAR.includes(e.equipment)) return 'climb'
  return 'workout'
}

/**
 * Whether an activity of this kind offers the exercise. A climb also takes the bar and bodyweight work you'd do
 * at the wall (pull-ups, core), as the climbing generator does; a mix takes anything.
 */
export function offers(kind: ActivityKind, e: Ex): boolean {
  const k = exerciseKind(e)
  if (kind === 'mixed') return true
  if (kind === 'climb') return k === 'climb' || (k === 'workout' && atPlace('climbing', e.equipment))
  return k === kind
}

/**
 * The kind a list of blocks adds up to, for workouts saved before kinds existed. One kind throughout is that
 * kind; climbing gear with only wall-side extras (pull-ups, core) is a climb; anything else mixed is mixed.
 */
export function kindOfBlocks(blocks: Block[], exOf: (id: string) => Ex | undefined): ActivityKind {
  const exs = blocks.flatMap(b => b.exercises.map(e => exOf(e.exerciseId))).filter((e): e is Ex => !!e)
  const kinds = new Set(exs.map(exerciseKind))
  if (kinds.size === 0) return 'workout'
  if (kinds.size === 1) return [...kinds][0]
  if (kinds.has('climb') && !kinds.has('run') && exs.every(e => offers('climb', e))) return 'climb'
  return 'mixed'
}

/** A workout's kind: as saved, else worked out from its exercises. */
export const workoutKind = (w: { kind?: ActivityKind; blocks: Block[] }, exOf: (id: string) => Ex | undefined): ActivityKind =>
  w.kind ?? kindOfBlocks(w.blocks, exOf)

/** A session's kind: runs and climbing sessions are what they are; a coached session is its workout's kind. */
export const sessionKind = (type: 'strength' | 'run' | 'climb', workout: ActivityKind | undefined): ActivityKind =>
  type === 'run' ? 'run' : type === 'climb' ? 'climb' : (workout ?? 'workout')

/** Does an item of kind `k` show under the filter? 'all' shows everything. */
export const matches = (filter: ActivityKind | 'all', k: ActivityKind) => filter === 'all' || filter === k

export type WorkoutFilter = { kind: ActivityKind | 'all'; favourites: boolean; q: string }

/** Kind, favourites only, and name search; favourites first, then by name. */
export function filterWorkouts<W extends { name: string; favourite?: boolean; kind: ActivityKind }>(list: W[], f: WorkoutFilter): W[] {
  const needle = f.q.trim().toLowerCase()
  return list
    .filter(w => matches(f.kind, w.kind) && (!f.favourites || w.favourite) && (!needle || w.name.toLowerCase().includes(needle)))
    .sort((a, b) => Number(!!b.favourite) - Number(!!a.favourite) || a.name.localeCompare(b.name))
}

// Running sessions, built from the starter library's "Run" and "Run intervals" exercises. Distances in metres.
type RunEx = { _id: string; name: string }
const m = (value: number) => ({ kind: 'value' as const, value })
const one = (id: string, targets: Targets, rounds = 1, restAfterRoundSec = 0): Block =>
  ({ kind: 'standard', exercises: [{ exerciseId: id as never, targets }], rounds, restBetweenSec: 0, restAfterRoundSec })

export const RUN_GOALS = { strength: 'Speed', hypertrophy: 'Tempo', endurance: 'Distance' } as const

/**
 * A run by goal: speed = 6 × 400 m repeats between an easy warm-up and cool-down; tempo = 5 km steady after a
 * warm-up; distance = a long easy 10 km. Empty when the library has no "Run" exercise.
 */
export function generateRun(exercises: RunEx[], goal: keyof typeof RUN_GOALS): Block[] {
  const find = (n: string) => exercises.find(e => e.name.toLowerCase() === n.toLowerCase())
  const run = find('Run')
  if (!run) return []
  const reps = find('Run intervals') ?? run
  if (goal === 'strength') return [one(run._id, { distance: m(1000) }), one(reps._id, { distance: m(400) }, 6, 90), one(run._id, { distance: m(1000) })]
  if (goal === 'hypertrophy') return [one(run._id, { distance: m(1500) }), one(run._id, { distance: m(5000) })]
  return [one(run._id, { distance: m(10000) })]
}

/** A short run to finish a mixed session: 4 × 400 m repeats, or one easy kilometre. */
export function runFinisher(exercises: RunEx[]): Block | undefined {
  const reps = exercises.find(e => e.name.toLowerCase() === 'run intervals')
  if (reps) return one(reps._id, { distance: m(400) }, 4, 90)
  const run = exercises.find(e => e.name.toLowerCase() === 'run')
  return run ? one(run._id, { distance: m(1000) }) : undefined
}
