// Calendar maths, in the phone's local time. Days are 'YYYY-MM-DD' keys so they compare as strings.

const pad = (n: number) => String(n).padStart(2, '0')
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export type Cell = { key: string; day: number; inMonth: boolean }

/** The month as Monday-first weeks, padded with the days either side so every week has seven. */
export function monthGrid(year: number, month: number): Cell[][] {
  const first = new Date(year, month, 1)
  const start = new Date(year, month, 1 - ((first.getDay() + 6) % 7))
  const weeks: Cell[][] = []
  for (let d = start; d.getMonth() === month || weeks.length === 0 || d < first; ) {
    const week: Cell[] = []
    for (let i = 0; i < 7; i++) {
      week.push({ key: dayKey(d), day: d.getDate(), inMonth: d.getMonth() === month })
      d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)
    }
    weeks.push(week)
  }
  return weeks
}

export type PlanStatus = 'done' | 'missed' | 'planned'

/**
 * A plan is done if a session that day used its workout (or, for a planned climbing session, was any climb), missed
 * once its day has passed, otherwise planned.
 */
export function planStatus(plan: { date: string; workoutId?: string; type?: 'climb' }, sessions: { workoutId?: string; type?: string; day: string }[], today: string): PlanStatus {
  if (sessions.some(s => s.day === plan.date && (plan.type === 'climb' ? s.type === 'climb' : s.workoutId === plan.workoutId))) return 'done'
  return plan.date < today ? 'missed' : 'planned'
}

/** The sickness covering a day, if any: started on or before it and not yet over (resolved on or after it). */
export function sickOn<T extends { kind?: string; startedOn: string; resolvedOn?: string }>(rows: T[], day: string, today: string): T | undefined {
  return rows.find(r => r.kind === 'sickness' && r.startedOn <= day && day <= (r.resolvedOn ?? today))
}

/** A day key and "hh:mm" as a local time in ms; NaN if either is malformed. Built from parts, not a date string. */
export function atLocal(day: string, time: string): number {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day)
  const t = /^(\d{1,2}):(\d{2})$/.exec(time.trim())
  if (!d || !t) return NaN
  const [y, mo, da, h, mi] = [d[1], d[2], d[3], t[1], t[2]].map(Number)
  if (mo < 1 || mo > 12 || da < 1 || da > 31 || h > 23 || mi > 59) return NaN
  return new Date(y, mo - 1, da, h, mi).getTime()
}
