import { expect, test } from 'vitest'
import { GRADES, pyramid, summary } from './climb'

const p = (grade: string, attempts: number, sent: boolean) => ({ grade, attempts, sent })

test('grades run VB to V12, easiest first', () => {
  expect(GRADES[0]).toBe('VB')
  expect(GRADES.at(-1)).toBe('V12')
})

test('summary counts sends, attempts, flashes and the hardest send', () => {
  expect(summary([p('V3', 1, true), p('V5', 4, false), p('V4', 3, true), p('V2', 1, true)]))
    .toEqual({ problems: 4, sends: 3, attempts: 9, flashes: 2, top: 'V4' })
})

test('no sends means no top grade', () => expect(summary([p('V6', 5, false)])).toMatchObject({ sends: 0, top: undefined }))

test('pyramid: sends and flashes per grade, hardest first, only grades you sent', () => {
  const sessions = [[p('V3', 1, true), p('V3', 2, true), p('V5', 3, false)], [p('V4', 2, true)]]
  expect(pyramid(sessions)).toEqual([{ grade: 'V4', sends: 1, flashes: 0 }, { grade: 'V3', sends: 2, flashes: 1 }])
})
