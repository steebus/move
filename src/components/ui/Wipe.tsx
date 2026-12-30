import { router } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import Animated, { Easing, interpolate, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated'
import type { ActivityKind } from '@/lib/activity'
import { type Href, kindOfHref } from '@/lib/nav'
import { ease, useMotion } from '@/motion'
import { theme } from '@/theme'

// A page change as a curtain of colour: a bright band leads, the deep colour follows and covers the screen, the
// page swaps underneath, and both flow on up and away. The colour is the destination's activity kind.
let play: ((colours: readonly [string, string], swap: () => void) => void) | null = null
const COVER_MS = 240 // the swap waits this long; the tap's feedback (press, wipe) starts on the first frame
const REVEAL_MS = 460
const ROUND = 56 // curved leading and trailing edges

/** Go forward to a page with a wipe in its activity's colour (or cobalt). Without the wipe layer, or with reduce-motion, a plain push. */
export function go(href: Href, kind?: ActivityKind | null) {
  const push = () => router.push(href as Parameters<typeof router.push>[0])
  if (!play) return push()
  play(theme.kind[kind ?? kindOfHref(href) ?? 'workout'], push)
}

/** Mounted once, over the whole app. */
export function WipeLayer() {
  const { reduce } = useMotion()
  const { height } = useWindowDimensions()
  const p = useSharedValue(0) // 0 below the screen → 1 covering → 2 gone above
  const [colours, setColours] = useState<readonly [string, string]>(theme.kind.workout)
  const swapRef = useRef<() => void>(() => {})

  useEffect(() => {
    const covered = () => {
      swapRef.current()
      p.value = withDelay(60, withTiming(2, { duration: REVEAL_MS, easing: ease }))
    }
    play = reduce ? null : (c, swap) => {
      swapRef.current = swap
      setColours(c)
      p.value = 0
      p.value = withTiming(1, { duration: COVER_MS, easing: Easing.bezier(0.45, 0, 0.55, 1) }, done => { if (done) runOnJS(covered)() })
    }
    return () => { play = null }
  }, [reduce, p])

  const span = height + ROUND * 2
  const useLayer = (lead: number) => useAnimatedStyle(() => {
    const v = Math.min(2, p.value + lead)
    return { transform: [{ translateY: interpolate(v, [0, 1, 2], [span, -ROUND, -span - ROUND]) }], opacity: p.value === 0 || p.value === 2 ? 0 : 1 }
  })
  const bright = useLayer(0.14)
  const deep = useLayer(0)
  return (
    // Clipped: the bands overhang the screen, and a phone browser would widen the whole page (and every sheet) to fit them.
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
      <Animated.View style={[styles.band, { height: span, backgroundColor: colours[1] }, bright]} />
      <Animated.View style={[styles.band, { height: span, backgroundColor: colours[0] }, deep]} />
    </View>
  )
}

const styles = StyleSheet.create({ band: { position: 'absolute', left: -ROUND, right: -ROUND, borderRadius: ROUND * 2 } })
