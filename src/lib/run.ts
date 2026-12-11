// Runs: pace and time formatting, and the interval timer's plan. Pure, so the timer can work off a stored start.

const two = (n: number) => String(n).padStart(2, '0')

/** Seconds as m:ss, or h:mm:ss past an hour. */
export function clock(sec: number) {
  const s = Math.max(0, Math.round(sec))
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60)
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`
}

/** Minutes per km as m:ss. */
export const pace = (meters: number, sec: number) => (meters > 0 ? clock(sec / (meters / 1000)) : '–')

/** "25:30", "1:02:03" or plain minutes ("30") to seconds; null if it isn't a time. */
export function parseClock(text: string): number | null {
  const parts = text.trim().split(':')
  if (!parts.every(p => /^\d+$/.test(p)) || parts.length > 3) return null
  const n = parts.map(Number)
  if (n.length === 1) return n[0] * 60
  if (n.slice(1).some(x => x > 59)) return null
  return n.reduce((acc, x) => acc * 60 + x, 0)
}

export type Segment = { kind: 'warmup' | 'work' | 'rest' | 'cooldown'; sec: number; round: number }
export type IntervalSettings = { warmupSec: number; workSec: number; restSec: number; rounds: number; cooldownSec: number }

export function intervalPlan({ warmupSec, workSec, restSec, rounds, cooldownSec }: IntervalSettings): Segment[] {
  const out: Segment[] = []
  if (warmupSec > 0) out.push({ kind: 'warmup', sec: warmupSec, round: 0 })
  for (let r = 1; r <= rounds; r++) {
    out.push({ kind: 'work', sec: workSec, round: r })
    if (r < rounds && restSec > 0) out.push({ kind: 'rest', sec: restSec, round: r })
  }
  if (cooldownSec > 0) out.push({ kind: 'cooldown', sec: cooldownSec, round: 0 })
  return out
}

/** Where the timer is `elapsed` seconds after it started. */
export function position(plan: Segment[], elapsed: number): { index: number; left: number; done: boolean } {
  let t = 0
  for (let i = 0; i < plan.length; i++) {
    t += plan[i].sec
    if (elapsed < t) return { index: i, left: t - elapsed, done: false }
  }
  return { index: plan.length - 1, left: 0, done: true }
}
