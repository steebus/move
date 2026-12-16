import { expect, test } from 'vitest'
import { api } from './_generated/api'
import { setup } from './test.setup'

test('a session logs tops by colour and circuit laps, then finishes onto the timeline', async () => {
  const { me } = await setup()
  const id = await me.mutation(api.climbs.start, { startedAt: 1000, place: 'Northside' })
  await me.mutation(api.climbs.addTop, { id, colour: 'blue' })
  await me.mutation(api.climbs.addTop, { id, colour: 'green', first: true })
  await me.mutation(api.climbs.addTop, { id, colour: 'orange' })
  await me.mutation(api.climbs.addLap, { id, delta: 1 })
  await me.mutation(api.climbs.addLap, { id, delta: 1 })
  expect(await me.query(api.climbs.active, {})).toMatchObject({ _id: id, laps: 2, problems: [{ grade: 'blue', first: false }, { grade: 'green', first: true }, { grade: 'orange', first: false }] })
  await me.mutation(api.climbs.finish, { id, endedAt: 5000 })
  expect(await me.query(api.climbs.active, {})).toBeNull()
  expect(await me.query(api.climbs.list, {})).toMatchObject([{ _id: id, place: 'Northside', laps: 2 }])
  expect(await me.query(api.sessions.inRange, { from: 0, to: 1e9 })).toMatchObject([{ type: 'climb', workoutName: 'Climbing · 1 first top, hardest orange' }])
})

test('first is only kept on green and up; undo removes the last top; laps never go below zero', async () => {
  const { me } = await setup()
  const id = await me.mutation(api.climbs.start, { startedAt: 1 })
  await me.mutation(api.climbs.addTop, { id, colour: 'purple', first: true })
  await me.mutation(api.climbs.addTop, { id, colour: 'red', first: true })
  await me.mutation(api.climbs.undoTop, { id })
  await me.mutation(api.climbs.addLap, { id, delta: -1 })
  expect(await me.query(api.climbs.active, {})).toMatchObject({ laps: 0, problems: [{ grade: 'purple', first: false }] })
})

test('an unknown colour is refused, and climb mutations only touch climbs', async () => {
  const { me } = await setup()
  const id = await me.mutation(api.climbs.start, { startedAt: 1 })
  await expect(me.mutation(api.climbs.addTop, { id, colour: 'pink' })).rejects.toThrow()
  const s = await me.mutation(api.sessions.start, { blocks: [], startedAt: 1 })
  await expect(me.mutation(api.climbs.addTop, { id: s, colour: 'blue' })).rejects.toThrow()
})

test('a training workout is made once, with its exercise, and reused after', async () => {
  const { me } = await setup()
  const a = await me.mutation(api.climbs.trainingWorkout, { kind: 'circuitTabata' })
  const b = await me.mutation(api.climbs.trainingWorkout, { kind: 'circuitTabata' })
  expect(b).toBe(a)
  const w = await me.query(api.workouts.get, { id: a })
  expect(w).toMatchObject({ name: 'Circuit wall Tabata', blocks: [{ kind: 'timed', rounds: 8, workSec: 20, restSec: 10 }] })
  const ex = await me.query(api.exercises.get, { id: (w!.blocks[0].exercises[0].exerciseId) })
  expect(ex).toMatchObject({ name: 'Circuit wall', tracks: ['time'] })
})

test('remove deletes a climbing session', async () => {
  const { me } = await setup()
  const id = await me.mutation(api.climbs.start, { startedAt: 1 })
  await me.mutation(api.climbs.finish, { id, endedAt: 2 })
  await me.mutation(api.climbs.remove, { id })
  expect(await me.query(api.climbs.list, {})).toEqual([])
})

test('setTopCount applies to the stored session, so quick taps add up', async () => {
  const { me } = await setup()
  const id = await me.mutation(api.climbs.logPast, { startedAt: 0, durationMin: 60 })
  await me.mutation(api.climbs.setTopCount, { id, colour: 'green', first: true, delta: 1 })
  await me.mutation(api.climbs.setTopCount, { id, colour: 'green', first: true, delta: 1 })
  await me.mutation(api.climbs.setTopCount, { id, colour: 'blue', first: false, delta: 1 })
  await me.mutation(api.climbs.setTopCount, { id, colour: 'green', first: true, delta: -1 })
  await me.mutation(api.climbs.addLap, { id, delta: 3 })
  await me.mutation(api.climbs.setPlace, { id, place: 'Northside' })
  const [c] = await me.query(api.climbs.list, {})
  expect(c.problems).toEqual([{ grade: 'green', first: true }, { grade: 'blue', first: false }])
  expect([c.laps, c.place]).toEqual([3, 'Northside'])
})
