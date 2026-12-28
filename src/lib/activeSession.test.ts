import { describe, expect, test, vi } from 'vitest'

vi.mock('@react-native-async-storage/async-storage', () => ({ default: {} }))
const { ack, amend, enqueue, isOther, remember, restRemaining } = await import('./activeSession')
type Active = import('./activeSession').Active

const base: Active = { sessionId: 's1', workoutId: null, goal: null, blocks: [], step: { kind: 'done' }, startedAt: 0, restEndsAt: null, pending: [] }
const pending = (clientId: string): Active['pending'][number] => ({
  clientId, sessionId: 's1' as never, exerciseId: 'e1' as never, blockIndex: 0, round: 1, reps: 5, toFailure: false, completedAt: 1,
})

describe('outbox', () => {
  test('enqueue then ack leaves nothing pending', () => {
    const set = pending('c1')
    expect(ack(enqueue(base, set), set).pending).toEqual([])
  })
  test('a set edited while it was being sent stays, to be sent again; a confirmed one is left alone', () => {
    const set = pending('c1')
    const edited = amend(enqueue(base, set), 'c1', { reps: 9, toFailure: true })
    expect(ack(edited, set).pending).toMatchObject([{ clientId: 'c1', reps: 9, toFailure: true, round: 1 }])
    expect(amend(base, 'c1', { reps: 9, toFailure: true })).toBe(base)
  })
  test('the same clientId is only queued once', () => {
    expect(enqueue(enqueue(base, pending('c1')), pending('c1')).pending).toHaveLength(1)
  })
})

describe('restRemaining', () => {
  test('rounds up to whole seconds', () => expect(restRemaining({ ...base, restEndsAt: 1000 + 42_500 }, 1000)).toBe(43))
  test('is zero once rest has passed', () => expect(restRemaining({ ...base, restEndsAt: 500 }, 1000)).toBe(0))
  test('is zero with no rest running', () => expect(restRemaining(base, 1000)).toBe(0))
})

describe('remember', () => {
  test('keeps the latest values per exercise', () => {
    const a = remember(remember(base, 'e1', { reps: 8, weight: 40, toFailure: false }), 'e1', { reps: 6, weight: 42.5, toFailure: true })
    expect(a.last?.e1).toEqual({ reps: 6, weight: 42.5 })
  })
})

describe('isOther (a saved workout vs the one being started)', () => {
  const saved = { ...base, workoutId: 'w1' }
  test('resume with no params is never another', () => expect(isOther(saved, {})).toBe(false))
  test('the same workout is not another', () => expect(isOther(saved, { workoutId: 'w1' })).toBe(false))
  test('a different workout is another', () => expect(isOther(saved, { workoutId: 'w2' })).toBe(true))
  test('an empty workout while a planned one is saved is another', () => expect(isOther(saved, { empty: true })).toBe(true))
  test('an empty workout while an empty one is saved is not', () => expect(isOther(base, { empty: true })).toBe(false))
})

test('onBeat snaps a time to the workout clock’s whole seconds, so timers and the clock tick together', async () => {
  const { onBeat, nextBeat } = await import('./activeSession')
  expect(onBeat(1_000_250, 1_030_800)).toBe(1_031_250)
  expect(onBeat(1_000_250, 1_030_600)).toBe(1_030_250)
  expect(nextBeat(1_000_250, 1_030_600)).toBe(1_031_250)
  expect(nextBeat(1_000_250, 1_031_250)).toBe(1_032_250)
})
