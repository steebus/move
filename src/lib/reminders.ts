// What to remind about on the phone, worked out fresh each time the app opens. Times are local.

type Plan = { _id: string; date: string; time?: string; workoutName: string; done: boolean }
type Goal = { kind: string; current: number; target: number; done: boolean }
export type Reminder = { id: string; at: number; title: string; body: string }

const at = (date: string, time = '08:00') => {
  const [y, m, d] = date.split('-').map(Number)
  const [h, min] = time.split(':').map(Number)
  return new Date(y, m - 1, d, h, min).getTime()
}

export function reminders(plans: Plan[], goals: Goal[], now: number): Reminder[] {
  const out: Reminder[] = plans
    .filter(p => !p.done && at(p.date, p.time) > now)
    .map(p => ({ id: `plan-${p._id}`, at: at(p.date, p.time), title: `${p.workoutName} today`, body: p.time ? `Planned for ${p.time}` : 'Planned for today' }))
  const today = new Date(now)
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1, 18, 0)
  const weekLasts = today.getDay() !== 0 // Sunday's tomorrow is a new week
  for (const g of goals) {
    if (g.kind !== 'habit' || g.done || !weekLasts) continue
    const left = g.target - g.current
    out.push({ id: 'goal-habit', at: tomorrow.getTime(), title: `${left} more ${left === 1 ? 'workout' : 'workouts'} this week`, body: `Goal: ${g.target} a week` })
  }
  return out
}
