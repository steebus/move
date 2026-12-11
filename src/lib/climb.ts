// Bouldering on the V-scale. A problem is a grade, how many goes, and whether you topped it. One go and a top = flash.

export const GRADES = ['VB', 'V0', 'V1', 'V2', 'V3', 'V4', 'V5', 'V6', 'V7', 'V8', 'V9', 'V10', 'V11', 'V12'] as const
export type Problem = { grade: string; attempts: number; sent: boolean }

const rank = (g: string) => GRADES.indexOf(g as (typeof GRADES)[number])

export function summary(problems: Problem[]) {
  const sent = problems.filter(p => p.sent)
  return {
    problems: problems.length,
    sends: sent.length,
    attempts: problems.reduce((a, p) => a + p.attempts, 0),
    flashes: sent.filter(p => p.attempts === 1).length,
    top: sent.sort((a, b) => rank(b.grade) - rank(a.grade))[0]?.grade,
  }
}

/** Sends per grade across sessions, hardest grade first: the shape of what you can climb. */
export function pyramid(sessions: Problem[][]) {
  const by = new Map<string, { grade: string; sends: number; flashes: number }>()
  for (const p of sessions.flat()) {
    if (!p.sent) continue
    const row = by.get(p.grade) ?? { grade: p.grade, sends: 0, flashes: 0 }
    row.sends++
    if (p.attempts === 1) row.flashes++
    by.set(p.grade, row)
  }
  return [...by.values()].sort((a, b) => rank(b.grade) - rank(a.grade))
}
