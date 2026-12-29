import type { Pattern, Track } from '../../convex/schema'
import { decay, type Last } from './load'
import { isLowerBody } from './muscles'
import { epley } from './rules'
import { HELD, INCREMENT_KG, KIN, SIX_REPS, TRUST } from './rules.constants'

type Ex = { _id: string; name: string; equipment: string; tracks: Track[]; primaryMuscles: string[]; pattern: Pattern; type: string }
export type Guess = { e1rm: number; weight: number; trust: number; label: 'High' | 'Medium' | 'Low'; from: string[] }

const clean = (s: string) => s.trim().toLowerCase()
const lifts = (e: Ex) => e.tracks.includes('reps') && e.tracks.includes('weight') && !/body ?weight/i.test(e.equipment)
const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every(x => b.includes(x))

/** How to get from a 1RM on `from` to one on `to`, and how alike they are. undefined = not alike enough to say. */
function link(to: Ex, from: Ex): { ratio: number; trust: number } | undefined {
  const a = KIN[clean(to.name)], b = KIN[clean(from.name)]
  const stack = [to, from].some(e => /machine|cable/i.test(e.equipment)) ? TRUST.stack : 1
  if (a && b) return a.family === b.family ? { ratio: a.ratio / b.ratio, trust: (a.group === b.group ? TRUST.group : TRUST.family) * stack } : undefined
  if (to.pattern !== from.pattern || to.type !== from.type || !sameSet(to.primaryMuscles, from.primaryMuscles)) return undefined
  const x = clean(to.equipment), y = clean(from.equipment)
  const ratio = x === y ? 1 : HELD[x] / HELD[y]
  return Number.isFinite(ratio) ? { ratio, trust: TRUST.muscles * stack } : undefined
}

/**
 * A guess at the 1RM and 6-rep weight of a lift with nothing logged, from your last session on each lift like it.
 * The closer matches count for more. Time off lowers both the guess and how far to trust it.
 */
export function guessFrom(ex: Ex, library: readonly Ex[], last: Record<string, Last>, now: number): Guess | undefined {
  if (!lifts(ex)) return undefined
  const found = library.flatMap(e => {
    const l = last[e._id]
    const max = l && epley(l.weight ?? 0, l.reps ?? 0)
    const k = e._id !== ex._id && max && lifts(e) ? link(ex, e) : undefined
    if (!l || !max || !k) return []
    const d = decay(now - l.at)
    return [{ name: e.name, e1rm: max * k.ratio * d, trust: k.trust * d * (l.reps! > 10 ? TRUST.highReps : 1) }]
  }).sort((a, b) => b.trust - a.trust || a.name.localeCompare(b.name)).slice(0, 3)
  if (!found.length) return undefined
  const share = found.reduce((n, f) => n + f.trust ** 2, 0)
  const e1rm = found.reduce((n, f) => n + f.e1rm * f.trust ** 2, 0) / share
  const all = found.map(f => f.e1rm)
  const trust = found[0].trust * (Math.max(...all) > Math.min(...all) * 1.25 ? TRUST.disagree : 1)
  const step = INCREMENT_KG[isLowerBody(ex.pattern) ? 'lower' : 'upper']
  // Epley backwards, down to a weight you can load, and never nothing.
  const weight = Math.max(step, Math.floor(e1rm / epley(1, SIX_REPS.max)! / step) * step)
  return { e1rm, weight, trust, label: trust >= TRUST.high ? 'High' : trust >= TRUST.medium ? 'Medium' : 'Low', from: found.map(f => f.name) }
}
