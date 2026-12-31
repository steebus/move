// Times in a named time zone, for the MCP server: Convex runs in UTC, and an agent reads "18:00" better than ms.
const pad = (n: number) => String(n).padStart(2, '0')

/** Minutes the zone is ahead of UTC at that moment. Throws on an unknown zone. */
function offsetMin(at: number, zone: string): number {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
  }).formatToParts(at).map(x => [x.type, Number(x.value)]))
  return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - at) / 60_000)
}

/** "2026-12-30T18:02+10:00" */
export function toZoned(at: number, zone: string): string {
  const off = offsetMin(at, zone)
  return `${new Date(at + off * 60_000).toISOString().slice(0, 16)}${off < 0 ? '-' : '+'}${pad(Math.floor(Math.abs(off) / 60))}:${pad(Math.abs(off) % 60)}`
}

/** The date it is there: YYYY-MM-DD. */
export const zonedDay = (at: number, zone: string) => toZoned(at, zone).slice(0, 10)

export const isDay = (s: string) => /^\d{4}-\d\d-\d\d$/.test(s) && new Date(`${s}T00:00Z`).toJSON()?.slice(0, 10) === s

/** Reads a date ("2026-12-30" = its first moment) or date-time as local to the zone, unless it carries its own offset. */
export function fromZoned(s: string, zone: string): number {
  const full = isDay(s) ? `${s}T00:00` : s
  const own = /(Z|[+-]\d\d:?\d\d)$/.test(full)
  const at = /^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(full) ? Date.parse(own ? full : `${full}Z`) : NaN
  if (Number.isNaN(at)) throw new Error(`not a date or time: ${s}`)
  if (own) return at
  // The offset depends on the answer, so guess with the offset at the UTC reading, then settle it.
  return at - offsetMin(at - offsetMin(at, zone) * 60_000, zone) * 60_000
}

/** The day `n` days on. */
export const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)

/** The Monday of the day's week. */
export const mondayOf = (day: string) => addDays(day, -((new Date(`${day}T00:00Z`).getUTCDay() + 6) % 7))
