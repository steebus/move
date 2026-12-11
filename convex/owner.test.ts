import { convexTest } from 'convex-test'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { api } from './_generated/api'
import schema from './schema'

const modules = import.meta.glob('./**/*.ts')

beforeEach(() => { process.env.ALLOWED_EMAIL = 'me@x.com' })
afterEach(() => { delete process.env.ALLOWED_EMAIL })

// Convex Auth's real tokens carry only the user id (subject "userId|sessionId"); the email lives on the users row.
async function signedInAs(email: string) {
  const t = convexTest(schema, modules)
  const userId = await t.run(ctx => ctx.db.insert('users', { email }))
  return t.withIdentity({ subject: `${userId}|session1` })
}

test('owner signed in through Convex Auth is allowed', async () => {
  const me = await signedInAs('Me@X.com')
  expect(await me.query(api.ping.ping, {})).toBe('ok')
})

test('another Convex Auth user is rejected', async () => {
  const other = await signedInAs('other@x.com')
  await expect(other.query(api.ping.ping, {})).rejects.toThrow('not allowed')
})

test('an email claim alone is not enough', async () => {
  const t = convexTest(schema, modules)
  await expect(t.withIdentity({ email: 'me@x.com' }).query(api.ping.ping, {})).rejects.toThrow('not allowed')
})

test('signed out is rejected', async () => {
  const t = convexTest(schema, modules)
  await expect(t.query(api.ping.ping, {})).rejects.toThrow('not allowed')
})
