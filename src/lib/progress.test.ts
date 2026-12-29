import { expect, test } from 'vitest'
import { progress, repWeights } from './progress'

const set = (sessionId: string, startedAt: number, v: { reps?: number; weight?: number; seconds?: number }) =>
  ({ sessionId, startedAt, toFailure: false, completedAt: startedAt, ...v })

test('weighted lifts plot the best estimated 1RM per session, oldest first', () => {
  const p = progress([set('b', 200, { reps: 5, weight: 100 }), set('a', 100, { reps: 10, weight: 60 }), set('a', 100, { reps: 1, weight: 85 })])
  expect(p.metric).toBe('e1rm')
  expect(p.points.map(x => [x.at, Math.round(x.value)])).toEqual([[100, 85], [200, 117]])
})

test('bodyweight work plots most reps; timed work plots longest hold', () => {
  expect(progress([set('a', 1, { reps: 12 }), set('a', 1, { reps: 15 })])).toMatchObject({ metric: 'reps', points: [{ value: 15 }] })
  expect(progress([set('a', 1, { seconds: 45 })])).toMatchObject({ metric: 'seconds', points: [{ value: 45 }] })
})

test('nothing logged gives no points', () => expect(progress([]).points).toEqual([]))

test('a chosen measure: the working weight is the heaviest per session', () =>
  expect(progress([set('a', 100, { reps: 10, weight: 60 }), set('a', 100, { reps: 1, weight: 85 })], 'weight')).toEqual({ metric: 'weight', points: [{ at: 100, value: 85 }] }))

test('reps against weight: repeats are counted, the latest session marked, unweighted sets left out', () =>
  expect(repWeights([set('b', 200, { reps: 5, weight: 60 }), set('a', 100, { reps: 5, weight: 60 }), set('a', 100, { reps: 8, weight: 50 }), set('c', 300, { reps: 20 })])).toEqual([
    { reps: 5, weight: 60, count: 2, last: 200, latest: true },
    { reps: 8, weight: 50, count: 1, last: 100, latest: false },
  ]))
