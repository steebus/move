import type { Block, Goal, Targets } from '../../convex/schema'
import { isLowerBody, MUSCLES } from './muscles'
import { goalDefaults } from './rules'
import { GOAL_SETS, GOALS, INCREMENT_KG, WEEKLY_SETS } from './rules.constants'

type Ex = { _id: string; name: string; primaryMuscles: string[]; secondaryMuscles: string[]; type: string; pattern: string; tracks: string[] }
export type GenerateInput<E extends Ex> = {
  exercises: E[]
  goal: Exclude<Goal, null>
  areas: string[] | 'undertrained'
  recent: Record<string, number> // sets per muscle in the last 48 h
  week: Record<string, number> // sets per muscle this week
  injured: string[] // current injury areas
  e1rm: Record<string, number> // best estimated 1RM per exercise id
  count: number // how many exercises
}

/**
 * Rules, no AI (spec phase 6). Picks exercises for the target muscles in turn, compounds first and a new movement
 * pattern where it can, skipping muscles trained in the last 48 h and anything that loads an injury. Sets, reps,
 * rest and load come from the goal table. The result is an ordinary list of blocks the editor can change.
 */
export function generate<E extends Ex>(input: GenerateInput<E>): { blocks: Block[]; targets: string[]; rested: string[] } {
  const { exercises, goal, recent, week, injured, e1rm, count } = input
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
      const next = pool.filter(e => e.primaryMuscles.includes(m) && !picked.includes(e))
        .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name))[0]
      if (!next) continue
      picked.push(next); patterns.add(next.pattern); added = true
    }
  }
  picked.sort((a, b) => (a.type === 'compound' ? 0 : 1) - (b.type === 'compound' ? 0 : 1))

  const d = goalDefaults(goal)
  const [lo, hi] = GOALS[goal].loadPct
  const blocks: Block[] = picked.map(e => {
    const targets: Targets = {}
    if (e.tracks.includes('reps') && d.reps) targets.reps = d.reps
    const max = e1rm[e._id]
    if (e.tracks.includes('weight') && max && hi > 0) {
      const step = isLowerBody(e.pattern as never) ? INCREMENT_KG.lower : INCREMENT_KG.upper
      const kg = Math.floor((max * (lo + hi)) / 2 / step) * step
      if (kg > 0) targets.weight = { kind: 'value', value: kg }
    }
    return { kind: 'standard', exercises: [{ exerciseId: e._id as never, targets }], rounds: GOAL_SETS[goal], restBetweenSec: d.restBetweenSec, restAfterRoundSec: d.restAfterRoundSec }
  })
  return { blocks, targets, rested }
}
