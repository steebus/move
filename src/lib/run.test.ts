import { describe, expect, test } from 'vitest'
import { clock, intervalPlan, pace, parseClock, position } from './run'

describe('pace and clock', () => {
  test('pace per km as m:ss', () => expect(pace(5000, 1650)).toBe('5:30'))
  test('no pace without distance', () => expect(pace(0, 600)).toBe('–'))
  test('clock shows h:mm:ss only past an hour', () => {
    expect(clock(1530)).toBe('25:30')
    expect(clock(3723)).toBe('1:02:03')
  })
  test('parseClock reads mm:ss, h:mm:ss and plain minutes', () => {
    expect(parseClock('25:30')).toBe(1530)
    expect(parseClock('1:02:03')).toBe(3723)
    expect(parseClock('30')).toBe(1800)
    expect(parseClock('abc')).toBeNull()
    expect(parseClock('1:75')).toBeNull()
  })
})

describe('intervals', () => {
  const plan = intervalPlan({ warmupSec: 300, workSec: 60, restSec: 90, rounds: 3, cooldownSec: 120 })
  test('warm-up, work and rest per round with no rest after the last, then cool-down', () => {
    expect(plan.map(s => `${s.kind}:${s.sec}`)).toEqual(['warmup:300', 'work:60', 'rest:90', 'work:60', 'rest:90', 'work:60', 'cooldown:120'])
    expect(plan.map(s => s.round)).toEqual([0, 1, 1, 2, 2, 3, 0])
  })
  test('position finds the segment and time left at an elapsed time', () => {
    expect(position(plan, 0)).toEqual({ index: 0, left: 300, done: false })
    expect(position(plan, 330)).toEqual({ index: 1, left: 30, done: false })
    expect(position(plan, 10_000)).toMatchObject({ done: true })
  })
  test('zero-length warm-up and cool-down are dropped', () =>
    expect(intervalPlan({ warmupSec: 0, workSec: 30, restSec: 30, rounds: 1, cooldownSec: 0 }).map(s => s.kind)).toEqual(['work']))
})
