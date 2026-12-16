// Bouldering on the gym's colour circuits. Only tops are logged. On green and up a top is either a first top
// (a boulder you hadn't topped before) or a repeat; blue and purple are warm-up and just count.

export const COLOURS = [
  { key: 'blue', label: 'Blue', hex: '#2F6FB5' },
  { key: 'purple', label: 'Purple', hex: '#7A4FA0' },
  { key: 'green', label: 'Green', hex: '#3D8B4E' },
  { key: 'orange', label: 'Orange', hex: '#E07A27' },
  { key: 'red', label: 'Red', hex: '#C8302A' },
] as const
export type Colour = (typeof COLOURS)[number]['key']
// Stored as `grade` so climbs logged before colours (V-grades) still load; those are ignored here.
export type Top = { grade: string; first?: boolean }

const rank = (c: string) => COLOURS.findIndex(x => x.key === c)
export const isHard = (c: string) => rank(c) >= 2
export const colourOf = (c: string) => COLOURS.find(x => x.key === c)

export function summary(tops: Top[], laps = 0) {
  const known = tops.filter(t => rank(t.grade) >= 0)
  const hard = known.filter(t => isHard(t.grade))
  const hardest = (list: Top[]) => [...list].sort((a, b) => rank(b.grade) - rank(a.grade))[0]?.grade as Colour | undefined
  return {
    tops: known.length,
    warmups: known.length - hard.length,
    firsts: hard.filter(t => t.first).length,
    repeats: hard.filter(t => !t.first).length,
    hardestFirst: hardest(hard.filter(t => t.first)),
    hardest: hardest(known),
    laps,
  }
}

/** First and repeat tops per colour across sessions, green and up, hardest first. */
export function pyramid(sessions: Top[][]) {
  return COLOURS.filter(c => isHard(c.key)).reverse()
    .map(c => {
      const tops = sessions.flat().filter(t => t.grade === c.key)
      return { colour: c.key as Colour, first: tops.filter(t => t.first).length, repeat: tops.filter(t => !t.first).length }
    })
    .filter(r => r.first + r.repeat > 0)
}

// Standard climbing training, each a workout the coach runs (convex/climbs.ts trainingWorkout makes it on first use).
export const CLIMB_TRAINING = [
  ['circuitTabata', 'Circuit wall Tabata', '8 × 20 s on / 10 s off'],
  ['easyTabata', 'Easy climbs Tabata', '8 × 20 s on / 10 s off'],
  ['repeaters', 'Hangboard repeaters', '6 × 7 s hang / 3 s off'],
  ['maxHangs', 'Max hangs', '5 × 10 s, 3 min rest'],
  ['campus', 'Campus ladders', '5 sets, 3 min rest'],
] as const

/** Sets how many tops of one colour (and first/repeat, on green and up) a session has: adds at the end, removes the latest. */
export function withCount(tops: Top[], grade: string, first: boolean, n: number): Top[] {
  const match = (t: Top) => t.grade === grade && (!isHard(grade) || !!t.first === first)
  const have = tops.filter(match).length
  if (n >= have) return [...tops, ...Array.from({ length: n - have }, () => ({ grade, first: isHard(grade) && first }))]
  let drop = have - n
  return [...tops].reverse().filter(t => !(match(t) && drop-- > 0)).reverse()
}
