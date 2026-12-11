import type { Slug } from 'react-native-body-highlighter'
import type { Pattern } from '../../convex/schema'

// The body map's regions that are muscles (it also has head, hands, feet, knees and so on).
export const MUSCLES = [
  'chest', 'deltoids', 'biceps', 'triceps', 'forearm', 'trapezius', 'upper-back', 'lower-back', 'neck',
  'abs', 'obliques', 'gluteal', 'quadriceps', 'hamstring', 'adductors', 'calves', 'tibialis',
] as const satisfies readonly Slug[]
export type Muscle = (typeof MUSCLES)[number]

export const MUSCLE_LABELS: Record<Muscle, string> = {
  chest: 'Chest', deltoids: 'Shoulders', biceps: 'Biceps', triceps: 'Triceps', forearm: 'Forearms',
  trapezius: 'Traps', 'upper-back': 'Upper back', 'lower-back': 'Lower back', neck: 'Neck', abs: 'Abs',
  obliques: 'Obliques', gluteal: 'Glutes', quadriceps: 'Quads', hamstring: 'Hamstrings', adductors: 'Adductors',
  calves: 'Calves', tibialis: 'Shins',
}

export const isLowerBody = (p: Pattern) => p === 'squat' || p === 'hinge'
