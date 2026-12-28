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
