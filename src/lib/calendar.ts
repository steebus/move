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

/** A plan is done if a session that day used its workout, missed once its day has passed, otherwise planned. */
export function planStatus(plan: { date: string; workoutId: string }, sessions: { workoutId?: string; day: string }[], today: string): PlanStatus {
  if (sessions.some(s => s.day === plan.date && s.workoutId === plan.workoutId)) return 'done'
  return plan.date < today ? 'missed' : 'planned'
}

/** The sickness covering a day, if any: started on or before it and not yet over (resolved on or after it). */
export function sickOn<T extends { kind?: string; startedOn: string; resolvedOn?: string }>(rows: T[], day: string, today: string): T | undefined {
  return rows.find(r => r.kind === 'sickness' && r.startedOn <= day && day <= (r.resolvedOn ?? today))
}
