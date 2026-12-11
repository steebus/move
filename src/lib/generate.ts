import type { Block, Goal, Targets } from '../../convex/schema'
import { type Last, suggestTargets } from './load'
import { MUSCLES } from './muscles'
import { CLIMB_PLAN } from './places'
import { goalDefaults } from './rules'
import { GOAL_SETS, WEEKLY_SETS } from './rules.constants'

type Ex = { _id: string; name: string; primaryMuscles: string[]; secondaryMuscles: string[]; type: string; pattern: string; tracks: string[] }
export type GenerateInput<E extends Ex> = {
  exercises: E[]
  goal: Exclude<Goal, null>
  areas: string[] | 'undertrained'
  recent: Record<string, number> // sets per muscle in the last 48 h
  week: Record<string, number> // sets per muscle this week
  injured: string[] // current injury areas
  last: Record<string, Last> // last time per exercise id (exercises.lastRecords)
  now: number
  random?: () => number // shuffle: varies the pick among equally good exercises
  count: number // how many exercises
}

/**
 * Rules, no AI (spec phase 6). Picks exercises for the target muscles in turn, compounds first and a new movement
 * pattern where it can, skipping muscles trained in the last 48 h and anything that loads an injury. Sets, reps,
 * rest and load come from the goal table. The result is an ordinary list of blocks the editor can change.
 */
export function generate<E extends Ex>(input: GenerateInput<E>): { blocks: Block[]; targets: string[]; rested: string[] } {
  const { exercises, goal, recent, week, injured, last, now, count, random } = input
  const safe = exercises.filter(e => ![...e.primaryMuscles, ...e.secondaryMuscles].some(m => injured.includes(m)))
  const usable = (m: string) => safe.some(e => e.primaryMuscles.includes(m))
  const wanted = input.areas === 'undertrained'
    ? MUSCLES.filter(m => usable(m) && (week[m] ?? 0) < WEEKLY_SETS.min).sort((a, b) => (week[a] ?? 0) - (week[b] ?? 0)).slice(0, 3)
    : input.areas
  const rested = wanted.filter(m => (recent[m] ?? 0) > 0)
  const targets = wanted.filter(m => !rested.includes(m))
  const pool = safe.filter(e => !e.primaryMuscles.some(m => rested.includes(m)))

  const picked: E[] = []
  const patterns = new Set<string>()
  const rank = (e: E) => (e.type === 'compound' ? 0 : 2) + (patterns.has(e.pattern) ? 1 : 0)
  for (let added = true; added && picked.length < count; ) {
    added = false
    for (const m of targets) {
      if (picked.length >= count) break
      // Jitter stays under 1, so shuffling reorders within a rank but never puts isolation before a compound.
      const next = pool.filter(e => e.primaryMuscles.includes(m) && !picked.includes(e))
        .map(e => ({ e, key: rank(e) + (random ? random() * 0.99 : 0) }))
        .sort((a, b) => a.key - b.key || a.e.name.localeCompare(b.e.name))[0]?.e
      if (!next) continue
      picked.push(next); patterns.add(next.pattern); added = true
    }
  }
  picked.sort((a, b) => (a.type === 'compound' ? 0 : 1) - (b.type === 'compound' ? 0 : 1))

  const d = goalDefaults(goal)
  const blocks: Block[] = picked.map(e => {
    const targets: Targets = suggestTargets(e, goal, last[e._id], now)
    return { kind: 'standard', exercises: [{ exerciseId: e._id as never, targets }], rounds: GOAL_SETS[goal], restBetweenSec: d.restBetweenSec, restAfterRoundSec: d.restAfterRoundSec }
  })
  return { blocks, targets, rested }
}

/** A small seeded random (mulberry32), so a shuffle can be repeated. */
export function seeded(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type ClimbInput<E extends Ex> = Pick<GenerateInput<E>, 'exercises' | 'goal' | 'injured' | 'last' | 'now' | 'count'>

/**
 * A climbing gym session from CLIMB_PLAN: up to `count` blocks in the plan's order, each from the first exercise
 * a slot names that's in the library and clear of injuries, no exercise twice in a row. Rules, no AI, like
 * `generate`; the result is an ordinary workout.
 */
export function generateClimbing<E extends Ex>({ exercises, goal, injured, last, now, count }: ClimbInput<E>): { blocks: Block[]; skipped: string[] } {
  const byName = new Map(exercises.map(e => [e.name.toLowerCase(), e]))
  const ok = (e: E) => ![...e.primaryMuscles, ...e.secondaryMuscles].some(m => injured.includes(m))
  const blocks: Block[] = []
  const skipped: string[] = []
  let prev: string | undefined
  for (const slot of CLIMB_PLAN[goal]) {
    if (blocks.length >= count) break
    const e = slot.names.map(n => byName.get(n.toLowerCase())).find((x): x is E => !!x && ok(x) && x._id !== prev)
    if (!e) { skipped.push(slot.names[0]); continue }
    const targets: Targets = { ...suggestTargets(e, goal, last[e._id], now), ...slot.targets }
    blocks.push({ ...slot.block, exercises: [{ exerciseId: e._id as never, targets }] })
    prev = e._id
  }
  return { blocks, skipped }
}
