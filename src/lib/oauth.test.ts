import { expect, test } from 'vitest'
import { clientId, goesTo, okRedirect, ownsRedirect, readClient, withParams } from './oauth'

const web = { name: 'Claude ✨', redirects: ['https://claude.ai/api/mcp/auth_callback'] }
const local = { name: 'CLI', redirects: ['http://localhost:3118/callback'] }

test('a client id carries its registration', () => {
  expect(readClient(clientId(web))).toEqual(web)
  expect(clientId(web)).toMatch(/^[\w-]+$/)
  for (const bad of ['', 'nope', clientId({ name: 'x', redirects: [] }), clientId({ name: 'x', redirects: ['javascript:alert(1)'] })]) expect(readClient(bad)).toBeNull()
})

test('redirects are https, or this computer', () => {
  for (const ok of ['https://a.com/cb', 'http://localhost:1/cb', 'http://127.0.0.1/cb']) expect(okRedirect(ok)).toBe(true)
  for (const bad of ['http://a.com/cb', 'javascript:alert(1)', 'https://claude.ai@evil.com/', 'https://a.com/#x', 'http://localhost.evil.com/', 'x']) expect(okRedirect(bad)).toBe(false)
})

test('only a registered redirect counts, whatever the port on this computer', () => {
  expect(ownsRedirect(web, web.redirects[0])).toBe(true)
  expect(ownsRedirect(web, 'https://claude.ai/other')).toBe(false)
  expect(ownsRedirect(web, 'https://claude.ai:444/api/mcp/auth_callback')).toBe(false)
  expect(ownsRedirect(local, 'http://localhost:9999/callback')).toBe(true)
  expect(ownsRedirect(local, 'http://localhost:9999/other')).toBe(false)
})

test('says where it goes, and adds to a query already there', () => {
  expect(goesTo(web.redirects[0])).toBe('claude.ai')
  expect(goesTo(local.redirects[0])).toBe('an app on this computer')
  expect(withParams('https://a.com/cb?x=1', { code: 'c d', state: undefined })).toBe('https://a.com/cb?x=1&code=c+d')
})
