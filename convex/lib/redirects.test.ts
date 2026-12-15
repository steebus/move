import { expect, test } from 'vitest'
import { allowedRedirect } from './redirects'

const SITE = 'https://move.example.app/'

test('allows the site and its paths', () => {
  expect(allowedRedirect('https://move.example.app', SITE)).toBe('https://move.example.app')
  expect(allowedRedirect('https://move.example.app/history', SITE)).toBe('https://move.example.app/history')
})
test('allows the app scheme', () => expect(allowedRedirect('move://redirect', SITE)).toBe('move://redirect'))
test('resolves relative paths against the site', () => expect(allowedRedirect('/x', SITE)).toBe('https://move.example.app/x'))
test('rejects a look-alike host', () => expect(() => allowedRedirect('https://move.example.app.evil.com', SITE)).toThrow())
test('rejects relative paths with no site configured', () => expect(() => allowedRedirect('/x', '')).toThrow())
test('allows the local dev server, not other ports or look-alikes', () => {
  expect(allowedRedirect('http://localhost:8081', SITE)).toBe('http://localhost:8081')
  expect(() => allowedRedirect('http://localhost:9999', SITE)).toThrow()
  expect(() => allowedRedirect('http://localhost:8081.evil.com', SITE)).toThrow()
})
