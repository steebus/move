import { expect, test } from 'vitest'
import { kindOfHref } from './nav'

test('a destination takes the colour of its activity kind, else none', () => {
  expect(kindOfHref('/runs')).toBe('run')
  expect(kindOfHref('/run/log')).toBe('run')
  expect(kindOfHref({ pathname: '/climb/session' })).toBe('climb')
  expect(kindOfHref({ pathname: '/trends', params: { kind: 'mixed' } })).toBe('mixed')
  expect(kindOfHref({ pathname: '/trends', params: { kind: 'nonsense' } })).toBeNull()
  expect(kindOfHref('/body')).toBeNull()
})
