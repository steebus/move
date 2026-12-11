import { expect, test } from 'vitest'
import { api } from './_generated/api'
import { SEED_EXERCISES } from './seedData'
import { setup } from './test.setup'

test('adds only the starter exercises that are missing, and only once', async () => {
  const { t, me } = await setup()
  await t.run(ctx => ctx.db.insert('exercises', { ...SEED_EXERCISES[0], archived: true }))
  const before = await me.query(api.seed.missingStarters, {})
  expect(before).toHaveLength(SEED_EXERCISES.length - 1)
  expect(before).toContain('Hard boulders')
  expect(await me.mutation(api.seed.addMissingStarters, {})).toBe(SEED_EXERCISES.length - 1)
  expect(await me.query(api.seed.missingStarters, {})).toEqual([])
  expect(await me.mutation(api.seed.addMissingStarters, {})).toBe(0)
})
