import { useReducedMotion } from 'react-native-reanimated'

// Shared motion presets. Every animated thing in the app pulls from here so the feel stays consistent.
// The one motion law: a short spring with a single overshoot (damping ratio ≈ 0.65).
const law = { damping: 20, stiffness: 240, mass: 1 } as const
export const springs = { law, snappy: law, bouncy: law } as const // ponytail: old names kept as aliases so callers didn't churn

export const durations = { fast: 160, normal: 260, slow: 420 } as const

export function useMotion() {
  return { reduce: useReducedMotion() }
}
