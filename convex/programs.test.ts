import { expect, test } from 'vitest'
import { api } from './_generated/api'
import { bench, setup } from './test.setup'

const DAY = 86_400_000
const T0 = Date.UTC(2026, 11, 1)
const range = { kind: 'range' as const, min: 6, max: 12 }

async function program(over = {}) {
  const { me } = await setup()
  const ex = await me.mutation(api.exercises.create, bench)
  const blocks = [{ kind: 'standard' as const, exercises: [{ exerciseId: ex, targets: { reps: range } }], rounds: 4, restBetweenSec: 0, restAfterRoundSec: 90 }]
  const a = await me.mutation(api.workouts.create, { name: 'A', notes: '', goal: null, blocks })
  const id = await me.mutation(api.programs.create, { name: 'Block', goal: 'hypertrophy', weeks: 4, days: [a, { name: 'B', notes: '', goal: null, blocks }], deloadEvery: 2, ...over })
  /** Does the next session as the coach would, every set at these numbers. */
  const train = async (at: number, reps: number, weight: number, log = true) => {
    const v = (await me.query(api.programs.view, { id, now: at }))!
    const sessionId = await me.mutation(api.sessions.start, { workoutId: v.next!.workoutId, blocks: v.next!.blocks, startedAt: at, program: { id, position: v.program.position, deload: v.deload } })
    if (log) await me.mutation(api.sessions.logSet, { clientId: `c${at}`, sessionId, exerciseId: ex, blockIndex: 0, round: 1, reps, weight, toFailure: false, completedAt: at + 1 })
    await me.mutation(api.sessions.finish, { id: sessionId, endedAt: at + 2 })
    return v
  }
  const view = (now: number) => me.query(api.programs.view, { id, now }).then(v => v!)
  return { me, ex, id, a, train, view }
}

test('sessions move it round the rotation, the weight builds, and a deload is lighter and forgotten after', async () => {
  const { me, ex, train, view } = await program()
  await train(T0, 12, 60)
  let v = await view(T0 + DAY)
  expect(v).toMatchObject({ week: 1, day: 1, deload: false, next: { name: 'B' } })
  expect(v.next!.blocks[0].exercises[0].targets.weight).toEqual({ kind: 'value', value: 62.5 })
  await train(T0 + 2 * DAY, 8, 62.5)
  v = await train(T0 + 4 * DAY, 6, 55)
  expect(v).toMatchObject({ week: 2, day: 0, deload: true })
  expect(v.next!.blocks[0]).toMatchObject({ rounds: 2, exercises: [{ targets: { weight: { value: 57.5 } } }] })
  await train(T0 + 6 * DAY, 6, 55)
  v = await view(T0 + 8 * DAY)
  expect(v).toMatchObject({ week: 3, deload: false })
  expect(v.next!.blocks[0].exercises[0].targets.weight).toEqual({ kind: 'value', value: 62.5 })
  // Outside the program too, the deload isn't what "last time" means.
  expect((await me.query(api.sessions.lastFor, { exerciseId: ex, before: T0 + 9 * DAY }))[0].weight).toBe(62.5)
  expect((await me.query(api.exercises.lastRecords, {}))[ex].weight).toBe(62.5)
})

test('an empty session, or one you moved past meanwhile, does not advance it', async () => {
  const { me, id, train, view } = await program()
  await train(T0, 0, 0, false)
  expect((await view(T0)).program.position).toBe(0)
  await me.mutation(api.programs.goTo, { id, position: 8 })
  expect(await view(T0)).toMatchObject({ done: true, next: null })
  await expect(me.mutation(api.programs.goTo, { id, position: 9 })).rejects.toThrow('no such session')
})

test('one active at a time; a deleted workout leaves a gap you can see', async () => {
  const { me, id, a } = await program()
  const second = await me.mutation(api.programs.create, { name: 'Two', goal: 'strength', weeks: 4, days: [a], deloadEvery: null })
  expect((await me.query(api.programs.list, {})).map(p => [p._id, p.active])).toEqual([[second, true], [id, false]])
  await me.mutation(api.workouts.remove, { id: a })
  expect(await me.query(api.programs.view, { now: T0 })).toMatchObject({ days: [{ missing: true }], next: null })
})

test('accepting, undoing and dismissing', async () => {
  const { me, id, ex, view } = await program()
  await me.mutation(api.programs.accept, { id, option: { kind: 'sets', exerciseIds: [ex], delta: -1 }, label: 'less', now: 5 })
  expect((await view(T0)).next!.blocks[0].rounds).toBe(3)
  await me.mutation(api.programs.undoChange, { id, at: 5 })
  expect((await view(T0)).next!.blocks[0].rounds).toBe(4)
  await me.mutation(api.programs.accept, { id, option: { kind: 'deload' }, label: 'deload', now: 6 })
  expect((await view(T0)).program.deloads).toEqual([1, 3])
  await me.mutation(api.programs.setDeload, { id, week: 1, deload: false })
  expect((await view(T0)).deload).toBe(false)
  await me.mutation(api.programs.dismiss, { id, key: 'deload', now: T0 })
  expect((await view(T0)).program.quiet).toMatchObject([{ key: 'deload' }])
})

test('stalling for real raises a suggestion', async () => {
  const { train, view } = await program({ weeks: 12, deloadEvery: null })
  for (let i = 0; i < 4; i++) await train(T0 + i * 3 * DAY, 8, 60)
  expect((await view(T0 + 12 * DAY)).suggestions.map(s => s.title)).toEqual(['Bench press has plateaued'])
})

test('editing keeps the week, the deloads you moved, and adds ones for extra weeks', async () => {
  const { me, id, a, view } = await program()
  await me.mutation(api.programs.goTo, { id, position: 3 })
  const edit = (o = {}) => me.mutation(api.programs.update, { id, name: 'Block', goal: 'hypertrophy', weeks: 8, days: [a, a, a], deloadEvery: 2, ...o })
  await edit()
  expect(await view(T0)).toMatchObject({ week: 2, day: 1, program: { deloads: [2, 4, 6, 8] } })
  await edit({ deloadEvery: null })
  expect((await view(T0)).program.deloads).toEqual([2])
  await expect(edit({ days: [] })).rejects.toThrow('1 to 14 sessions')
})
