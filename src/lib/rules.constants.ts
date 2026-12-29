// The tuning file for every "smart" rule. Values from the spec's research section.
export const GOALS = {
  strength: { reps: { min: 3, max: 6 }, loadPct: [0.85, 1.0], restAfterRoundSec: 150, restBetweenSec: 60 },
  hypertrophy: { reps: { min: 6, max: 12 }, loadPct: [0.65, 0.85], restAfterRoundSec: 90, restBetweenSec: 30 },
  endurance: { reps: { min: 15, max: 20 }, loadPct: [0, 0.65], restAfterRoundSec: 45, restBetweenSec: 15 },
} as const
// Working sets per exercise in a generated workout.
// Working load as a share of estimated 1RM, and how timed/distance work scales, per goal.
export const LOAD_PCT = { strength: 0.85, hypertrophy: 0.72, endurance: 0.55 } as const
export const VOLUME_SCALE = { strength: 0.8, hypertrophy: 1, endurance: 1.25 } as const
export const GOAL_SETS = { strength: 5, hypertrophy: 3, endurance: 2 } as const
export const NO_GOAL_REST = { restBetweenSec: 60, restAfterRoundSec: 90 }
export const WEEKLY_SETS = { min: 10, max: 20 }
export const SECONDARY_CREDIT = 0.5
// The fewest reps that keep the weight the same, by the top of the rep target; fewer means a lighter weight next time.
// Working to 6: 6 or more goes up, 4 or 5 stays, 3 or fewer comes down. Other ranges use their own bottom.
export const HOLD_FROM: Record<number, number> = { 6: 4 }
export const SIX_REPS = { kind: 'range', min: HOLD_FROM[6], max: 6 } as const // what the exercise page recommends for
export const INCREMENT_KG = { upper: 2.5, lower: 5 } // lower = squat | hinge patterns
// Heat levels for the "recent" (72 h) window, by raw set count: ≤ low → 1, ≤ mid → 2, more → 3.
export const RECENT_LEVELS = { low: 3, mid: 8 }
// Estimating how long a workout takes (src/lib/workoutStats.ts): seconds per rep, a set with no time or rep
// target, a set to failure, and how many rounds an open-ended block is guessed at.
export const ESTIMATE = { secPerRep: 3, setSec: 40, failureSec: 45, openRounds: 3 }
// How hard one workout hits a muscle, by hard sets in it (primary 1, secondary SECONDARY_CREDIT): ≤ low → light,
// ≤ mid → medium, more → heavy.
export const WORKOUT_LEVELS = { low: 3, mid: 6 }

// Programs (src/lib/program.ts). A deload closes each block of hard weeks (Bell et al. 2023,
// https://pmc.ncbi.nlm.nih.gov/articles/PMC10511399). How many weeks is my call: sooner the heavier the training.
export const DELOAD_EVERY = { strength: 4, hypertrophy: 5, endurance: 6 } as const
// A deload week: half the sets, a tenth off the weight, and long single efforts (a run) cut to 60%.
export const DELOAD = { sets: 0.5, load: 0.9, effort: 0.6 }
// Extra sets per exercise by weeks since the last deload (1st, 2nd, …; the last value carries on). Strength adds
// weight, not sets.
export const SET_RAMP = { strength: [0], hypertrophy: [0, 0, 1, 1, 2], endurance: [0, 0, 1] } as const
export const EFFORT_STEP = 0.05 // time and distance grow this much once the last target was met

// Noticing trouble (src/lib/adapt.ts).
export const ADAPT = {
  sessions: 3, // compare the last three sessions on an exercise with up to three before them
  gain: 0.01, // less than 1% better = no progress
  slip: 0.05, // 5% worse = going backwards
  heavyWeeks: 2, // a muscle over WEEKLY_SETS.max this many weeks running is overloaded
  lowFeeling: 2.5, // average of the last three sessions' feeling (1–5) at or under this = run down
  reset: 0.9, // back off to this share of the working weight, then build up again
  quietDays: 14, // a dismissed suggestion stays away this long
}

// Working out what to load (src/lib/equipment.ts). A logged bar weight includes the bar.
export const BAR_KG = { barbell: 20, ez: 10 } as const
export const PLATES_KG = [25, 20, 15, 10, 5, 2.5, 1.25] as const

// Guessing a lift you haven't done from ones like it (src/lib/alike.ts). `ratio` is a typical 1RM as a share of the
// family's main lift, as logged: per dumbbell for a pair. Rounded rules of thumb of mine, not study results.
// Exercises in the same `group` are near-copies; only the family in common is a looser match. Bodyweight lifts are
// left out, as their logged weight is only what's added.
export const KIN: Record<string, { family: string; group: string; ratio: number }> = {
  'bench press': { family: 'press', group: 'flat', ratio: 1 },
  'dumbbell bench press': { family: 'press', group: 'flat', ratio: 0.4 },
  'incline bench press': { family: 'press', group: 'incline', ratio: 0.8 },
  'incline dumbbell press': { family: 'press', group: 'incline', ratio: 0.33 },
  'overhead press': { family: 'press', group: 'overhead', ratio: 0.62 },
  'dumbbell shoulder press': { family: 'press', group: 'overhead', ratio: 0.26 },
  'skull crushers': { family: 'triceps', group: 'extension', ratio: 1 },
  'overhead triceps extension': { family: 'triceps', group: 'extension', ratio: 0.8 },
  'triceps pushdown': { family: 'triceps', group: 'pushdown', ratio: 1.1 },
  'barbell curl': { family: 'curl', group: 'curl', ratio: 1 },
  'bicep curl': { family: 'curl', group: 'curl', ratio: 0.42 },
  'hammer curl': { family: 'curl', group: 'hammer', ratio: 0.46 },
  'barbell row': { family: 'row', group: 'row', ratio: 1 },
  'dumbbell row': { family: 'row', group: 'row', ratio: 0.45 },
  'seated cable row': { family: 'row', group: 'row', ratio: 1 },
  'lat pulldown': { family: 'row', group: 'pulldown', ratio: 0.95 },
  'back squat': { family: 'squat', group: 'squat', ratio: 1 },
  'front squat': { family: 'squat', group: 'squat', ratio: 0.82 },
  'goblet squat': { family: 'squat', group: 'goblet', ratio: 0.4 },
  'bulgarian split squat': { family: 'squat', group: 'single leg', ratio: 0.27 },
  'walking lunges': { family: 'squat', group: 'single leg', ratio: 0.25 },
  'leg press': { family: 'squat', group: 'leg press', ratio: 1.9 },
  'deadlift': { family: 'hinge', group: 'deadlift', ratio: 1 },
  'romanian deadlift': { family: 'hinge', group: 'stiff', ratio: 0.8 },
  'good morning': { family: 'hinge', group: 'stiff', ratio: 0.45 },
  'hip thrust': { family: 'hinge', group: 'thrust', ratio: 1 },
}
// The same for your own exercises, which aren't in KIN: only by what's held, for the same muscles and movement.
export const HELD: Record<string, number> = { barbell: 1, 'ez bar': 0.95, dumbbells: 0.42 }
// How far to trust a guess, 0–1. A rough score, not a probability.
export const TRUST = {
  group: 0.9, family: 0.6, muscles: 0.5, // how alike the two are
  stack: 0.8, // times this if either is a machine or cable: they all load differently
  highReps: 0.85, // times this if the 1RM came from more than 10 reps, where Epley drifts
  disagree: 0.8, // times this if the like exercises point more than 25% apart
  high: 0.75, medium: 0.5, // labels; under `medium` is low
}
