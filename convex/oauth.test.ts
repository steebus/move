import { createHash } from 'node:crypto'
import { exportPKCS8, generateKeyPair, jwtVerify } from 'jose'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { api } from './_generated/api'
import { setup } from './test.setup'

const SITE = 'https://x.convex.site', BACK = 'https://claude.ai/api/mcp/auth_callback'
const verifier = 'v'.repeat(43)
const challenge = createHash('sha256').update(verifier).digest('base64url')
const keys = await generateKeyPair('RS256', { extractable: true })

beforeEach(async () => {
  vi.stubEnv('CONVEX_SITE_URL', SITE)
  vi.stubEnv('SITE_URL', 'https://move.app')
  vi.stubEnv('JWT_PRIVATE_KEY', await exportPKCS8(keys.privateKey))
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs() })

type T = Awaited<ReturnType<typeof setup>>
const post = (t: T['t'], params: Record<string, string>) => t.fetch('/oauth/token', { method: 'POST', body: new URLSearchParams(params).toString() })

async function approved(redirect = BACK) {
  const s = await setup()
  const reg = await (await s.t.fetch('/oauth/register', { method: 'POST', body: JSON.stringify({ client_name: 'Claude', redirect_uris: [redirect] }) })).json()
  const back = new URL(await s.me.action(api.oauth.approve, { clientId: reg.client_id, redirectUri: redirect, challenge, state: 's1', zone: 'Australia/Sydney' }))
  return { ...s, clientId: reg.client_id as string, back, code: back.searchParams.get('code')! }
}
async function connected() {
  const s = await approved()
  const res = await post(s.t, { grant_type: 'authorization_code', code: s.code, code_verifier: verifier, client_id: s.clientId, redirect_uri: BACK })
  const tokens = await res.json() as { access_token: string; refresh_token: string }
  const { payload } = await jwtVerify(tokens.access_token, keys.publicKey, { issuer: SITE, audience: 'convex' })
  return { ...s, res, tokens, agent: s.t.withIdentity({ subject: payload.sub! }) }
}

test('approve, swap the code, and the token is you', async () => {
  const { back, res, agent, me } = await connected()
  expect(back.origin + back.pathname).toBe(BACK)
  expect(back.searchParams.get('state')).toBe('s1')
  expect(back.searchParams.get('iss')).toBe(SITE)
  expect(res.headers.get('cache-control')).toBe('no-store')
  expect(await agent.query(api.ping.ping, {})).toBe('ok')
  expect(await me.query(api.oauth.agents, {})).toMatchObject({ url: `${SITE}/mcp`, agents: [{ name: 'Claude', redirectUri: BACK }] })
})

test('only the owner can approve, and an agent cannot let in another', async () => {
  const { t, agent, clientId } = await connected()
  const args = { clientId, redirectUri: BACK, challenge, zone: 'UTC' }
  await expect(t.action(api.oauth.approve, args)).rejects.toThrow('not allowed')
  const other = await t.run(ctx => ctx.db.insert('users', { email: 'other@x.com' }))
  await expect(t.withIdentity({ subject: `${other}|s` }).action(api.oauth.approve, args)).rejects.toThrow('not allowed')
  await expect(agent.action(api.oauth.approve, args)).rejects.toThrow('cannot let another in')
})

test('refuses a redirect the client did not register, and an unsafe one', async () => {
  const { me, clientId, t } = await approved()
  await expect(me.action(api.oauth.approve, { clientId, redirectUri: 'https://evil.com/', challenge, zone: 'UTC' })).rejects.toThrow('did not come from')
  const res = await t.fetch('/oauth/register', { method: 'POST', body: JSON.stringify({ redirect_uris: ['http://evil.com'] }) })
  expect(res.status).toBe(400)
})

test('a code needs its verifier, works once, and runs out', async () => {
  const wrong = await approved()
  const params = (s: { code: string; clientId: string }, v = verifier) => ({ grant_type: 'authorization_code', code: s.code, code_verifier: v, client_id: s.clientId, redirect_uri: BACK })
  expect((await post(wrong.t, params(wrong, 'nope'))).status).toBe(400)
  expect((await post(wrong.t, params(wrong))).status).toBe(400) // burnt by the wrong try

  const twice = await approved()
  expect((await post(twice.t, params(twice))).status).toBe(200)
  expect((await post(twice.t, params(twice))).status).toBe(400)

  const late = await approved()
  vi.useFakeTimers({ now: Date.now() + 6 * 60_000, toFake: ['Date'] })
  expect((await post(late.t, params(late))).status).toBe(400)
})

test('a refresh token is swapped each time; an old one used later cuts the agent off', async () => {
  const { t, tokens, clientId, agent } = await connected()
  const refresh = (refresh_token: string) => post(t, { grant_type: 'refresh_token', refresh_token, client_id: clientId })
  const next = await (await refresh(tokens.refresh_token)).json()
  expect(next.refresh_token).not.toBe(tokens.refresh_token)
  expect((await refresh(tokens.refresh_token)).status).toBe(200) // a retry straight away is fine
  vi.useFakeTimers({ now: Date.now() + 2 * 60_000, toFake: ['Date'] })
  expect((await refresh(tokens.refresh_token)).status).toBe(400)
  expect((await refresh(next.refresh_token)).status).toBe(400)
  await expect(agent.query(api.ping.ping, {})).rejects.toThrow('disconnected')
})

test('disconnecting stops the tokens it has at once', async () => {
  const { t, me, agent, tokens, clientId } = await connected()
  const { agents } = await me.query(api.oauth.agents, {})
  await me.mutation(api.oauth.disconnect, { id: agents[0]._id })
  await expect(agent.query(api.exercises.list, {})).rejects.toThrow('disconnected')
  expect((await post(t, { grant_type: 'refresh_token', refresh_token: tokens.refresh_token, client_id: clientId })).status).toBe(400)
  expect(await t.run(ctx => ctx.db.query('agentTokens').collect())).toEqual([])
})
