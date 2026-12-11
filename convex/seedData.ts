import type { Infer } from 'convex/values'
import type { exerciseType, pattern, track } from './schema'

type Seed = {
  name: string
  equipment: string
  tracks: Infer<typeof track>[]
  primaryMuscles: string[]
  secondaryMuscles: string[]
  type: Infer<typeof exerciseType>
  pattern: Infer<typeof pattern>
}

const RW: Seed['tracks'] = ['reps', 'weight']
const R: Seed['tracks'] = ['reps']
const T: Seed['tracks'] = ['time']

// [name, equipment, tracks, primary, secondary, type, pattern]
const rows: [string, string, Seed['tracks'], string[], string[], Seed['type'], Seed['pattern']][] = [
  // Push
  ['Bench press', 'Barbell', RW, ['chest'], ['triceps', 'deltoids'], 'compound', 'push'],
  ['Incline bench press', 'Barbell', RW, ['chest', 'deltoids'], ['triceps'], 'compound', 'push'],
  ['Dumbbell bench press', 'Dumbbells', RW, ['chest'], ['triceps', 'deltoids'], 'compound', 'push'],
  ['Incline dumbbell press', 'Dumbbells', RW, ['chest', 'deltoids'], ['triceps'], 'compound', 'push'],
  ['Overhead press', 'Barbell', RW, ['deltoids'], ['triceps', 'trapezius'], 'compound', 'push'],
  ['Dumbbell shoulder press', 'Dumbbells', RW, ['deltoids'], ['triceps'], 'compound', 'push'],
  ['Push-ups', 'Bodyweight', R, ['chest'], ['triceps', 'deltoids', 'abs'], 'compound', 'push'],
  ['Dips', 'Bodyweight', RW, ['chest', 'triceps'], ['deltoids'], 'compound', 'push'],
  ['Lateral raise', 'Dumbbells', RW, ['deltoids'], [], 'isolation', 'push'],
  ['Chest fly', 'Dumbbells', RW, ['chest'], ['deltoids'], 'isolation', 'push'],
  ['Cable crossover', 'Cable', RW, ['chest'], ['deltoids'], 'isolation', 'push'],
  ['Triceps pushdown', 'Cable', RW, ['triceps'], [], 'isolation', 'push'],
  ['Skull crushers', 'EZ bar', RW, ['triceps'], [], 'isolation', 'push'],
  ['Overhead triceps extension', 'Dumbbell', RW, ['triceps'], [], 'isolation', 'push'],
  ['Pike push-ups', 'Bodyweight', R, ['deltoids'], ['triceps', 'chest'], 'compound', 'push'],
  ['Handstand push-ups', 'Bodyweight', R, ['deltoids'], ['triceps', 'trapezius'], 'compound', 'push'],
  // Pull
  ['Pull-ups', 'Bodyweight', RW, ['upper-back'], ['biceps', 'forearm'], 'compound', 'pull'],
  ['Chin-ups', 'Bodyweight', RW, ['upper-back', 'biceps'], ['forearm'], 'compound', 'pull'],
  ['Lat pulldown', 'Cable', RW, ['upper-back'], ['biceps'], 'compound', 'pull'],
  ['Barbell row', 'Barbell', RW, ['upper-back'], ['biceps', 'lower-back', 'trapezius'], 'compound', 'pull'],
  ['Dumbbell row', 'Dumbbell', RW, ['upper-back'], ['biceps', 'trapezius'], 'compound', 'pull'],
  ['Seated cable row', 'Cable', RW, ['upper-back'], ['biceps', 'trapezius'], 'compound', 'pull'],
  ['Inverted row', 'Bodyweight', R, ['upper-back'], ['biceps'], 'compound', 'pull'],
  ['Face pull', 'Cable', RW, ['deltoids', 'trapezius'], ['upper-back'], 'isolation', 'pull'],
  ['Rear delt fly', 'Dumbbells', RW, ['deltoids'], ['upper-back'], 'isolation', 'pull'],
  ['Shrugs', 'Dumbbells', RW, ['trapezius'], ['forearm'], 'isolation', 'pull'],
  ['Bicep curl', 'Dumbbells', RW, ['biceps'], ['forearm'], 'isolation', 'pull'],
  ['Barbell curl', 'Barbell', RW, ['biceps'], ['forearm'], 'isolation', 'pull'],
  ['Hammer curl', 'Dumbbells', RW, ['biceps', 'forearm'], [], 'isolation', 'pull'],
  ['Wrist curl', 'Dumbbell', RW, ['forearm'], [], 'isolation', 'pull'],
  ['Dead hang', 'Bar', T, ['forearm'], ['upper-back'], 'isolation', 'pull'],
  // Squat
  ['Back squat', 'Barbell', RW, ['quadriceps', 'gluteal'], ['adductors', 'lower-back'], 'compound', 'squat'],
  ['Front squat', 'Barbell', RW, ['quadriceps'], ['gluteal', 'abs'], 'compound', 'squat'],
  ['Goblet squat', 'Kettlebell', RW, ['quadriceps', 'gluteal'], ['abs'], 'compound', 'squat'],
  ['Air squats', 'Bodyweight', R, ['quadriceps', 'gluteal'], [], 'compound', 'squat'],
  ['Bulgarian split squat', 'Dumbbells', RW, ['quadriceps', 'gluteal'], ['adductors'], 'compound', 'squat'],
  ['Walking lunges', 'Dumbbells', RW, ['quadriceps', 'gluteal'], ['hamstring'], 'compound', 'squat'],
  ['Leg press', 'Machine', RW, ['quadriceps', 'gluteal'], [], 'compound', 'squat'],
  ['Leg extension', 'Machine', RW, ['quadriceps'], [], 'isolation', 'squat'],
  ['Box jumps', 'Box', R, ['quadriceps', 'gluteal'], ['calves'], 'compound', 'squat'],
  ['Wall sit', 'Bodyweight', T, ['quadriceps'], ['gluteal'], 'isolation', 'squat'],
  ['Calf raise', 'Machine', RW, ['calves'], [], 'isolation', 'squat'],
  ['Thrusters', 'Barbell', RW, ['quadriceps', 'deltoids'], ['gluteal', 'triceps'], 'compound', 'squat'],
  // Hinge
  ['Deadlift', 'Barbell', RW, ['hamstring', 'gluteal', 'lower-back'], ['upper-back', 'trapezius', 'forearm'], 'compound', 'hinge'],
  ['Romanian deadlift', 'Barbell', RW, ['hamstring', 'gluteal'], ['lower-back'], 'compound', 'hinge'],
  ['Hip thrust', 'Barbell', RW, ['gluteal'], ['hamstring'], 'compound', 'hinge'],
  ['Glute bridge', 'Bodyweight', R, ['gluteal'], ['hamstring'], 'isolation', 'hinge'],
  ['Kettlebell swing', 'Kettlebell', RW, ['gluteal', 'hamstring'], ['lower-back', 'deltoids'], 'compound', 'hinge'],
  ['Good morning', 'Barbell', RW, ['hamstring', 'lower-back'], ['gluteal'], 'compound', 'hinge'],
  ['Leg curl', 'Machine', RW, ['hamstring'], [], 'isolation', 'hinge'],
  ['Back extension', 'Bench', RW, ['lower-back'], ['gluteal', 'hamstring'], 'isolation', 'hinge'],
  ['Power clean', 'Barbell', RW, ['hamstring', 'gluteal', 'trapezius'], ['quadriceps', 'deltoids'], 'compound', 'hinge'],
  ['Burpees', 'Bodyweight', R, ['quadriceps', 'chest'], ['deltoids', 'abs', 'triceps'], 'compound', 'hinge'],
  // Carry
  ["Farmer's carry", 'Dumbbells', ['distance', 'weight'], ['forearm', 'trapezius'], ['abs', 'gluteal'], 'compound', 'carry'],
  ['Suitcase carry', 'Kettlebell', ['distance', 'weight'], ['obliques', 'forearm'], ['trapezius'], 'compound', 'carry'],
  ['Sled push', 'Sled', ['distance', 'weight'], ['quadriceps', 'gluteal'], ['calves'], 'compound', 'carry'],
  ['Rowing machine', 'Rower', ['distance', 'time'], ['upper-back', 'quadriceps'], ['biceps', 'hamstring'], 'compound', 'carry'],
  // Core
  ['Plank', 'Bodyweight', T, ['abs'], ['obliques', 'deltoids'], 'isolation', 'core'],
  ['Weighted plank', 'Plate', ['time', 'weight'], ['abs'], ['obliques', 'deltoids'], 'isolation', 'core'],
  ['Side plank', 'Bodyweight', T, ['obliques'], ['abs'], 'isolation', 'core'],
  ['Hanging leg raise', 'Bar', R, ['abs'], ['obliques', 'forearm'], 'isolation', 'core'],
  ['Crunches', 'Bodyweight', R, ['abs'], [], 'isolation', 'core'],
  ['Russian twist', 'Plate', RW, ['obliques'], ['abs'], 'isolation', 'core'],
  ['Mountain climbers', 'Bodyweight', T, ['abs'], ['deltoids', 'quadriceps'], 'compound', 'core'],
  ['Ab wheel rollout', 'Ab wheel', R, ['abs'], ['upper-back', 'deltoids'], 'isolation', 'core'],
  ['Dead bug', 'Bodyweight', R, ['abs'], ['obliques'], 'isolation', 'core'],
  ['Hollow hold', 'Bodyweight', T, ['abs'], ['obliques'], 'isolation', 'core'],
  ['Cable crunch', 'Cable', RW, ['abs'], ['obliques'], 'isolation', 'core'],
  // Climbing gym. Boulders count problems topped as reps; the circuit wall and hangs are for time.
  ['Circuit wall', 'Climbing wall', T, ['forearm'], ['biceps', 'upper-back'], 'compound', 'pull'],
  ['Easy climbs', 'Climbing wall', T, ['forearm'], ['biceps', 'upper-back'], 'compound', 'pull'],
  ['Easy boulders', 'Climbing wall', R, ['forearm'], ['upper-back', 'biceps'], 'compound', 'pull'],
  ['Moderate boulders', 'Climbing wall', R, ['forearm', 'upper-back'], ['biceps', 'abs'], 'compound', 'pull'],
  ['Hard boulders', 'Climbing wall', R, ['forearm', 'upper-back'], ['biceps', 'abs', 'deltoids'], 'compound', 'pull'],
  ['Hangboard repeaters', 'Hangboard', ['time', 'weight'], ['forearm'], ['biceps', 'upper-back'], 'compound', 'pull'],
  ['Max hangs', 'Hangboard', ['time', 'weight'], ['forearm'], ['biceps', 'upper-back'], 'compound', 'pull'],
  ['Campus ladders', 'Campus board', R, ['forearm', 'upper-back'], ['biceps'], 'compound', 'pull'],
  // Running: logged like any exercise (distance and time), so a run can sit in a workout.
  ['Run', 'Running', ['distance', 'time'], ['quadriceps', 'hamstring', 'calves'], ['gluteal'], 'compound', 'carry'],
  ['Run intervals', 'Running', ['distance', 'time'], ['quadriceps', 'hamstring', 'calves'], ['gluteal'], 'compound', 'carry'],
]

const NOTES: Record<string, string> = {
  'Circuit wall': 'Laps of the circuit wall. Steady, never pumped out.',
  'Easy boulders': 'Problems well below your limit (blue, purple). Reps = problems topped.',
  'Moderate boulders': 'Problems you top in a few goes (green, orange). Reps = problems topped.',
  'Hard boulders': 'Problems at your limit (orange, red). Reps = problems topped. Rest fully between.',
  'Max hangs': 'Hardest edge you can hold for the time. Add weight when it gets easy.',
  'Run intervals': 'Fast repeats with easy jogs between.',
}

export const SEED_EXERCISES: (Seed & { notes: string })[] = rows.map(([name, equipment, tracks, primaryMuscles, secondaryMuscles, type, p]) => ({
  name, notes: NOTES[name] ?? '', equipment, tracks, primaryMuscles, secondaryMuscles, type, pattern: p,
}))
