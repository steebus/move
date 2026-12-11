import { describe, expect, test } from 'vitest'
import { dayKey, monthGrid, planStatus } from './calendar'

describe('dayKey', () => {
  test('local date as YYYY-MM-DD', () => expect(dayKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05'))
})

describe('monthGrid', () => {
  test('weeks start Monday and pad with neighbouring days', () => {
    const g = monthGrid(2026, 11) // December 2026 starts on a Tuesday
    expect(g[0][0]).toEqual({ key: '2026-11-30', day: 30, inMonth: false })
    expect(g[0][1]).toEqual({ key: '2026-12-01', day: 1, inMonth: true })
    expect(g.every(w => w.length === 7)).toBe(true)
    expect(g.at(-1)!.at(-1)!.key).toBe('2027-01-03')
  })
})

describe('planStatus', () => {
  const plan = { date: '2026-12-10', workoutId: 'w1' }
  test('done when a session that day used the workout', () =>
    expect(planStatus(plan, [{ workoutId: 'w1', day: '2026-12-10' }], '2026-12-11')).toBe('done'))
  test('missed when the day has passed without it', () =>
    expect(planStatus(plan, [{ workoutId: 'w2', day: '2026-12-10' }], '2026-12-11')).toBe('missed'))
  test('planned on the day itself and after', () => {
    expect(planStatus(plan, [], '2026-12-10')).toBe('planned')
    expect(planStatus(plan, [], '2026-12-01')).toBe('planned')
  })
})
