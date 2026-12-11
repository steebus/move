import { convexTest } from 'convex-test'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { api } from './_generated/api'
import schema from './schema'

const modules = import.meta.glob('./**/*.ts')

beforeEach(() => { process.env.ALLOWED_EMAIL = 'me@x.com' })
afterEach(() => { delete process.env.ALLOWED_EMAIL })

test('owner is allowed', async () => {
  const t = convexTest(schema, modules)
  expect(await t.withIdentity({ email: 'me@x.com' }).query(api.ping.ping, {})).toBe('ok')
})

test('someone else is rejected', async () => {
  const t = convexTest(schema, modules)
  await expect(t.withIdentity({ email: 'other@x.com' }).query(api.ping.ping, {})).rejects.toThrow('not allowed')
})

test('signed out is rejected', async () => {
  const t = convexTest(schema, modules)
  await expect(t.query(api.ping.ping, {})).rejects.toThrow('not allowed')
})
