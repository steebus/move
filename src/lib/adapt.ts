import type { ProgramChange, ProgramOption, Target } from '../../convex/schema'
import { exerciseKind } from './activity'
import { MUSCLE_LABELS, type Muscle } from './muscles'
import { type Ex as PlanEx, nextFreshWeek, type ProgramGoal, slotAt, weeksSinceDeload } from './program'
import { METRIC_LABEL, progress } from './progress'
import { goalDefaults } from './rules'
import { ADAPT, DELOAD_EVERY, GOALS, WEEKLY_SETS } from './rules.constants'

type Ex = PlanEx & { primaryMuscles: string[]; secondaryMuscles: string[]; type: string; favourite?: boolean }
type S = { sessionId: string; startedAt: number; reps?: number; weight?: number; seconds?: number; distance?: number }
export type Suggestion = { key: string; title: string; why: string; options: { label: string; change: ProgramOption }[] }

export type AdaptInput = {
  goal: ProgramGoal
  weeks: number; days: number; position: number
  deloads: readonly number[]
  changes: readonly ProgramChange[]
  quiet: readonly { key: string; until: number }[]
  lifts: { ex: Ex; sets: S[] }[] // the program's exercises as they stand (after swaps), deload sessions left out
  weekly: Record<string, number>[] // hard sets per muscle, newest first: the last 7 days, the 7 before…
  feelings: number[] // how recent program sessions felt, 1–5, newest first
  spare: Ex[] // library exercises that could be swapped in: not in the program, clear of injuries
  now: number
}

const name = (m: string) => MUSCLE_LABELS[m as Muscle] ?? m
const list = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`)
const round = (n: number) => Math.round(n * 10) / 10
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length

export type Trend = { state: 'new' | 'moving' | 'stalled' | 'slipping'; before?: number; recent?: number; unit?: string }

/** The last few sessions on an exercise against the few before: is its best still going up? */
export function trend(sets: S[]): Trend {
  const { metric, points } = progress(sets)
  const n = ADAPT.sessions
  if (points.length <= n) return { state: 'new' }
  const recent = points.slice(-n).map(p => p.value)
  const before = Math.max(...points.slice(-2 * n, -n).map(p => p.value))
  const best = Math.max(...recent)
  const out = { before: round(before), recent: round(best), unit: METRIC_LABEL[metric][1] }
  // Going backwards takes two sessions running, so one bad day isn't a trend.
  if (recent.slice(-2).every(v => v <= before * (1 - ADAPT.slip))) return { ...out, recent: round(Math.max(...recent.slice(-2))), state: 'slipping' }
  return { ...out, state: best <= before * (1 + ADAPT.gain) ? 'stalled' : 'moving' }
}

/** The closest stand-in: same movement, most of the same muscles, a favourite if there's a tie. */
export function standIn(ex: Ex, spare: readonly Ex[]): Ex | undefined {
  const shared = (e: Ex) => e.primaryMuscles.filter(m => ex.primaryMuscles.includes(m)).length
  return spare
    .filter(e => e._id !== ex._id && e.pattern === ex.pattern && shared(e) > 0 && exerciseKind(e) === exerciseKind(ex))
    .sort((a, b) => shared(b) - shared(a) || Number(b.type === ex.type) - Number(a.type === ex.type) || Number(!!b.favourite) - Number(!!a.favourite) || a.name.localeCompare(b.name))[0]
}

/** The rep range next door, for shaking a stalled lift loose. */
const otherReps = (goal: ProgramGoal, current?: Target): Target => {
  const next = goal === 'hypertrophy' ? GOALS.strength.reps : goal === 'strength' ? GOALS.hypertrophy.reps : GOALS.hypertrophy.reps
  const own = goalDefaults(goal).reps!
  return current?.kind === 'range' && current.min === next.min && current.max === next.max ? own : { kind: 'range', ...next }
}

/**
 * What the program should change, from what you've logged: a muscle doing too much, lifts or whole muscles that have
 * stopped moving, or a deload that's due. Nothing here changes anything; each suggestion says why and offers ways out.
 */
export function suggestions(i: AdaptInput): Suggestion[] {
  const { week } = slotAt(i.position, i.days)
  if (i.position >= i.weeks * i.days || i.deloads.includes(week)) return [] // let a deload do its work first
  const fresh = nextFreshWeek(i.position, i.days)
  const deloadSoon = i.deloads.some(d => d === fresh || d === week + 1)
  const deload = deloadSoon || fresh > i.weeks ? [] : [{ label: fresh === week ? 'Deload this week' : 'Deload next week', change: { kind: 'deload' as const } }]
  const out: Suggestion[] = []

  // Only sessions since a lift was last changed count, so a fix gets a fair try before it's judged.
  const lifts = i.lifts.filter(l => exerciseKind(l.ex) === 'workout').map(l => {
    const since = Math.max(0, ...i.changes.filter(c => c.kind === 'swap' ? c.to === l.ex._id : c.kind === 'sets' ? c.exerciseIds.includes(l.ex._id as never) : c.exerciseId === l.ex._id).map(c => c.at))
    const sets = l.sets.filter(s => s.startedAt >= since)
    return { ...l, sets, trend: trend(sets) }
  })
  const flat = lifts.filter(l => l.trend.state === 'stalled' || l.trend.state === 'slipping')

  // Overloaded: over the weekly ceiling, week after week.
  const muscles = Object.keys(i.weekly[0] ?? {})
  const over = muscles.filter(m => i.weekly.length >= ADAPT.heavyWeeks && i.weekly.slice(0, ADAPT.heavyWeeks).every(w => (w[m] ?? 0) > WEEKLY_SETS.max))
  for (const m of over) {
    const hitting = lifts.filter(l => l.ex.primaryMuscles.includes(m))
    const stalled = flat.filter(l => l.ex.primaryMuscles.includes(m))
    const options = [
      ...(hitting.length ? [{ label: 'Take a set off each', change: { kind: 'sets' as const, exerciseIds: hitting.map(l => l.ex._id as never), delta: -1 } }] : []),
      ...deload,
    ]
    if (options.length) out.push({
      key: `overload:${m}`, title: `${name(m)}: too much, week after week`,
      why: `${i.weekly.slice(0, ADAPT.heavyWeeks).map(w => round(w[m])).reverse().join(' then ')} hard sets in the last ${ADAPT.heavyWeeks} weeks, over the ${WEEKLY_SETS.max} it can use${stalled.length ? `, and ${list(stalled.map(l => l.ex.name))} ${stalled.length === 1 ? 'has' : 'have'} stopped improving` : ''}.`,
      options,
    })
  }

  // Run down: how sessions feel, several lifts going backwards, or simply a long time since the last deload.
  const slipping = lifts.filter(l => l.trend.state === 'slipping')
  const feelings = i.feelings.slice(0, ADAPT.sessions)
  const low = feelings.length === ADAPT.sessions && mean(feelings) <= ADAPT.lowFeeling
  const hard = weeksSinceDeload(week, i.deloads) - 1 // full weeks done
  const overdue = hard >= DELOAD_EVERY[i.goal]
  const reasons = [
    low && `your last ${ADAPT.sessions} sessions felt rough`,
    slipping.length >= 2 && `${list(slipping.map(l => l.ex.name))} are going backwards`,
    overdue && `it's been ${hard} weeks without a lighter one`,
  ].filter((r): r is string => !!r)
  if (reasons.length && deload.length) {
    const why = list(reasons)
    out.push({ key: 'deload', title: 'Time for a deload', why: `${why[0].toUpperCase()}${why.slice(1)}. A week at half the sets lets it catch up.`, options: deload })
  }

  // Stalled: two or more lifts for the same muscle make it the muscle's problem, else it's the lift's.
  const told = new Set<string>()
  for (const m of new Set(flat.flatMap(l => l.ex.primaryMuscles))) {
    const mine = flat.filter(l => l.ex.primaryMuscles.includes(m) && !told.has(l.ex._id))
    if (mine.length < 2 || over.includes(m)) continue
    const sets = i.weekly[0]?.[m] ?? 0
    const under = sets < WEEKLY_SETS.min
    const all = lifts.filter(l => l.ex.primaryMuscles.includes(m)).map(l => l.ex._id as never)
    const more = { label: 'Add a set to each', change: { kind: 'sets' as const, exerciseIds: all, delta: 1 } }
    const options = under ? [more, ...deload] : [...deload, ...(sets < WEEKLY_SETS.max ? [more] : [])]
    if (!options.length) continue
    mine.forEach(l => told.add(l.ex._id))
    out.push({
      key: `muscle:${m}`, title: `${name(m)} has plateaued`,
      why: `${list(mine.map(l => l.ex.name))} haven't improved in ${ADAPT.sessions} sessions. ${under ? `It had ${round(sets)} hard sets this week; ${WEEKLY_SETS.min} to ${WEEKLY_SETS.max} is what grows it.` : `It's getting enough sets (${round(sets)} this week), so it likely needs rest.`}`,
      options,
    })
  }
  for (const l of flat) {
    if (told.has(l.ex._id)) continue
    const { ex, trend: t } = l
    const work = Math.max(0, ...l.sets.filter(s => s.sessionId === l.sets.reduce((a, b) => (b.startedAt > a.startedAt ? b : a)).sessionId).map(s => s.weight ?? 0))
    const lighter = Math.round((work * ADAPT.reset) / 2.5) * 2.5
    const reps = i.changes.findLast(c => c.kind === 'reps' && c.exerciseId === ex._id)
    const swap = standIn(ex, i.spare)
    const range = otherReps(i.goal, reps?.kind === 'reps' ? reps.reps : undefined)
    const options = [
      ...(lighter > 0 && lighter < work ? [{ label: `Drop to ${lighter} kg and rebuild`, change: { kind: 'reset' as const, exerciseId: ex._id as never, weight: lighter } }] : []),
      ...(ex.tracks.includes('reps') && ex.tracks.includes('weight') && range.kind === 'range' ? [{ label: `Try ${range.min}–${range.max} reps`, change: { kind: 'reps' as const, exerciseId: ex._id as never, reps: range } }] : []),
      ...(swap ? [{ label: `Swap for ${swap.name}`, change: { kind: 'swap' as const, exerciseId: ex._id as never, to: swap._id as never } }] : []),
    ]
    if (!options.length) continue
    const unit = t.unit ? ` ${t.unit}` : ''
    out.push({
      key: `lift:${ex._id}`, title: t.state === 'slipping' ? `${ex.name} is going backwards` : `${ex.name} has plateaued`,
      why: `Best of the last few sessions: ${t.recent}${unit}. Before that: ${t.before}${unit}${ex.tracks.includes('weight') && t.unit === 'kg' ? ' (estimated 1RM)' : ''}.`,
      options,
    })
  }
  const quiet = new Set(i.quiet.filter(q => q.until > i.now).map(q => q.key))
  return out.filter(s => !quiet.has(s.key))
}
