import { describe, expect, test, vi } from 'vitest'

vi.mock('@react-native-async-storage/async-storage', () => ({ default: {} }))
const { ack, enqueue, restRemaining } = await import('./activeSession')
type Active = import('./activeSession').Active

const base: Active = { sessionId: 's1', workoutId: null, goal: null, blocks: [], step: { kind: 'done' }, startedAt: 0, restEndsAt: null, pending: [] }
const pending = (clientId: string): Active['pending'][number] => ({
  clientId, sessionId: 's1' as never, exerciseId: 'e1' as never, blockIndex: 0, round: 1, reps: 5, toFailure: false, completedAt: 1,
})

describe('outbox', () => {
  test('enqueue then ack leaves nothing pending', () => {
    expect(ack(enqueue(base, pending('c1')), 'c1').pending).toEqual([])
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
