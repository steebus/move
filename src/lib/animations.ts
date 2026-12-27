import catalogue from './animations.data.json'

// The 3D exercises of github.com/cihataykas/talktofit-3d-exercises (MIT), streamed from one fixed commit: a change or
// a new version over there can't alter what plays here. animations.data.json is its catalogue cut to id, name and how
// hard each muscle works; regenerate both together with the player in src/vendor/exercise-player.
const COMMIT = 'bb23e63eb1ffb52d192842584e12abadb783ffe4'
export const ANIMATION_DATA = `https://raw.githubusercontent.com/cihataykas/talktofit-3d-exercises/${COMMIT}/data`

export type Animation = { id: string; name: string; shares: number[] }
export const ANIMATIONS: Animation[] = (catalogue as [string, string, number[]][]).map(([id, name, shares]) => ({ id, name, shares }))
const byId = new Map(ANIMATIONS.map(a => [a.id, a]))

const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const byName = new Map(ANIMATIONS.map(a => [plain(a.name), a]))

/** The starter library's exercises, by name. Ones with no true match (climbing, handstand push-ups, ab wheel) are left out. */
export const STARTERS: Record<string, string> = {
  'Bench press': 'barbell-bench-press', 'Incline bench press': 'barbell-incline-bench-press',
  'Dumbbell bench press': 'dumbbell-bench-press', 'Incline dumbbell press': 'dumbbell-incline-bench-press',
  'Overhead press': 'barbell-overhead-press', 'Dumbbell shoulder press': 'standing-dumbbell-overhead-press',
  'Push-ups': 'push-up', Dips: 'parallel-bar-dips', 'Lateral raise': 'dumbbell-lateral-raise', 'Chest fly': 'dumbbell-chest-fly',
  'Cable crossover': 'cable-pec-fly', 'Triceps pushdown': 'cable-bar-pushdown', 'Skull crushers': 'ez-bar-skullcrusher',
  'Overhead triceps extension': 'dumbbell-seated-overhead-tricep-extension', 'Pike push-ups': 'pike-push-up',
  'Pull-ups': 'pull-ups', 'Chin-ups': 'chin-ups', 'Lat pulldown': 'lat-pulldown', 'Barbell row': 'barbell-bent-over-row',
  'Dumbbell row': 'dumbbell-row-unilateral', 'Seated cable row': 'machine-seated-cable-row', 'Inverted row': 'inverted-row',
  'Face pull': 'cable-rope-face-pulls', 'Rear delt fly': 'dumbbell-rear-delt-fly', Shrugs: 'dumbbell-shrug', 'Bicep curl': 'dumbbell-curl',
  'Barbell curl': 'barbell-curl', 'Hammer curl': 'dumbbell-hammer-curl', 'Wrist curl': 'dumbbell-wrist-curl', 'Dead hang': 'dead-hang',
  'Back squat': 'barbell-squat', 'Front squat': 'front-squat', 'Goblet squat': 'kettlebell-goblet-squat', 'Air squats': 'bodyweight-squat',
  'Bulgarian split squat': 'dumbbell-bulgarian-split-squat', 'Walking lunges': 'dumbbell-walking-lunges', 'Leg press': 'machine-leg-press',
  'Leg extension': 'machine-leg-extension', 'Box jumps': 'box-jump', 'Wall sit': 'wall-sit', 'Calf raise': 'standing-calf-raise-machine',
  Thrusters: 'barbell-thruster', Deadlift: 'barbell-deadlift', 'Romanian deadlift': 'barbell-romanian-deadlift', 'Hip thrust': 'barbell-hip-thrust',
  'Glute bridge': 'glute-bridge', 'Kettlebell swing': 'kettlebell-swing', 'Good morning': 'good-mornings', 'Leg curl': 'lying-leg-curl',
  'Back extension': 'back-extension', 'Power clean': 'power-clean-no-overhead-press', Burpees: 'burpee',
  "Farmer's carry": 'dumbbell-farmer-carry', 'Suitcase carry': 'kettlebell-suitcase-carry', 'Sled push': 'sled-push-pull',
  'Rowing machine': 'steady-state-rowing-machine', Plank: 'front-plank-on-elbows', 'Weighted plank': 'front-plank-on-elbows',
  'Side plank': 'elbow-side-plank', 'Hanging leg raise': 'hanging-leg-raise', Crunches: 'crunches', 'Russian twist': 'dumbbell-russian-twist',
  'Mountain climbers': 'mountain-climber', 'Dead bug': 'dead-bug', 'Hollow hold': 'hollow-body-hold', 'Cable crunch': 'kneeling-cable-crunch',
  Run: 'treadmill-run', 'Run intervals': 'running-intervals',
}
const starters = new Map(Object.entries(STARTERS).map(([name, id]) => [plain(name), id]))

/** The exercise's animation: the one you picked for it, else the match for its name. Undefined when there is none. */
export function animationFor(e: { name: string; animation?: string }): Animation | undefined {
  if (e.animation) return byId.get(e.animation)
  return byId.get(starters.get(plain(e.name)) ?? '') ?? byName.get(plain(e.name))
}

/** Every word has to be in the name; an empty search lists the ones sharing most words with `near` first. */
export function searchAnimations(q: string, near = ''): Animation[] {
  // Word stems, so "Push-ups" finds "Push Up".
  const words = (s: string) => plain(s).split(' ').filter(Boolean).map(w => w.replace(/s$/, ''))
  const wanted = words(q)
  if (wanted.length) return ANIMATIONS.filter(a => { const name = plain(a.name); return wanted.every(w => name.includes(w)) })
  const hints = words(near).filter(w => w.length > 1)
  const score = (a: Animation) => { const name = words(a.name); return hints.filter(w => name.includes(w)).length }
  return ANIMATIONS.map(a => ({ a, s: score(a) })).sort((x, y) => y.s - x.s).map(x => x.a)
}
