import { Platform } from 'react-native'
import { FadeIn, FadeInDown, FadeOut, LinearTransition, useReducedMotion } from 'react-native-reanimated'

// Shared motion presets. Every animated thing in the app pulls from here so the feel stays consistent.
// The one motion law: a short spring with a single overshoot (damping ratio ≈ 0.65), for presses and toggles.
const law = { damping: 20, stiffness: 240, mass: 1 } as const
export const springs = { law, snappy: law, bouncy: law } as const // ponytail: old names kept as aliases so callers didn't churn

export const durations = { fast: 160, normal: 260, slow: 420 } as const

// Things arriving on screen don't spring: they ease in quickly and travel a few dp at most. Reanimated's
// `.springify()` defaults overshoot a long way and settle slowly, which read as a bounce, so nothing uses it.
const settle = { opacity: 0, transform: [{ translateY: 6 }] as [{ translateY: number }] }
// Web: Reanimated's layout animations pin each element absolutely at its first-measured size and can leave those
// styles behind, so text sized before the webfont swapped in overlaps its neighbours. The web build gets no
// entering/exiting/layout animations; presses and springs still run. ponytail: re-enable when Reanimated web clears its styles.
const native = Platform.OS !== 'web'
const on = <T,>(a: T) => (native ? a : undefined)
export const enter = {
  /** A list row or card. `i` staggers the first few rows a little; later ones arrive together. */
  item: (i = 0) => on(FadeInDown.duration(durations.fast).delay(Math.min(i, 6) * 25).withInitialValues(settle)),
  fade: on(FadeIn.duration(durations.fast)),
  /** A coach step or timer replacing the last one: a plain crossfade, no travel. */
  swap: on(FadeIn.duration(120)),
}
export const exit = { fade: on(FadeOut.duration(100)) }
export const layout = on(LinearTransition.duration(durations.fast))

export function useMotion() {
  return { reduce: useReducedMotion() }
}
