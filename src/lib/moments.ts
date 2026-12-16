import { COLOURS } from './climb'
import type { SetValues } from './rules'

const COLOUR_KEYS: string[] = COLOURS.map(c => c.key)

const max = (xs: (number | undefined)[]) => Math.max(-Infinity, ...xs.map(x => x ?? -Infinity))

/**
 * A "best lap" call-out: the set just done beats every earlier set of the same exercise this session. Heavier wins
 * first; more reps only count at the same or a heavier weight; a timed distance counts when it was quicker.
 */
export function lapBest(v: SetValues, earlier: SetValues[]): string | null {
  if (!earlier.length) return null
  if (v.distance && v.seconds) {
    const same = earlier.filter(e => e.distance === v.distance && e.seconds)
    return same.length && v.seconds < Math.min(...same.map(e => e.seconds!)) ? 'Fastest today' : null
  }
  if (v.weight && v.weight > max(earlier.map(e => e.weight))) return 'Heaviest set today'
  if (v.reps && v.reps > max(earlier.map(e => e.reps)) && (v.weight ?? 0) >= max(earlier.map(e => e.weight ?? 0))) return 'Most reps today'
  if (v.seconds && !v.reps && v.seconds > max(earlier.map(e => e.seconds))) return 'Longest hold today'
  return null
}

/** One finished activity, as much as the end-of-activity highlights need. */
export type Recap = { startedAt: number; kind: string; minutes: number; volume: number; sets: number; tops: string[] }

const NOUN: Record<string, string> = { climb: 'climbing session', run: 'run' }
const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`
const monthOf = (t: number) => { const d = new Date(t); return d.getFullYear() * 12 + d.getMonth() }
const weekOf = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime() }

/**
 * Small, true things worth saying when an activity ends: records against this month's activities of the same kind,
 * a climbing colour not topped for a while, and how many of these this week. `earlier` is every finished activity
 * before this one, of any kind.
 */
export function highlights(me: Recap, earlier: Recap[]): string[] {
  const noun = NOUN[me.kind] ?? 'workout'
  const same = earlier.filter(e => e.kind === me.kind && e.startedAt < me.startedAt)
  const month = same.filter(e => monthOf(e.startedAt) === monthOf(me.startedAt))
  const out: string[] = []
  const record = (k: 'minutes' | 'volume' | 'sets', text: string) => {
    if (month.length && me[k] > 0 && me[k] > Math.max(...month.map(e => e[k]))) out.push(text)
  }
  record('minutes', `Longest ${noun} this month`)
  record('volume', 'Most weight moved this month')
  record('sets', 'Most sets this month')

  const hardest = [...me.tops].sort((a, b) => COLOUR_KEYS.indexOf(b) - COLOUR_KEYS.indexOf(a))[0]
  if (hardest && same.length) {
    const last = Math.max(-Infinity, ...same.filter(e => e.tops.includes(hardest)).map(e => e.startedAt))
    const label = hardest[0].toUpperCase() + hardest.slice(1)
    const weeks = Math.floor((me.startedAt - last) / (7 * 86_400_000))
    if (last === -Infinity) out.push(`First ${label} top ever`)
    else if (weeks >= 2) out.push(`First ${label} top in ${weeks} weeks`)
  }

  const week = same.filter(e => weekOf(e.startedAt) === weekOf(me.startedAt)).length + 1
  if (week >= 2) out.push(`${ordinal(week)} ${noun} this week`)
  return out
}
