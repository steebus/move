import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { api } from './_generated/api'
import { setup } from './test.setup'

const NOW = Date.UTC(2026, 11, 31, 2) // 13:00 on Thursday 31 December in Sydney
beforeEach(() => { vi.stubEnv('CONVEX_SITE_URL', 'https://x.convex.site'); vi.useFakeTimers({ now: NOW, toFake: ['Date'] }) })
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs() })

async function agent() {
  const s = await setup()
  const agentId = await s.t.run(async ctx => ctx.db.insert('agents', {
    userId: (await ctx.db.query('users').first())!._id, name: 'Claude', clientId: 'c', redirectUri: 'https://a.com', zone: 'Australia/Sydney', usedAt: NOW,
  }))
  const userId = await s.t.run(async ctx => (await ctx.db.query('users').first())!._id)
  const as = s.t.withIdentity({ subject: `${userId}|agent:${agentId}` })
  const send = (body: unknown, who: typeof as | typeof s.t = as) => who.fetch('/mcp', { method: 'POST', body: JSON.stringify(body) })
  const rpc = async (method: string, params?: unknown) => (await send({ jsonrpc: '2.0', id: 1, method, params })).json()
  const raw = async (name: string, args: unknown = {}) => (await rpc('tools/call', { name, arguments: args })).result as { isError: boolean; content: { text: string }[] }
  const call = async (name: string, args: unknown = {}) => { const r = await raw(name, args); if (r.isError) throw new Error(r.content[0].text); return JSON.parse(r.content[0].text) }
  return { ...s, agentId, send, rpc, raw, call }
}
const press = { name: 'Bench press', equipment: 'Barbell', tracks: ['reps', 'weight'], primaryMuscles: ['chest'], secondaryMuscles: ['triceps', 'deltoids'], type: 'compound', pattern: 'push' }
const sets = (exerciseId: string, reps?: unknown) => ({ kind: 'standard', exercises: [{ exerciseId, targets: { reps: reps ?? { kind: 'range', min: 6, max: 12 } } }], rounds: 3, restBetweenSec: 0, restAfterRoundSec: 90 })

test('without a live agent token it says where to sign in', async () => {
  const { t, me, send, agentId } = await agent()
  const list = { jsonrpc: '2.0', id: 1, method: 'tools/list' }
  for (const who of [t, me as unknown as typeof t]) { // signed out, and signed in to the app rather than as an agent
    const res = await send(list, who)
    expect(res.status).toBe(401)
    expect(res.headers.get('www-authenticate')).toContain('https://x.convex.site/.well-known/oauth-protected-resource/mcp')
  }
  await me.mutation(api.oauth.disconnect, { id: agentId })
  expect((await send(list)).status).toBe(401)
})

test('speaks the protocol', async () => {
  const { t, send, rpc } = await agent()
  expect((await rpc('initialize', { protocolVersion: '2025-06-18' })).result).toMatchObject({ protocolVersion: '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'move' } })
  expect((await rpc('initialize', { protocolVersion: '1999-01-01' })).result.protocolVersion).toBe('2025-11-25')
  expect((await send({ jsonrpc: '2.0', method: 'notifications/initialized' })).status).toBe(202)
  expect((await rpc('nope')).error.code).toBe(-32601)
  expect((await rpc('tools/call', { name: 'constructor' })).error.code).toBe(-32602)
  expect((await t.fetch('/mcp', { method: 'GET' })).status).toBe(405)
  const { tools } = (await rpc('tools/list')).result
  for (const tool of tools) expect(tool).toMatchObject({ name: expect.stringMatching(/^[a-z_]{1,64}$/), description: expect.any(String), inputSchema: { type: 'object' } })
  expect(tools.find((x: { name: string }) => x.name === 'delete_workout').annotations).toMatchObject({ readOnlyHint: false, destructiveHint: true })
})

test('exercises: add, find, edit part of, delete', async () => {
  const { me, call, raw } = await agent()
  const { id } = await call('create_exercise', press)
  expect((await raw('create_exercise', { ...press, name: 'bench press ' })).content[0].text).toContain('already in the library')
  expect((await raw('create_exercise', { ...press, name: 'X', primaryMuscles: ['glutes'] })).content[0].text).toContain('"gluteal"')
  await call('update_exercise', { id, notes: 'Pause on the chest', favourite: true })
  expect(await me.query(api.exercises.get, { id })).toMatchObject({ ...press, notes: 'Pause on the chest', favourite: true })
  expect(await call('list_exercises', { muscle: 'triceps' })).toMatchObject([{ id, name: 'Bench press', timesDone: 0 }])
  expect(await call('list_exercises', { muscle: 'calves' })).toEqual([])
  await call('delete_exercise', { id })
  expect(await call('list_exercises')).toEqual([])
})

test('workouts: checked against the library, then saved, edited in part and planned', async () => {
  const { me, call, raw } = await agent()
  const { id: ex } = await call('create_exercise', press)
  const why = async (blocks: unknown) => { const r = await raw('create_workout', { name: 'Push', blocks }); expect(r.isError).toBe(true); return r.content[0].text }
  expect(await why([{ ...sets(ex), rounds: 0 }])).toContain('rounds')
  expect(await why([{ ...sets(ex), exercises: [{ exerciseId: ex, targets: { time: { kind: 'value', value: 30 } } }] }])).toContain("doesn't track time")
  expect(await why([sets(ex, { kind: 'range', min: 12, max: 6 })])).toContain('min <= max')
  await why([sets('made-up')])
  expect(await me.query(api.workouts.list, {})).toEqual([])

  const { id } = await call('create_workout', { name: 'Push', goal: 'hypertrophy', blocks: [sets(ex)] })
  await call('update_workout', { id, name: 'Push day' })
  expect(await call('get_workout', { id })).toMatchObject({ name: 'Push day', goal: 'hypertrophy', blocks: [{ rounds: 3, exercises: [{ name: 'Bench press' }] }], estimate: { sets: 3, setsPerMuscle: { chest: 3, triceps: 1.5 } } })

  expect((await raw('plan_workout', { date: 'tomorrow', workoutId: id })).content[0].text).toContain('YYYY-MM-DD')
  const plan = await call('plan_workout', { date: '2027-01-01', time: '18:00', workoutId: id })
  await call('move_plan', { id: plan.id, date: '2027-01-02' })
  expect(await call('list_plans', { from: '2027-01-01', to: '2027-01-07' })).toMatchObject([{ date: '2027-01-02', time: '18:00', workoutName: 'Push day' }])
  await call('delete_plan', { id: plan.id })
  await call('delete_workout', { id })
  expect(await call('list_workouts')).toEqual([])
})

test('history: logs, reads back in local time, edits and deletes', async () => {
  const { call, raw } = await agent()
  const { id: ex } = await call('create_exercise', press)
  const set = { exerciseId: ex, reps: 12, weight: 60 }
  const { id } = await call('log_workout', { startedAt: '2026-12-30T18:00', durationMin: 40, sets: [set, set, { ...set, reps: 10 }], feeling: 4 })
  const s = await call('get_session', { id })
  expect(s).toMatchObject({ startedAt: '2026-12-30T18:00+11:00', endedAt: '2026-12-30T18:40+11:00', feeling: 4, sets: [{ round: 1, exercise: 'Bench press', reps: 12, weight: 60 }, { round: 2 }, { round: 3, reps: 10 }] })
  await call('update_set', { id: s.sets[2].id, reps: 12 })
  await call('add_set', { sessionId: id, exerciseId: ex, reps: 8, weight: 60 })
  await call('update_session', { id, startedAt: '2026-12-29T07:00', note: 'Felt strong' })
  const after = await call('get_exercise', { id: ex })
  expect(after).toMatchObject({ sessionsLogged: 1, best: { weight: 60, estimated1RM: 84 }, history: [{ date: '2026-12-29T07:00+11:00' }] })
  expect(after.history[0].sets.map((x: { reps: number }) => x.reps)).toEqual([12, 12, 12, 8])
  expect(await call('list_history', { from: '2026-12-29', to: '2026-12-29' })).toMatchObject({ total: 1, sessions: [{ id }] })
  expect(await call('list_history', { from: '2026-12-30' })).toMatchObject({ total: 0 })

  expect((await raw('log_run', { startedAt: '2027-01-05T07:00', distanceM: 5000, durationSec: 1500 })).content[0].text).toContain("hasn't happened yet")
  const run = await call('log_run', { startedAt: '2026-12-31T07:00', distanceM: 5000, durationSec: 1500 })
  await call('update_session', { id: run.id, run: { distanceM: 5200, durationSec: 1500 } })
  const climb = await call('log_climb', { startedAt: '2026-12-28T19:00', durationMin: 90, tops: [{ colour: 'green', first: true, count: 2 }, { colour: 'blue', count: 3 }] })
  await call('update_session', { id: climb.id, climb: { tops: [{ colour: 'blue', count: 1 }], place: 'The Bloc' } })
  expect((await call('get_session', { id: climb.id })).climb).toEqual({ place: 'The Bloc', laps: 0, problems: [{ grade: 'green', first: true }, { grade: 'green', first: true }, { grade: 'blue', first: false }] })
  expect((await call('list_history')).sessions.map((x: { workoutName: string }) => x.workoutName)).toEqual(['Run 5.2 km', 'Workout', 'Climbing · 2 first tops, hardest green'])
  await call('delete_session', { id })
  expect((await call('get_exercise', { id: ex })).history).toEqual([])
})

test('advice: loads from the log, what is behind, and what hurts', async () => {
  const { call } = await agent()
  const { id: bench } = await call('create_exercise', press)
  const { id: dumbbell } = await call('create_exercise', { ...press, name: 'Dumbbell bench press', equipment: 'Dumbbells' })
  await call('log_workout', { startedAt: '2026-12-30T18:00', durationMin: 40, sets: Array.from({ length: 3 }, () => ({ exerciseId: bench, reps: 12, weight: 60 })) })
  const { id: hurt } = await call('log_injury', { muscle: 'deltoids', side: 'left', severity: 2, startedOn: '2026-12-20' })
  const { rests, exercises } = await call('suggest_loads', { exerciseIds: [bench, dumbbell], goal: 'hypertrophy' })
  expect(rests.restAfterRoundSec).toBe(90)
  expect(exercises[0]).toMatchObject({ targets: { reps: { kind: 'range', min: 6, max: 12 }, weight: { kind: 'value', value: 60 } }, progression: { weight: 62.5, change: 'up' }, loadsInjury: ['Shoulders'] })
  expect(exercises[1]).toMatchObject({ guess: { label: 'High', from: ['Bench press'] } })
  const load = await call('get_training_load', { days: 7 })
  expect(load.find((m: { muscle: string }) => m.muscle === 'chest')).toEqual({ muscle: 'chest', setsPerWeek: 3, band: 'under', setsLast3Days: 3, daysSinceMainWork: 0 })
  expect(load.find((m: { muscle: string }) => m.muscle === 'deltoids')).toMatchObject({ setsPerWeek: 1.5, daysSinceMainWork: null, injured: true })
  expect(await call('get_overview')).toMatchObject({ now: '2026-12-31T13:00+11:00', timeZone: 'Australia/Sydney', injuries: [{ id: hurt, where: 'Shoulders (left)', severityMeans: 'Limits training' }], program: null, recentSessions: [{ workoutName: 'Workout' }] })

  await call('update_injury', { id: hurt, resolvedOn: '2026-12-31' })
  expect((await call('get_overview')).injuries).toEqual([])
  await call('update_injury', { id: hurt, resolvedOn: null, severity: 1 })
  expect(await call('list_injuries')).toMatchObject([{ severity: 1, side: 'left', startedOn: '2026-12-20' }])
  expect((await call('list_injuries'))[0]).not.toHaveProperty('resolvedOn')
  await call('delete_injury', { id: hurt })
  expect(await call('list_injuries')).toEqual([])
})

test('programs, goals and measurements', async () => {
  const { call, raw } = await agent()
  const { id: ex } = await call('create_exercise', press)
  const [a, b] = await Promise.all(['A', 'B'].map(async name => (await call('create_workout', { name, blocks: [sets(ex)] })).id))
  const { id } = await call('create_program', { name: 'Base', goal: 'hypertrophy', weeks: 6, days: [a, b], deloadEvery: null })
  await call('update_program', { id, weeks: 8, sessionsDone: 3, deload: { week: 4, on: true } })
  expect(await call('get_program')).toMatchObject({ program: { name: 'Base', weeks: 8, deloads: [4] }, week: 2, next: { name: 'B', blocks: [{ exercises: [{ name: 'Bench press' }] }] } })
  await call('adapt_program', { id, accept: { option: { kind: 'sets', exerciseIds: [ex], delta: 1 }, label: 'One more set' } })
  expect((await call('get_program')).next.blocks[0].rounds).toBe(4)
  await call('adapt_program', { id, undo: 'One more set' })
  expect((await call('get_program')).next.blocks[0].rounds).toBe(3)
  await call('update_program', { id, active: false })
  expect(await call('get_program')).toBeNull()
  await call('delete_program', { id })
  expect(await call('list_programs')).toEqual([])

  const g = await call('create_goal', { goal: { kind: 'best', exerciseId: ex, measure: 'weight', target: 100 } })
  await call('update_goal', { id: g.id, goal: { kind: 'habit', perWeek: 3 } })
  expect(await call('list_goals')).toMatchObject([{ id: g.id, label: '3 activities a week', target: 3 }])
  expect((await raw('create_goal', { goal: { kind: 'tops', colour: 'pink', per: 'week', target: 2 } })).content[0].text).toContain('colours are blue')
  await call('delete_goal', { id: g.id })

  await call('record_measurement', { kind: 'weight', date: '2026-12-31', value: 80.25 })
  const [{ values }] = await call('list_measurements', { kind: 'weight' })
  expect(values).toMatchObject([{ date: '2026-12-31', value: 80.25 }])
  await call('delete_measurement', { id: values[0].id })
  expect((await call('list_measurements', { kind: 'weight' }))[0].values).toEqual([])
})

test('equipment: what you chose is known, marked on exercises, and can be set', async () => {
  const { me, call, raw } = await agent()
  await call('create_exercise', press)
  await call('create_exercise', { ...press, name: 'Push-ups', equipment: 'Bodyweight' })
  await call('create_exercise', { ...press, name: 'Run', equipment: 'Running', tracks: ['distance'] })
  const missing = async () => (await call('list_exercises')).filter((e: { missingEquipment?: boolean }) => e.missingEquipment).map((e: { name: string }) => e.name)
  expect((await call('get_overview')).equipment).toBeNull()
  expect(await missing()).toEqual([])
  await me.mutation(api.equipment.save, { trainWith: 'bodyweight', gear: null })
  expect((await call('get_overview')).equipment).toEqual({ trainWith: 'bodyweight', gear: null })
  expect(await missing()).toEqual(['Bench press']) // a run needs nothing you'd tick
  expect((await raw('update_equipment', { gear: ['Bar'] })).content[0].text).toContain('it uses Rack, Flat bench, Barbell')
  await call('update_equipment', { trainWith: 'mine', gear: ['Barbell'] })
  expect(await missing()).toEqual(['Bench press']) // no rack or bench
  await call('update_equipment', { gear: ['Barbell', 'Rack', 'Flat bench'] })
  expect(await missing()).toEqual([])
  expect(await me.query(api.equipment.get, {})).toMatchObject({ trainWith: 'mine', gear: ['Barbell', 'Rack', 'Flat bench'] })
})
