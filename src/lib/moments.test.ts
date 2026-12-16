import { expect, test } from 'vitest'
import { highlights, lapBest, type Recap } from './moments'

const s = (v: object) => ({ toFailure: false, ...v })

test('lapBest calls out the set that beats every earlier set of the exercise this session', () => {
  expect(lapBest(s({ weight: 60, reps: 8 }), [s({ weight: 50, reps: 8 }), s({ weight: 55, reps: 8 })])).toBe('Heaviest set today')
  expect(lapBest(s({ weight: 50, reps: 10 }), [s({ weight: 50, reps: 8 })])).toBe('Most reps today')
  expect(lapBest(s({ seconds: 45 }), [s({ seconds: 30 })])).toBe('Longest hold today')
  expect(lapBest(s({ distance: 400, seconds: 80 }), [s({ distance: 400, seconds: 90 })])).toBe('Fastest today')
})

test('lapBest stays quiet for the first set, ties and weaker sets', () => {
  expect(lapBest(s({ weight: 60, reps: 8 }), [])).toBeNull()
  expect(lapBest(s({ weight: 60, reps: 8 }), [s({ weight: 60, reps: 8 })])).toBeNull()
  expect(lapBest(s({ weight: 40, reps: 12 }), [s({ weight: 60, reps: 8 })])).toBeNull()
})

const DAY = 86_400_000
const at = (d: number) => Date.UTC(2026, 11, d, 18)
const s2 = (o: Partial<Recap>): Recap => ({ startedAt: at(16), kind: 'workout', minutes: 40, volume: 0, sets: 10, tops: [], ...o })

test('highlights: longest of its kind this month, most weight this month, sessions this week', () => {
  const me = s2({ minutes: 70, volume: 5000, sets: 20 })
  const others = [s2({ startedAt: at(10), minutes: 60, volume: 4000, sets: 12 }), s2({ startedAt: at(15), minutes: 50, volume: 3000, sets: 15 })]
  expect(highlights(me, others)).toEqual(['Longest workout this month', 'Most weight moved this month', 'Most sets this month', '2nd workout this week'])
})

test('highlights: a top colour not reached for weeks, or never', () => {
  const me = s2({ kind: 'climb', tops: ['red', 'blue'] })
  const before = [s2({ kind: 'climb', startedAt: at(16) - 20 * DAY, tops: ['red'] }), s2({ kind: 'climb', startedAt: at(12), tops: ['blue'] })]
  expect(highlights(me, before)).toContain('First Red top in 2 weeks')
  expect(highlights(s2({ kind: 'climb', tops: ['orange'] }), before)).toContain('First Orange top ever')
  expect(highlights(me, [])).toEqual([])
})
