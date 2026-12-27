import { describe, expect, test } from 'vitest'
import { type AdaptInput, suggestions, trend } from './adapt'

const DAY = 86_400_000
const NOW = 1_000 * DAY
const ex = (id: string, primary: string[], over = {}) => ({
  _id: id, name: id, tracks: ['reps', 'weight'] as ('reps' | 'weight')[], pattern: 'push' as const, equipment: 'Barbell', type: 'compound', primaryMuscles: primary, secondaryMuscles: [], ...over,
})
/** One set a session, twice a week, ending three days ago. */
const log = (...weights: number[]) => weights.map((weight, i) => ({ sessionId: `s${i}`, startedAt: NOW - 3 * DAY - (weights.length - 1 - i) * 3 * DAY, reps: 8, weight }))
const input = (o: Partial<AdaptInput> = {}): AdaptInput => ({
  goal: 'hypertrophy', weeks: 10, days: 3, position: 7, deloads: [5, 10], changes: [], quiet: [], lifts: [], weekly: [{ chest: 12 }, { chest: 12 }], feelings: [], spare: [], now: NOW, ...o,
})
const keys = (o: Partial<AdaptInput>) => suggestions(input(o)).map(s => s.key)

describe('trend', () => {
  test('needs more than three sessions', () => expect(trend(log(60, 60, 60)).state).toBe('new'))
  test('going up', () => expect(trend(log(60, 60, 62.5, 62.5)).state).toBe('moving'))
  test('three sessions no better', () => expect(trend(log(60, 60, 60, 60)).state).toBe('stalled'))
  test('two sessions well down is slipping, one bad day is not', () => {
    expect(trend(log(60, 60, 55, 55)).state).toBe('slipping')
    expect(trend(log(60, 60, 60, 50)).state).toBe('stalled')
  })
})

describe('suggestions', () => {
  const stalled = { ex: ex('bench', ['chest']), sets: log(60, 60, 60, 60) }
  const other = { ex: ex('fly', ['chest']), sets: log(20, 20, 20, 20) }

  test('all well: nothing to say', () => expect(keys({ lifts: [{ ex: ex('bench', ['chest']), sets: log(60, 62.5, 65, 67.5) }] })).toEqual([]))
  test('a stalled lift offers a reset, other reps, and a swap to the closest stand-in', () => {
    const [s] = suggestions(input({ lifts: [stalled], spare: [ex('row', ['upper-back'], { pattern: 'pull' }), ex('incline', ['chest'])] }))
    expect(s.key).toBe('lift:bench')
    expect(s.options.map(o => o.label)).toEqual(['Drop to 55 kg and rebuild', 'Try 3–6 reps', 'Swap for incline'])
  })
  test('two stalled lifts for one muscle are one muscle plateau', () => {
    expect(keys({ lifts: [stalled, other] })).toEqual(['muscle:chest'])
    const low = suggestions(input({ lifts: [stalled, other], weekly: [{ chest: 6 }, { chest: 6 }] }))[0]
    expect(low.options[0].label).toBe('Add a set to each')
  })
  test('over 20 sets two weeks running is overload; one week is not', () => {
    expect(keys({ lifts: [stalled], weekly: [{ chest: 24 }, { chest: 22 }] })).toContain('overload:chest')
    expect(keys({ weekly: [{ chest: 24 }, { chest: 14 }] })).toEqual([])
  })
  test('a deload comes up when sessions feel rough or it has been too long, not when one is next', () => {
    expect(keys({ feelings: [2, 2, 3] })).toEqual(['deload'])
    expect(keys({ feelings: [2, 2] })).toEqual([])
    expect(keys({ deloads: [], position: 16 })).toEqual(['deload'])
    expect(keys({ feelings: [2, 2, 2], position: 10 })).toEqual([]) // week 5 is one already
  })
  test('quiet in a deload week, and while dismissed', () => {
    expect(keys({ lifts: [stalled], position: 13 })).toEqual([])
    expect(keys({ lifts: [stalled], quiet: [{ key: 'lift:bench', until: NOW + 1 }] })).toEqual([])
    expect(keys({ lifts: [stalled], quiet: [{ key: 'lift:bench', until: NOW - 1 }] })).toEqual(['lift:bench'])
  })
  test('a change gets a fair try before the lift is judged again', () => {
    expect(keys({ lifts: [stalled], changes: [{ kind: 'reset', exerciseId: 'bench' as never, weight: 55, at: NOW - 5 * DAY, label: '' }] })).toEqual([])
  })
})
