import { useReducedMotion } from 'react-native-reanimated'

// Shared motion presets. Every animated thing in the app pulls from here so the feel stays consistent.
export const springs = {
  snappy: { damping: 18, stiffness: 260, mass: 0.8 },
  bouncy: { damping: 10, stiffness: 180, mass: 0.9 },
} as const

export const durations = { fast: 160, normal: 260, slow: 420 } as const

export function useMotion() {
  return { reduce: useReducedMotion() }
}
