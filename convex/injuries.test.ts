import { expect, test } from 'vitest'
import { api } from './_generated/api'
import { setup } from './test.setup'

const tweak = { muscle: 'hamstring', side: 'left' as const, severity: 2, startedOn: '2026-12-01', note: 'Pulled on deadlifts' }

test('injuries round-trip, newest first', async () => {
  const { me } = await setup()
  await me.mutation(api.injuries.create, tweak)
  await me.mutation(api.injuries.create, { ...tweak, muscle: 'lower-back', startedOn: '2026-12-08' })
  expect((await me.query(api.injuries.list, {})).map(i => i.muscle)).toEqual(['lower-back', 'hamstring'])
})

test('resolving sets the end date; reopening clears it', async () => {
  const { me } = await setup()
  const id = await me.mutation(api.injuries.create, tweak)
  await me.mutation(api.injuries.update, { id, ...tweak, resolvedOn: '2026-12-10' })
  expect((await me.query(api.injuries.list, {}))[0].resolvedOn).toBe('2026-12-10')
  await me.mutation(api.injuries.update, { id, ...tweak })
  expect((await me.query(api.injuries.list, {}))[0].resolvedOn).toBeUndefined()
})

test('an unknown muscle is refused', async () => {
  const { me } = await setup()
  await expect(me.mutation(api.injuries.create, { ...tweak, muscle: 'spleen' })).rejects.toThrow()
})

test('a sickness needs no body area', async () => {
  const { me } = await setup()
  await me.mutation(api.injuries.create, { kind: 'sickness', muscle: '', side: 'both', severity: 2, startedOn: '2026-12-09', note: 'Flu' })
  expect((await me.query(api.injuries.list, {}))[0]).toMatchObject({ kind: 'sickness', note: 'Flu' })
})

test('an injury still needs a body area', async () => {
  const { me } = await setup()
  await expect(me.mutation(api.injuries.create, { ...tweak, kind: 'injury', muscle: '' })).rejects.toThrow()
})

test('fingers go with a hand injury only', async () => {
  const { me } = await setup()
  await me.mutation(api.injuries.create, { ...tweak, muscle: 'hands', fingers: ['left-ring', 'left-middle'] })
  expect((await me.query(api.injuries.list, {}))[0].fingers).toEqual(['left-ring', 'left-middle'])
  await expect(me.mutation(api.injuries.create, { ...tweak, fingers: ['left-ring'] })).rejects.toThrow()
  await expect(me.mutation(api.injuries.create, { ...tweak, muscle: 'hands', fingers: ['left-toe'] })).rejects.toThrow()
})
