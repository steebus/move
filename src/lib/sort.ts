// Sorting lists of exercises and workouts by name, how recently, how often, or estimated 1RM.
export type SortKey = 'name' | 'recent' | 'times' | 'e1rm'
export type Sort = { key: SortKey; reverse: boolean }
export type Usage = { last?: number; times: number; e1rm?: number } // last done (ms), sessions it was in, best Epley 1RM

export const SORTS: [SortKey, string][] = [['name', 'A–Z'], ['recent', 'Days since'], ['times', 'Times done'], ['e1rm', '1RM']]
export const DEFAULT_SORT: Sort = { key: 'name', reverse: false }

// Each sort's name, running its natural way and reversed.
const WAYS: Record<SortKey, [string, string]> = {
  name: ['A–Z', 'Z–A'],
  recent: ['Longest ago', 'Most recent'],
  times: ['Most done', 'Least done'],
  e1rm: ['1RM high–low', '1RM low–high'],
}
export const sortLabel = (s: Sort) => WAYS[s.key][s.reverse ? 1 : 0]

/** Tapping the sort already on flips it; another starts in its natural direction. */
export const tapSort = (s: Sort, key: SortKey): Sort => (s.key === key ? { key, reverse: !s.reverse } : { key, reverse: false })

/**
 * Favourites stay on top; within each group: A–Z, longest since last done first (never done first of all), most
 * done first, or highest 1RM first. `reverse` flips the order. Items with no value for the key (no 1RM: not a
 * weighted exercise) always sit at the end, in name order.
 */
export function sortItems<T extends { _id: string; name: string; favourite?: boolean }>(list: T[], sort: Sort, usage: (id: string) => Usage | undefined, now: number): T[] {
  const value = (t: T): number | undefined => {
    const u = usage(t._id)
    if (sort.key === 'recent') return u?.last === undefined ? Infinity : now - u.last
    if (sort.key === 'times') return u?.times ?? 0
    if (sort.key === 'e1rm') return u?.e1rm
    return undefined
  }
  const dir = sort.reverse ? -1 : 1
  const cmp = (a: T, b: T) => {
    if (sort.key === 'name') return dir * a.name.localeCompare(b.name)
    const va = value(a), vb = value(b)
    if (va === undefined || vb === undefined) return va === vb ? a.name.localeCompare(b.name) : va === undefined ? 1 : -1
    return dir * (vb === va ? 0 : vb > va ? 1 : -1) || a.name.localeCompare(b.name)
  }
  return [...list].sort((a, b) => Number(!!b.favourite) - Number(!!a.favourite) || cmp(a, b))
}

/** "today", "1 day ago", "12 days ago", or "never". */
export function sinceLabel(last: number | undefined, now: number) {
  if (last === undefined) return 'never'
  const d = Math.floor((now - last) / 86_400_000)
  return d <= 0 ? 'today' : d === 1 ? '1 day ago' : `${d} days ago`
}

/** On every exercise card: "Last done 12 Dec · 5 times", with the year once it isn't this one. */
export function doneLabel(u: Usage | undefined, now: number) {
  if (u?.last === undefined) return 'Not done yet'
  const d = new Date(u.last)
  const year = d.getFullYear() === new Date(now).getFullYear() ? undefined : 'numeric' as const
  return `Last done ${d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year })} · ${u.times} ${u.times === 1 ? 'time' : 'times'}`
}

/** What a card says for the sort in use: the value the list is ordered by. */
export function usageLabel(key: SortKey, u: Usage | undefined, now: number): string | undefined {
  if (key === 'recent') return sinceLabel(u?.last, now)
  if (key === 'times') return `${u?.times ?? 0}×`
  if (key === 'e1rm') return u?.e1rm ? `1RM ~${Math.round(u.e1rm)} kg` : undefined
  return undefined
}

/** A workout's usage: its own sessions, and the best 1RM among its exercises. */
export const workoutUsage = (own: { last?: number; times: number } | undefined, exerciseIds: string[], ex: (id: string) => Usage | undefined): Usage => {
  const best = Math.max(0, ...exerciseIds.map(id => ex(id)?.e1rm ?? 0))
  return { last: own?.last, times: own?.times ?? 0, e1rm: best || undefined }
}
