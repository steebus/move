import { describe, expect, test } from 'vitest'
import { heatLevel, muscleSets, windowRange } from './heat'

describe('windowRange', () => {
  const sundayLate = new Date(2026, 11, 13, 23, 30)
  test('the week starts Monday 00:00 local', () =>
    expect(windowRange('week', sundayLate).from).toBe(new Date(2026, 11, 7, 0, 0).getTime()))
  test('a Sunday-night set counts in its own week', () => {
    const { from, to } = windowRange('week', sundayLate)
    const t = new Date(2026, 11, 13, 23, 30).getTime()
    expect(t >= from && t <= to).toBe(true)
  })
  test('next Monday midnight is outside it', () => {
    const { to } = windowRange('week', sundayLate)
    expect(new Date(2026, 11, 14, 0, 0).getTime() > to).toBe(true)
  })
  test('month spans 30 days as weeks', () => {
    const r = windowRange('month', sundayLate)
    expect(r.to - r.from).toBe(30 * 86_400_000)
    expect(r.weeks).toBeCloseTo(30 / 7)
  })
  test('recent is the last 72 hours', () => {
    const r = windowRange('recent', sundayLate)
    expect(r.to - r.from).toBe(72 * 3_600_000)
  })
})

test('primary muscles count 1, secondary 0.5', () => {
  const muscles = new Map([['bench', { primary: ['chest'], secondary: ['triceps', 'deltoids'] }]])
  const counts = muscleSets([{ exerciseId: 'bench', completedAt: 5 }, { exerciseId: 'bench', completedAt: 50 }], muscles, 0, 10)
  expect(counts).toEqual({ chest: 1, triceps: 0.5, deltoids: 0.5 })
})

describe('heatLevel', () => {
  test.each([[0, 'week', 0], [9.5, 'week', 1], [10, 'week', 2], [20, 'week', 2], [21, 'week', 3], [4, 'recent', 2], [3, 'recent', 1], [9, 'recent', 3]] as const)(
    '%s sets in %s → %s', (sets, w, level) => expect(heatLevel(sets, w)).toBe(level))
})
