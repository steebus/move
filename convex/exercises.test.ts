import { expect, test } from 'vitest'
import { MUSCLES } from '../src/lib/muscles'
import { api, internal } from './_generated/api'
import { bench, setup } from './test.setup'

test('remove deletes an unused exercise', async () => {
  const { me } = await setup()
  const id = await me.mutation(api.exercises.create, bench)
  await me.mutation(api.exercises.remove, { id })
  expect(await me.query(api.exercises.get, { id })).toBeNull()
})

test('remove archives an exercise with history and keeps its sets', async () => {
  const { t, me } = await setup()
  const id = await me.mutation(api.exercises.create, bench)
  await t.run(async ctx => {
    const sessionId = await ctx.db.insert('sessions', { type: 'strength', blocks: [], startedAt: 1, endedAt: 2 })
    await ctx.db.insert('sets', { sessionId, exerciseId: id, clientId: 'c1', blockIndex: 0, round: 1, reps: 5, weight: 100, toFailure: false, completedAt: 1 })
  })
  await me.mutation(api.exercises.remove, { id })
  expect((await me.query(api.exercises.get, { id }))?.archived).toBe(true)
  expect(await me.query(api.exercises.list, {})).toEqual([])
  const history = await me.query(api.exercises.history, { id })
  expect(history).toHaveLength(1)
  expect(history[0]).toMatchObject({ reps: 5, weight: 100, startedAt: 1 })
})

test('seeding fills an empty library once', async () => {
  const { t, me } = await setup()
  await t.mutation(internal.seed.seedExercises, {})
  await t.mutation(internal.seed.seedExercises, {})
  const all = await me.query(api.exercises.list, {})
  expect(all.length).toBeGreaterThanOrEqual(55)
  expect(new Set(all.map(e => e.name)).size).toBe(all.length)
  for (const e of all) {
    expect(e.primaryMuscles.length).toBeGreaterThan(0)
    for (const m of [...e.primaryMuscles, ...e.secondaryMuscles]) expect(MUSCLES).toContain(m)
    expect(e.tracks.length).toBeGreaterThan(0)
  }
})

test('remove archives an exercise that a workout uses', async () => {
  const { me } = await setup()
  const id = await me.mutation(api.exercises.create, bench)
  await me.mutation(api.workouts.create, { name: 'W', notes: '', goal: null, blocks: [
    { kind: 'standard', rounds: 3, restBetweenSec: 0, restAfterRoundSec: 60, exercises: [{ exerciseId: id, targets: {} }] },
  ] })
  await me.mutation(api.exercises.remove, { id })
  expect((await me.query(api.exercises.get, { id }))?.archived).toBe(true)
})

test('lastRecords gives each exercise the best set of its most recent session, with when it was', async () => {
  const { me } = await setup()
  const e = await me.mutation(api.exercises.create, bench)
  const old = await me.mutation(api.sessions.start, { blocks: [], startedAt: 1 })
  const s = await me.mutation(api.sessions.start, { blocks: [], startedAt: 100 })
  const set = { exerciseId: e, blockIndex: 0, round: 1, toFailure: false }
  await me.mutation(api.sessions.logSet, { ...set, sessionId: old, reps: 1, weight: 200, completedAt: 5, clientId: 'old' })
  await me.mutation(api.sessions.logSet, { ...set, sessionId: s, reps: 10, weight: 60, completedAt: 120, clientId: 'a' })
  await me.mutation(api.sessions.logSet, { ...set, sessionId: s, reps: 5, weight: 75, completedAt: 130, clientId: 'b' })
  expect(await me.query(api.exercises.lastRecords, {})).toEqual({ [e]: { at: 130, weight: 75, reps: 5 } })
})

test('bests is the best of every logged set per exercise', async () => {
  const { me } = await setup()
  const ex = await me.mutation(api.exercises.create, bench)
  const sessionId = await me.mutation(api.sessions.start, { blocks: [], startedAt: 0 })
  const log = (clientId: string, weight: number, reps: number) =>
    me.mutation(api.sessions.logSet, { clientId, sessionId, exerciseId: ex, blockIndex: 0, round: 1, weight, reps, toFailure: false, completedAt: 1 })
  await log('a', 100, 1)
  await log('b', 120, 1)
  expect(await me.query(api.exercises.bests, {})).toEqual({ [ex]: { e1rm: 120 } })
})
