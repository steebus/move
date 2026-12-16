import { describe, expect, test } from 'vitest'
import { goalProgress, type Done } from './goals'

const WEEK = 1_000_000, MONTH = 500_000
const at = (startedAt: number, o: Partial<Done> = {}): Done => ({ startedAt, kind: 'workout', minutes: 60, km: 0, volume: 0, tops: [], ...o })
const sets = [
  { exerciseId: 'plank', seconds: 90 }, { exerciseId: 'plank', seconds: 75 },
  { exerciseId: 'bench', weight: 80, reps: 5 }, { exerciseId: 'bench', weight: 60, reps: 12 },
]
const names = (id: string) => ({ plank: 'Plank', bench: 'Bench' })[id] ?? '?'
const p = (goal: Parameters<typeof goalProgress>[0], done: Done[]) => goalProgress(goal, done, sets, { week: WEEK, month: MONTH }, names)

describe('goalProgress', () => {
  test('sessions of one activity this month', () => {
    const done = [at(600_000, { kind: 'climb' }), at(1_200_000, { kind: 'climb' }), at(1_300_000), at(100, { kind: 'climb' })]
    expect(p({ kind: 'habit', perWeek: 4, activity: 'climb', per: 'month' }, done)).toMatchObject({ label: '4 climbing sessions a month', current: 2, target: 4, done: false })
  })
  test('old habit goals still mean any activity this week', () => {
    expect(p({ kind: 'habit', perWeek: 1 }, [at(1_200_000, { kind: 'run' })])).toMatchObject({ label: '1 activity a week', current: 1, done: true })
  })
  test('longest hold on an exercise', () => {
    expect(p({ kind: 'best', exerciseId: 'plank', measure: 'seconds', target: 120 }, [])).toMatchObject({ label: 'Plank: hold 120 s', current: 90, unit: ' s', done: false })
  })
  test('most reps on an exercise', () => {
    expect(p({ kind: 'best', exerciseId: 'bench', measure: 'reps', target: 12 }, [])).toMatchObject({ current: 12, done: true })
  })
  test('run km this week adds up', () => {
    const done = [at(1_100_000, { kind: 'run', km: 5 }), at(1_200_000, { kind: 'run', km: 7.5 }), at(10, { kind: 'run', km: 20 })]
    expect(p({ kind: 'total', measure: 'km', per: 'week', target: 20 }, done)).toMatchObject({ label: '20 km a week', current: 12.5, unit: ' km' })
  })
  test('first red tops this month', () => {
    const done = [at(600_000, { kind: 'climb', tops: [{ grade: 'red', first: true }, { grade: 'red' }, { grade: 'green', first: true }] })]
    expect(p({ kind: 'tops', colour: 'red', first: true, per: 'month', target: 3 }, done)).toMatchObject({ label: '3 first Red tops a month', current: 1 })
  })
  test('tops in one session takes the best session ever', () => {
    const done = [at(10, { kind: 'climb', tops: [{ grade: 'green' }, { grade: 'green' }, { grade: 'green' }] }), at(1_200_000, { kind: 'climb', tops: [{ grade: 'green' }] })]
    expect(p({ kind: 'tops', colour: 'green', per: 'session', target: 3 }, done)).toMatchObject({ label: '3 Green tops in a session', current: 3, done: true })
  })
})
