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
  await me.mutation(api.sessions.finish, { id: sessionId, endedAt: 1200 })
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

test('history lists only finished sessions', async () => {
  const { me, sessionId } = await withSession()
  const done = await me.mutation(api.sessions.start, { blocks: [], startedAt: 2000 })
  await me.mutation(api.sessions.finish, { id: done, endedAt: 3000 })
  const page = await me.query(api.sessions.list, { paginationOpts: { numItems: 10, cursor: null } })
  expect(page.page.map(s => s._id)).toEqual([done])
  expect(page.page.map(s => s._id)).not.toContain(sessionId)
})

test('a workout in progress cannot be deleted', async () => {
  const { me, sessionId } = await withSession()
  await expect(me.mutation(api.sessions.remove, { id: sessionId })).rejects.toThrow('in progress')
})

test('logging to a deleted session is rejected', async () => {
  const { me, sessionId, exerciseId } = await withSession()
  await me.mutation(api.sessions.finish, { id: sessionId, endedAt: 2000 })
  await me.mutation(api.sessions.remove, { id: sessionId })
  await expect(me.mutation(api.sessions.logSet, setArgs(sessionId, exerciseId, 'late', 2100))).rejects.toThrow('session not found')
})

test('logPast writes a finished session with sets from the workout targets', async () => {
  const { me, exerciseId } = await withSession()
  const workoutId = await me.mutation(api.workouts.create, { name: 'Push', notes: '', goal: null, blocks: [
    { kind: 'standard', rounds: 2, restBetweenSec: 60, restAfterRoundSec: 60, exercises: [{ exerciseId, targets: { reps: { kind: 'value', value: 5 }, weight: { kind: 'value', value: 80 } } }] },
  ] })
  const id = await me.mutation(api.sessions.logPast, { workoutId, startedAt: 10_000, durationMin: 30 })
  const got = (await me.query(api.sessions.get, { id }))!
  expect(got.session.endedAt).toBe(10_000 + 30 * 60_000)
  expect(got.sets.map(s => [s.reps, s.weight])).toEqual([[5, 80], [5, 80]])
  expect(got.sets.every(s => s.completedAt > 10_000 && s.completedAt < got.session.endedAt!)).toBe(true)
})

test('moving a session to another day moves its sets and keeps its length', async () => {
  const { me, sessionId, exerciseId } = await withSession()
  await me.mutation(api.sessions.logSet, setArgs(sessionId, exerciseId, 'c1', 1100))
  await me.mutation(api.sessions.finish, { id: sessionId, endedAt: 2000 })
  await me.mutation(api.sessions.update, { id: sessionId, startedAt: 11_000 })
  const { session, sets } = (await me.query(api.sessions.get, { id: sessionId }))!
  expect([session.startedAt, session.endedAt, sets[0].completedAt]).toEqual([11_000, 12_000, 11_100])
  await expect(me.mutation(api.sessions.update, { id: sessionId, endedAt: 10_000 })).rejects.toThrow('end after')
})

test('editing a run recomputes its end, and run fields only fit runs', async () => {
  const { me, sessionId } = await withSession()
  const run = await me.mutation(api.runs.log, { startedAt: 1000, distanceM: 5000, durationSec: 1500 })
  await me.mutation(api.sessions.update, { id: run, run: { distanceM: 6000, durationSec: 1800 } })
  const { session } = (await me.query(api.sessions.get, { id: run }))!
  expect([session.run?.distanceM, session.endedAt]).toEqual([6000, 1000 + 1_800_000])
  await expect(me.mutation(api.sessions.update, { id: sessionId, run: { distanceM: 1, durationSec: 1 } })).rejects.toThrow('not a run')
})

const strength = async (me: Awaited<ReturnType<typeof setup>>['me'], exerciseId: Id<'exercises'>, startedAt: number, sets: [number, number][], minutes = 30) => {
  const id = await me.mutation(api.sessions.start, { blocks: [], startedAt })
  for (const [i, [weight, reps]] of sets.entries()) {
    await me.mutation(api.sessions.logSet, { clientId: `${startedAt}-${i}`, sessionId: id, exerciseId, blockIndex: 0, round: i + 1, weight, reps, toFailure: false, completedAt: startedAt + (i + 1) * 1000 })
  }
  await me.mutation(api.sessions.finish, { id, endedAt: startedAt + minutes * 60_000 })
  return id
}

test('stats scores sets against earlier bests and flags a new best', async () => {
  const { me } = await setup()
  const ex = await me.mutation(api.exercises.create, bench)
  await strength(me, ex, 0, [[100, 1]])
  const id = await strength(me, ex, 10_000_000, [[80, 1], [110, 1]])
  const s = (await me.query(api.sessions.stats, { id }))!
  expect(s.bars.map(b => b.pct)).toEqual([80, 110])
  expect(s.bars.map(b => b.best)).toEqual([false, true])
  expect(s.newBests).toEqual(['Bench press'])
  expect(s.peak).toBe(110)
})

test('first time on an exercise, its best set is 100', async () => {
  const { me } = await setup()
  const ex = await me.mutation(api.exercises.create, bench)
  const id = await strength(me, ex, 0, [[80, 1], [100, 1]])
  const s = (await me.query(api.sessions.stats, { id }))!
  expect(s.bars.map(b => b.pct)).toEqual([80, 100])
  expect(s.newBests).toEqual([])
})

test('duration and volume against the average of the same kind, this session left out', async () => {
  const { me } = await setup()
  const ex = await me.mutation(api.exercises.create, bench)
  await strength(me, ex, 0, [[100, 5]], 30)
  await strength(me, ex, 10_000_000, [[100, 3]], 50)
  const id = await strength(me, ex, 20_000_000, [[100, 10]], 60)
  const s = (await me.query(api.sessions.stats, { id }))!
  expect([s.durationMin, s.avgDurationMin, s.volume, s.avgVolume]).toEqual([60, 40, 1000, 400])
})

test('no sets: duration, no bars', async () => {
  const { me } = await setup()
  const ex = await me.mutation(api.exercises.create, bench)
  const id = await strength(me, ex, 0, [], 20)
  const s = (await me.query(api.sessions.stats, { id }))!
  expect([s.durationMin, s.bars, s.peak, s.avgDurationMin]).toEqual([20, [], undefined, undefined])
})

test('run pace against average', async () => {
  const { me } = await setup()
  await me.mutation(api.runs.log, { startedAt: 0, distanceM: 5000, durationSec: 1500 })
  const id = await me.mutation(api.runs.log, { startedAt: 10_000_000, distanceM: 5000, durationSec: 1200 })
  const s = (await me.query(api.sessions.stats, { id }))!
  expect([s.paceSec, s.avgPaceSec, s.durationMin, s.avgDurationMin, s.bars]).toEqual([240, 300, 20, 25, []])
})

test('climb tops ranked against the hardest earlier top', async () => {
  const { me } = await setup()
  const climb = async (startedAt: number, tops: string[]) => {
    const id = await me.mutation(api.climbs.start, { startedAt })
    for (const colour of tops) await me.mutation(api.climbs.addTop, { id, colour })
    await me.mutation(api.climbs.finish, { id, endedAt: startedAt + 3_600_000 })
    return id
  }
  await climb(0, ['orange'])
  const id = await climb(10_000_000, ['blue', 'red'])
  const s = (await me.query(api.sessions.stats, { id }))!
  expect(s.bars.map(b => [b.label, b.pct])).toEqual([['Blue', 25], ['Red', 125]])
  expect(s.newBests).toEqual(['Red'])
})

test('addSet adds the next round of an exercise, copying its last set, or sensible starting values', async () => {
  const { me } = await setup()
  const ex = await me.mutation(api.exercises.create, bench)
  const id = await strength(me, ex, 0, [], 30)
  await me.mutation(api.sessions.addSet, { sessionId: id, exerciseId: ex })
  let sets = (await me.query(api.sessions.get, { id }))!.sets
  expect(sets.map(s => [s.round, s.reps, s.weight])).toEqual([[1, 10, 0]])
  await me.mutation(api.sessions.updateSet, { id: sets[0]._id, reps: 5, weight: 80 })
  await me.mutation(api.sessions.addSet, { sessionId: id, exerciseId: ex })
  sets = (await me.query(api.sessions.get, { id }))!.sets
  expect(sets.map(s => [s.round, s.reps, s.weight])).toEqual([[1, 5, 80], [2, 5, 80]])
  expect(sets[1].completedAt).toBeGreaterThan(sets[0].completedAt)
})

test('highlights: the longest workout of the month', async () => {
  const { me } = await setup()
  const ex = await me.mutation(api.exercises.create, bench)
  await strength(me, ex, Date.UTC(2026, 11, 3, 18), [[60, 5]], 40)
  const id = await strength(me, ex, Date.UTC(2026, 11, 10, 18), [[60, 5]], 70)
  expect(await me.query(api.sessions.highlights, { id })).toContain('Longest workout this month')
})

test('sending a set again with new values updates it: edited while it was still uploading', async () => {
  const { me, sessionId, exerciseId } = await withSession()
  await me.mutation(api.sessions.logSet, setArgs(sessionId, exerciseId, 'c1', 1001, 8))
  await me.mutation(api.sessions.logSet, { ...setArgs(sessionId, exerciseId, 'c1', 1001, 6), toFailure: true })
  expect((await me.query(api.sessions.get, { id: sessionId }))!.sets).toMatchObject([{ reps: 6, toFailure: true }])
})

test('lastForMany gives each exercise its own last finished session', async () => {
  const { me, sessionId, exerciseId } = await withSession()
  const never = await me.mutation(api.exercises.create, { ...bench, name: 'Never done' })
  await me.mutation(api.sessions.logSet, setArgs(sessionId, exerciseId, 'c1', 1001, 8))
  const ask = () => me.query(api.sessions.lastForMany, { exerciseIds: [exerciseId, never], before: 5000 })
  expect(await ask()).toEqual({ [exerciseId]: [], [never]: [] }) // still going
  await me.mutation(api.sessions.finish, { id: sessionId, endedAt: 2000 })
  expect(await ask()).toMatchObject({ [exerciseId]: [{ reps: 8, weight: 100 }], [never]: [] })
})
