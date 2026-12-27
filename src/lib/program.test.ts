import { describe, expect, test } from 'vitest'
import type { Block, ProgramChange } from '../../convex/schema'
import { bringDeload, deloadWeeks, type Ex, extraSets, movePosition, nextFreshWeek, nextTargets, planSession, prefer, slotAt } from './program'
import type { LoggedSet } from './rules'

const NOW = 1_000 * 86_400_000
const bench: Ex = { _id: 'bench', name: 'Bench', tracks: ['reps', 'weight'], pattern: 'push', equipment: 'Barbell' }
const pushup: Ex = { _id: 'pushup', name: 'Push-ups', tracks: ['reps'], pattern: 'push', equipment: 'Bodyweight' }
const run: Ex = { _id: 'run', name: 'Run', tracks: ['distance', 'time'], pattern: 'carry', equipment: 'Running' }
const set = (o: Partial<LoggedSet>): LoggedSet => ({ toFailure: false, sessionId: 's', completedAt: NOW - 3 * 86_400_000, ...o })
const range = { reps: { kind: 'range' as const, min: 6, max: 12 } }
const block = (ids: string[], rounds: number | null = 4, targets: object = range): Block =>
  ({ kind: 'standard', rounds, restBetweenSec: 0, restAfterRoundSec: 90, exercises: ids.map(exerciseId => ({ exerciseId: exerciseId as never, targets })) })
const plan = (blocks: Block[], week: number, last: Record<string, LoggedSet[]> = {}, changes: ProgramChange[] = []) =>
  planSession(blocks, { goal: 'hypertrophy', week, deloads: [5], changes, now: NOW, lastOf: id => last[id] ?? [], exOf: id => [bench, pushup, run, { ...bench, _id: 'incline' }].find(e => e._id === id) })

describe('weeks', () => {
  test('position to week and day', () => expect([0, 2, 3, 7].map(p => slotAt(p, 3))).toEqual([{ week: 1, day: 0 }, { week: 1, day: 2 }, { week: 2, day: 0 }, { week: 3, day: 1 }]))
  test('deload weeks', () => { expect(deloadWeeks(10, 4)).toEqual([4, 8]); expect(deloadWeeks(10, null)).toEqual([]) })
  test('a deload brought forward re-spaces the later ones', () => expect(bringDeload([4, 8, 12], 6, 12, 4)).toEqual([4, 6, 10]))
  test('a deload starts on a whole week', () => { expect(nextFreshWeek(6, 3)).toBe(3); expect(nextFreshWeek(7, 3)).toBe(4) })
  test('changing the number of days keeps the week', () => { expect(movePosition(7, 3, 4)).toBe(9); expect(movePosition(8, 3, 2)).toBe(5) })
  test('sets ramp up, then start over after a deload', () => expect([1, 3, 4, 6].map(w => extraSets('hypertrophy', w, [5]))).toEqual([0, 1, 1, 0]))
})

describe('nextTargets', () => {
  const next = (ex: Ex, t: object, last: LoggedSet[], reset?: { weight: number; at: number }) => nextTargets(ex, t, last, 'hypertrophy', NOW, reset)
  test('nothing logged: the workout as written', () => expect(next(bench, range, [])).toEqual({ targets: range }))
  test('every working set at the top: weight goes up; lighter warm-ups are ignored', () => {
    const r = next(bench, range, [set({ reps: 5, weight: 40 }), set({ reps: 12, weight: 60 }), set({ reps: 12, weight: 60 })])
    expect(r.targets.weight).toEqual({ kind: 'value', value: 62.5 })
    expect(r.note).toContain('+2.5 kg')
  })
  test('one set short: same weight again', () => expect(next(bench, range, [set({ reps: 12, weight: 60 }), set({ reps: 10, weight: 60 })]).targets.weight).toEqual({ kind: 'value', value: 60 }))
  test('bodyweight adds a rep', () => expect(next(pushup, { reps: { kind: 'value', value: 10 } }, [set({ reps: 13 }), set({ reps: 12 })]).targets.reps).toEqual({ kind: 'value', value: 13 }))
  test('a run grows by about 5%', () => expect(next(run, { distance: { kind: 'value', value: 5000 } }, [set({ distance: 5000 })]).targets.distance).toEqual({ kind: 'value', value: 5250 }))
  test('a long gap comes back lighter', () => expect(next(bench, range, [set({ reps: 12, weight: 100, completedAt: NOW - 40 * 86_400_000 })]).targets.weight).toEqual({ kind: 'value', value: 92.5 }))
  test('a reset holds until the exercise is done again', () => {
    const last = [set({ reps: 6, weight: 100 })]
    expect(next(bench, range, last, { weight: 90, at: NOW }).targets.weight).toEqual({ kind: 'value', value: 90 })
    expect(next(bench, range, last, { weight: 90, at: NOW - 9 * 86_400_000 }).targets.weight).toEqual({ kind: 'value', value: 100 })
  })
})

describe('planSession', () => {
  const last = { bench: [set({ reps: 12, weight: 60 })] }
  test('a deload: half the sets, 10% off the weight you were on, no notes', () => {
    const { blocks, notes } = plan([block(['bench'])], 5, last)
    expect(blocks[0]).toMatchObject({ rounds: 2, exercises: [{ targets: { weight: { value: 55 }, reps: { kind: 'value', value: 6 } } }] })
    expect(notes).toEqual({})
  })
  test('a deload shortens a run, and open rounds get a number', () => {
    expect(plan([block(['run'], 1, { distance: { kind: 'value', value: 10000 } })], 5).blocks[0].exercises[0].targets.distance).toEqual({ kind: 'value', value: 6000 })
    expect(plan([block(['bench'], null)], 5).blocks[0].rounds).toBe(2)
  })
  test('later weeks add a set, but never a second run', () => {
    expect(plan([block(['bench'])], 3).blocks[0].rounds).toBe(5)
    expect(plan([block(['run'], 1, {})], 3).blocks[0].rounds).toBe(1)
  })
  test('accepted changes: fewer sets, new reps, and a swap that drops the old weight', () => {
    const base = { at: 1, label: '' }
    const b = [block(['bench'], 4, { ...range, weight: { kind: 'value', value: 60 } })]
    expect(plan(b, 1, {}, [{ ...base, kind: 'sets', exerciseIds: ['bench' as never], delta: -1 }]).blocks[0].rounds).toBe(3)
    expect(plan(b, 1, {}, [{ ...base, kind: 'reps', exerciseId: 'bench' as never, reps: { kind: 'range', min: 3, max: 6 } }]).blocks[0].exercises[0].targets.reps).toMatchObject({ max: 6 })
    expect(plan(b, 1, {}, [{ ...base, kind: 'swap', exerciseId: 'bench' as never, to: 'incline' as never }]).blocks[0].exercises[0]).toEqual({ exerciseId: 'incline', targets: range })
  })
  test("the saved workout isn't touched", () => {
    const b = [block(['bench'])]
    const copy = structuredClone(b)
    plan(b, 5, last)
    expect(b).toEqual(copy)
  })
})

test('prefer keeps an exercise that fails only when nothing better trains its muscle', () => {
  const e = (id: string, ...primaryMuscles: string[]) => ({ id, primaryMuscles })
  expect(prefer([e('squat', 'quads'), e('sled', 'quads', 'glutes'), e('plank', 'abs')], x => x.id === 'squat').map(x => x.id)).toEqual(['squat', 'plank'])
})
