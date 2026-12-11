import { expect, test } from 'vitest'
import { api } from './_generated/api'
import type { Id } from './_generated/dataModel'
import { bench, setup } from './test.setup'

async function withSession() {
  const ctx = await setup()
  const exerciseId = await ctx.me.mutation(api.exercises.create, bench)
  const sessionId = await ctx.me.mutation(api.sessions.start, { blocks: [], startedAt: 1000 })
  return { ...ctx, exerciseId, sessionId }
}
const setArgs = (sessionId: Id<'sessions'>, exerciseId: Id<'exercises'>, clientId: string, completedAt: number, reps = 5) =>
  ({ clientId, sessionId, exerciseId, blockIndex: 0, round: 1, reps, weight: 100, toFailure: false, completedAt })

test('logging the same clientId twice keeps one set', async () => {
  const { me, sessionId, exerciseId } = await withSession()
  const a = await me.mutation(api.sessions.logSet, setArgs(sessionId, exerciseId, 'c1', 1100))
  const b = await me.mutation(api.sessions.logSet, setArgs(sessionId, exerciseId, 'c1', 1100))
  expect(b).toBe(a)
  expect((await me.query(api.sessions.get, { id: sessionId }))!.sets).toHaveLength(1)
})

test('removing a session deletes its sets', async () => {
  const { t, me, sessionId, exerciseId } = await withSession()
  await me.mutation(api.sessions.logSet, setArgs(sessionId, exerciseId, 'c1', 1100))
  await me.mutation(api.sessions.remove, { id: sessionId })
  expect(await t.run(ctx => ctx.db.query('sets').collect())).toEqual([])
})

test('lastFor returns the latest finished session and ignores the current one', async () => {
  const { me, sessionId: old, exerciseId } = await withSession()
  await me.mutation(api.sessions.logSet, setArgs(old, exerciseId, 'o1', 1100, 8))
  await me.mutation(api.sessions.logSet, setArgs(old, exerciseId, 'o2', 1200, 7))
  await me.mutation(api.sessions.finish, { id: old, endedAt: 1300, feeling: 4 })
  const current = await me.mutation(api.sessions.start, { blocks: [], startedAt: 5000 })
  await me.mutation(api.sessions.logSet, setArgs(current, exerciseId, 'n1', 5100, 3))
  const last = await me.query(api.sessions.lastFor, { exerciseId, before: 5000 })
  expect(last.map(s => s.reps)).toEqual([8, 7])
  expect(last[0].sessionId).toBe(old)
})

test('setsSince filters by time', async () => {
  const { me, sessionId, exerciseId } = await withSession()
  await me.mutation(api.sessions.logSet, setArgs(sessionId, exerciseId, 'a', 100))
  await me.mutation(api.sessions.logSet, setArgs(sessionId, exerciseId, 'b', 2000))
  expect(await me.query(api.sessions.setsSince, { from: 1000 })).toEqual([{ exerciseId, completedAt: 2000 }])
})

test('summary counts sets and volume and finds personal bests', async () => {
  const { me, sessionId: old, exerciseId } = await withSession()
  await me.mutation(api.sessions.logSet, setArgs(old, exerciseId, 'o1', 1100, 5))
  await me.mutation(api.sessions.finish, { id: old, endedAt: 1300, feeling: 3 })
  const now = await me.mutation(api.sessions.start, { blocks: [], startedAt: 10_000 })
  await me.mutation(api.sessions.logSet, { ...setArgs(now, exerciseId, 'n1', 10_100, 5), weight: 110 })
  await me.mutation(api.sessions.logSet, { ...setArgs(now, exerciseId, 'n2', 10_200, 3), weight: 100 })
  await me.mutation(api.sessions.finish, { id: now, endedAt: 70_000, feeling: 5 })
  expect(await me.query(api.sessions.summary, { id: now })).toEqual({
    setCount: 2,
    volume: 5 * 110 + 3 * 100,
    durationMs: 60_000,
    bests: [{ name: 'Bench press', keys: ['weight', 'e1rm'] }],
  })
})
