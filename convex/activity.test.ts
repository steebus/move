import { expect, test } from 'vitest'
import { api } from './_generated/api'
import type { Block } from './schema'
import { bench, setup } from './test.setup'

const run = { ...bench, name: 'Run', equipment: 'Running', tracks: ['distance', 'time'] as never, pattern: 'carry' as const }
const one = (exerciseId: never): Block[] => [{ kind: 'standard', rounds: 1, restBetweenSec: 0, restAfterRoundSec: 0, exercises: [{ exerciseId, targets: {} }] }]

test('workouts carry their kind: saved, else worked out from the exercises', async () => {
  const { me } = await setup()
  const b = await me.mutation(api.exercises.create, bench)
  const r = await me.mutation(api.exercises.create, run)
  await me.mutation(api.workouts.create, { name: 'Lift', notes: '', goal: null, blocks: one(b as never) })
  await me.mutation(api.workouts.create, { name: 'Jog', notes: '', goal: null, blocks: one(r as never) })
  await me.mutation(api.workouts.create, { name: 'Both', notes: '', goal: null, blocks: [...one(b as never), ...one(r as never)] })
  const saved = await me.mutation(api.workouts.create, { name: 'Saved', notes: '', goal: null, blocks: one(b as never), kind: 'mixed' })
  expect((await me.query(api.workouts.list, {})).map(w => [w.name, w.kind])).toEqual([['Both', 'mixed'], ['Jog', 'run'], ['Lift', 'workout'], ['Saved', 'mixed']])
  expect((await me.query(api.workouts.get, { id: saved }))?.kind).toBe('mixed')
})

test('favourites on workouts and exercises; an exercise edit keeps the favourite', async () => {
  const { me } = await setup()
  const e = await me.mutation(api.exercises.create, bench)
  const w = await me.mutation(api.workouts.create, { name: 'Lift', notes: '', goal: null, blocks: [] })
  await me.mutation(api.workouts.setFavourite, { id: w, favourite: true })
  await me.mutation(api.exercises.setFavourite, { id: e, favourite: true })
  await me.mutation(api.exercises.update, { id: e, ...bench, notes: 'x' })
  expect((await me.query(api.workouts.get, { id: w }))?.favourite).toBe(true)
  expect((await me.query(api.exercises.get, { id: e }))?.favourite).toBe(true)
  await me.mutation(api.workouts.setFavourite, { id: w, favourite: false })
  expect((await me.query(api.workouts.get, { id: w }))?.favourite).toBe(false)
})

test('history, the calendar and trends filter by kind', async () => {
  const { me } = await setup()
  const b = await me.mutation(api.exercises.create, bench)
  const lift = await me.mutation(api.workouts.create, { name: 'Lift', notes: '', goal: null, blocks: one(b as never) })
  await me.mutation(api.sessions.logPast, { workoutId: lift, startedAt: 110, durationMin: 0.0001 })
  await me.mutation(api.runs.log, { startedAt: 120, distanceM: 5000, durationSec: 1 })
  await me.mutation(api.climbs.logPast, { startedAt: 130, durationMin: 60 })
  const all = await me.query(api.sessions.list, { paginationOpts: { numItems: 10, cursor: null } })
  expect(all.page.map(s => s.kind)).toEqual(['climb', 'run', 'workout'])
  const runs = await me.query(api.sessions.list, { paginationOpts: { numItems: 10, cursor: null }, kind: 'run' })
  expect(runs.page.map(s => s.workoutName)).toEqual(['Run 5 km'])
  expect((await me.query(api.sessions.inRange, { from: 0, to: 1000 })).map(s => s.kind)).toEqual(['workout', 'run', 'climb'])
  const week = (kind?: 'workout' | 'run' | 'climb') => me.query(api.body.weekly, { weekStarts: [100], end: 200, kind })
  expect((await week())[0].workouts).toBe(3)
  expect((await week('workout'))[0]).toMatchObject({ workouts: 1, reps: 0, runKm: 0 })
  expect((await week('run'))[0]).toMatchObject({ workouts: 1, runKm: 5 })
  expect((await week('climb'))[0].workouts).toBe(1)
})

test('usage: last done, times done and best estimated 1RM, per exercise and per workout', async () => {
  const { me } = await setup()
  const b = await me.mutation(api.exercises.create, bench)
  const w = await me.mutation(api.workouts.create, { name: 'Lift', notes: '', goal: null, blocks: one(b as never) })
  for (const [i, at] of [1000, 5000].entries()) {
    const s = await me.mutation(api.sessions.start, { workoutId: w, blocks: [], startedAt: at })
    await me.mutation(api.sessions.logSet, { sessionId: s, exerciseId: b, clientId: `a${i}`, blockIndex: 0, round: 1, reps: 5, weight: 90 + i * 10, toFailure: false, completedAt: at + 10 })
    await me.mutation(api.sessions.logSet, { sessionId: s, exerciseId: b, clientId: `b${i}`, blockIndex: 0, round: 2, reps: 1, weight: 100, toFailure: false, completedAt: at + 20 })
    await me.mutation(api.sessions.finish, { id: s, endedAt: at + 30 })
  }
  const ex = (await me.query(api.exercises.usage, {}))[b]
  expect(ex).toMatchObject({ last: 5020, times: 2 })
  expect(ex.e1rm).toBeCloseTo(100 * (1 + 5 / 30))
  expect((await me.query(api.workouts.usage, {}))[w]).toEqual({ last: 5000, times: 2 })
})
