import { expect, test } from 'vitest'
import { api } from './_generated/api'
import { setup } from './test.setup'

test('a climbing session is logged problem by problem, then finished onto the timeline', async () => {
  const { me } = await setup()
  const id = await me.mutation(api.climbs.start, { startedAt: 1000, place: 'Northside' })
  expect(await me.query(api.climbs.active, {})).toMatchObject({ _id: id, problems: [] })
  await me.mutation(api.climbs.addProblem, { id, grade: 'V3' })
  await me.mutation(api.climbs.addProblem, { id, grade: 'V5' })
  await me.mutation(api.climbs.setProblem, { id, index: 0, attempts: 1, sent: true })
  await me.mutation(api.climbs.setProblem, { id, index: 1, attempts: 4, sent: false })
  await me.mutation(api.climbs.finish, { id, endedAt: 5000 })
  expect(await me.query(api.climbs.active, {})).toBeNull()
  expect(await me.query(api.climbs.list, {})).toMatchObject([{ _id: id, place: 'Northside', problems: [{ grade: 'V3', attempts: 1, sent: true }, { grade: 'V5', attempts: 4, sent: false }] }])
  expect(await me.query(api.sessions.inRange, { from: 0, to: 1e9 })).toMatchObject([{ type: 'climb', workoutName: 'Climbing · top V3' }])
})

test('a new problem starts at one attempt, unsent; problems can be removed', async () => {
  const { me } = await setup()
  const id = await me.mutation(api.climbs.start, { startedAt: 1 })
  await me.mutation(api.climbs.addProblem, { id, grade: 'V2' })
  await me.mutation(api.climbs.addProblem, { id, grade: 'V4' })
  expect((await me.query(api.climbs.active, {}))?.problems[0]).toEqual({ grade: 'V2', attempts: 1, sent: false })
  await me.mutation(api.climbs.removeProblem, { id, index: 0 })
  expect((await me.query(api.climbs.active, {}))?.problems.map(p => p.grade)).toEqual(['V4'])
})

test('an unknown grade and a bad index are refused, and climb mutations only touch climbs', async () => {
  const { me } = await setup()
  const id = await me.mutation(api.climbs.start, { startedAt: 1 })
  await expect(me.mutation(api.climbs.addProblem, { id, grade: 'V99' })).rejects.toThrow()
  await expect(me.mutation(api.climbs.setProblem, { id, index: 3, attempts: 1, sent: true })).rejects.toThrow()
  const s = await me.mutation(api.sessions.start, { blocks: [], startedAt: 1 })
  await expect(me.mutation(api.climbs.addProblem, { id: s, grade: 'V1' })).rejects.toThrow()
})

test('remove deletes a climbing session', async () => {
  const { me } = await setup()
  const id = await me.mutation(api.climbs.start, { startedAt: 1 })
  await me.mutation(api.climbs.finish, { id, endedAt: 2 })
  await me.mutation(api.climbs.remove, { id })
  expect(await me.query(api.climbs.list, {})).toEqual([])
})
