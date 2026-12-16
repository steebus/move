import { Platform } from 'react-native'
import { Easing, FadeIn, FadeInDown, FadeOut, LinearTransition, useReducedMotion } from 'react-native-reanimated'

// Shared motion presets. Every animated thing in the app pulls from here so the feel stays consistent.
// The one motion law: smooth and flowing, never bouncy. Springs are critically damped (ratio ≈ 1: no overshoot), and
// timed motion eases out on a long tail, so things glide in and settle rather than snap or wobble.
const law = { damping: 30, stiffness: 220, mass: 1 } as const
export const ease = Easing.bezier(0.22, 1, 0.36, 1) // ease-out-quint: quick start, long soft landing
export const springs = { law, snappy: law, bouncy: law } as const // ponytail: old names kept as aliases so callers didn't churn

export const durations = { fast: 200, normal: 340, slow: 560 } as const

// Things arriving on screen don't spring: they ease in quickly and travel a few dp at most. Reanimated's
// `.springify()` defaults overshoot a long way and settle slowly, which read as a bounce, so nothing uses it.
const settle = { opacity: 0, transform: [{ translateY: 14 }] as [{ translateY: number }] }
// Web: Reanimated's layout animations pin each element absolutely at its first-measured size and can leave those
// styles behind, so text sized before the webfont swapped in overlaps its neighbours. The web build gets no
// entering/exiting/layout animations; presses and springs still run. ponytail: re-enable when Reanimated web clears its styles.
const native = Platform.OS !== 'web'
const on = <T,>(a: T) => (native ? a : undefined)
export const enter = {
  /** A list row or card. `i` staggers the first few rows a little; later ones arrive together. */
  item: (i = 0) => on(FadeInDown.duration(durations.normal).easing(ease).delay(Math.min(i, 8) * 40).withInitialValues(settle)),
  fade: on(FadeIn.duration(durations.normal).easing(ease)),
  /** A coach step or timer replacing the last one: a plain crossfade, no travel. */
  swap: on(FadeIn.duration(160).easing(ease)),
}
export const exit = { fade: on(FadeOut.duration(100)) }
export const layout = on(LinearTransition.duration(durations.normal).easing(ease))

export function useMotion() {
  return { reduce: useReducedMotion() }
}
