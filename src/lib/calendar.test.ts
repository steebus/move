import { describe, expect, test } from 'vitest'
import { atLocal, dayKey, monthGrid, planStatus, sickOn } from './calendar'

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
  test('a planned climbing session is done by any climb that day', () => {
    const climb = { date: '2026-12-10', type: 'climb' as const }
    expect(planStatus(climb, [{ type: 'climb', day: '2026-12-10' }], '2026-12-11')).toBe('done')
    expect(planStatus(climb, [{ type: 'strength', day: '2026-12-10' }], '2026-12-11')).toBe('missed')
  })
})

describe('sickOn', () => {
  const rows = [{ kind: 'sickness', startedOn: '2026-12-03', resolvedOn: '2026-12-05' }, { kind: 'sickness', startedOn: '2026-12-10' }, { kind: 'injury', startedOn: '2026-12-01' }]
  test('inside a resolved sickness, inclusive', () => expect(sickOn(rows, '2026-12-05', '2026-12-15')).toBe(rows[0]))
  test('an open sickness runs to today, not past it', () => {
    expect(sickOn(rows, '2026-12-15', '2026-12-15')).toBe(rows[1])
    expect(sickOn(rows, '2026-12-16', '2026-12-15')).toBeUndefined()
  })
  test('injuries are not sickness', () => expect(sickOn(rows, '2026-12-01', '2026-12-15')).toBeUndefined())
})

test('atLocal reads a day and hh:mm as local time, and rejects bad input', () => {
  expect(atLocal('2026-12-16', '07:05')).toBe(new Date(2026, 11, 16, 7, 5).getTime())
  expect(atLocal('2026-12-16', '7:05')).toBe(new Date(2026, 11, 16, 7, 5).getTime())
  expect([atLocal('2026-13-01', '07:00'), atLocal('2026-12-16', '25:00'), atLocal('16/12/2026', '07:00')].every(Number.isNaN)).toBe(true)
})
