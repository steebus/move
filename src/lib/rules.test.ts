import { describe, expect, test } from 'vitest'
import { bests, epley, goalDefaults, type LoggedSet, newBests, nextWeight, prefill, suggest } from './rules'
import { nextTargets } from './program'
import { SIX_REPS } from './rules.constants'

const s = (v: Partial<LoggedSet>): LoggedSet => ({ toFailure: false, completedAt: 0, sessionId: 'a', ...v })

describe('epley', () => {
  test('estimates a 1RM from a set of 5', () => expect(epley(100, 5)).toBeCloseTo(116.67, 2))
  test('a single is the 1RM', () => expect(epley(100, 1)).toBe(100))
  test('no weight gives no estimate', () => expect(epley(0, 10)).toBeNull())
})

test('hypertrophy defaults', () =>
  expect(goalDefaults('hypertrophy')).toEqual({ reps: { kind: 'range', min: 6, max: 12 }, restBetweenSec: 30, restAfterRoundSec: 90 }))
test('no goal sets no rep target', () => expect(goalDefaults(null)).toEqual({ restBetweenSec: 60, restAfterRoundSec: 90 }))

describe('suggest', () => {
  const range = (min: number, max: number) => ({ kind: 'range' as const, min, max })
  test('adds upper-body weight when the top of the range was hit', () =>
    expect(suggest([s({ reps: 12, weight: 20 }), s({ reps: 12, weight: 20 }), s({ reps: 12, weight: 20 })], range(8, 12), 'push'))
      .toEqual({ weight: 22.5, reps: 8 }))
  test('repeats the last set when the range was missed', () =>
    expect(suggest([s({ reps: 12, weight: 20 }), s({ reps: 12, weight: 20 }), s({ reps: 10, weight: 20 })], range(8, 12), 'push'))
      .toEqual({ weight: 20, reps: 10 }))
  test('adds more for lower-body patterns', () =>
    expect(suggest([s({ reps: 6, weight: 100 }), s({ reps: 6, weight: 100 }), s({ reps: 6, weight: 100 })], range(3, 6), 'squat'))
      .toEqual({ weight: 105, reps: 4 })) // 3 would bring the weight back down
  test('falls back to the target with no history', () =>
    expect(suggest([], { kind: 'value', value: 10 }, 'push')).toEqual({ reps: 10 }))
})

describe('working to 6 reps', () => {
  const strength = { kind: 'range' as const, min: 3, max: 6 }
  const at = (...reps: number[]) => reps.map(r => s({ reps: r, weight: 60 }))
  test.each([[8, 62.5], [6, 62.5], [5, 60], [4, 60], [3, 57.5], [1, 57.5]])('%i reps at 60 kg → %d kg, on the page and in a workout', (reps, weight) => {
    expect(nextWeight(at(reps), SIX_REPS, 'push')?.weight).toBe(weight)
    expect(prefill(['reps', 'weight'], { reps: strength }, at(reps), undefined, 'push').weight).toBe(weight)
    expect(prefill(['reps', 'weight'], { reps: { kind: 'value', value: 6 } }, at(reps), undefined, 'push').weight).toBe(weight)
    expect(nextTargets({ _id: 'x', name: 'X', tracks: ['reps', 'weight'], pattern: 'push', equipment: '' }, { reps: strength }, at(reps), 'strength', 0).targets.weight).toEqual({ kind: 'value', value: weight })
  })
  test('the set with the fewest reps decides', () => {
    expect(nextWeight(at(8, 6, 5), SIX_REPS, 'push')?.change).toBe('same')
    expect(nextWeight(at(6, 5, 3), SIX_REPS, 'push')?.change).toBe('down')
  })
  test('warm-ups are ignored', () => expect(nextWeight([s({ reps: 3, weight: 40 }), ...at(6)], SIX_REPS, 'push')?.weight).toBe(62.5))
  test('never comes down to nothing', () => expect(nextWeight([s({ reps: 2, weight: 5 })], SIX_REPS, 'squat')?.weight).toBe(5))
  test('no weight or reps logged', () => {
    expect(nextWeight([s({ reps: 10 })], SIX_REPS, 'push')).toBeUndefined()
    expect(nextWeight([s({ weight: 60 })], SIX_REPS, 'push')).toEqual({ weight: 60, change: 'same', from: 60 })
  })
  test('other ranges come down below their own bottom; other fixed numbers repeat', () => {
    expect(suggest(at(7), { kind: 'range', min: 8, max: 12 }, 'push')).toEqual({ weight: 57.5, reps: 8 })
    expect(suggest(at(10), { kind: 'value', value: 10 }, 'push')).toEqual({ weight: 60, reps: 10 })
  })
})

describe('bests', () => {
  test('takes the best of each value and the best e1RM', () =>
    expect(bests([s({ reps: 5, weight: 100 }), s({ reps: 10, weight: 80 }), s({ seconds: 60 }), s({ distance: 40, weight: 24 })]))
      .toEqual({ weight: 100, reps: 10, seconds: 60, distance: 40, e1rm: epley(100, 5)! }))
  test('bodyweight sets give no e1RM', () => expect(bests([s({ reps: 20 })])).toEqual({ reps: 20 }))
  test('newBests lists only what improved', () =>
    expect(newBests([s({ reps: 5, weight: 105 })], [s({ reps: 8, weight: 100 })])).toEqual(['weight']))
})

describe('prefill', () => {
  const range = { kind: 'range' as const, min: 8, max: 12 }
  test('the latest set in this session wins over last session', () =>
    expect(prefill(['reps', 'weight'], { reps: range }, [s({ reps: 12, weight: 20 })], { reps: 9, weight: 25 }, 'push'))
      .toEqual({ reps: 9, weight: 25, toFailure: false }))
  test('falls back to the progression suggestion', () =>
    expect(prefill(['reps', 'weight'], { reps: range }, [s({ reps: 12, weight: 20 })], undefined, 'push'))
      .toEqual({ reps: 8, weight: 22.5, toFailure: false }))
  test('only fills tracked values, and marks failure targets', () =>
    expect(prefill(['time'], { time: { kind: 'failure' } }, [s({ seconds: 60 })], undefined, 'core'))
      .toEqual({ seconds: 60, toFailure: true }))
})

describe('prefill in a program', () => {
  const target = (value: number) => ({ reps: { kind: 'range' as const, min: 6, max: 12 }, weight: { kind: 'value' as const, value } })
  const last: LoggedSet[] = [{ reps: 12, weight: 60, toFailure: false, completedAt: 1, sessionId: 's' }]
  test('a new weight starts at the bottom of the range, even one below last time (a deload)', () => {
    expect(prefill(['reps', 'weight'], target(55), last, undefined, 'push', true)).toMatchObject({ weight: 55, reps: 6 })
  })
  test('the same weight keeps the reps', () => expect(prefill(['reps', 'weight'], target(60), last, undefined, 'push', true)).toMatchObject({ weight: 60, reps: 12 }))
  test('what you just did still wins', () => expect(prefill(['reps', 'weight'], target(55), last, { weight: 50, reps: 9 }, 'push', true)).toMatchObject({ weight: 50, reps: 9 }))
})
