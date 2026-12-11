import { useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, { useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated'
import Svg, { Path } from 'react-native-svg'
import { durations, useMotion } from '@/motion'
import { theme } from '@/theme'

const AnimatedPath = Animated.createAnimatedComponent(Path)

/**
 * A loop drawn round something in red ballpoint, the way you'd circle a choice on paper: slightly tilted, a bit
 * wider than it is tall, and overshooting where the pen started. Pure and deterministic, so it doesn't wobble
 * between renders. Returns the path and its rough length (for drawing it in).
 */
export function penLoop(w: number, h: number, pad = 5): { d: string; length: number } {
  const cx = w / 2, cy = h / 2, rx = w / 2 + pad, ry = h / 2 + pad * 0.6
  const tilt = -0.05
  const pts: [number, number][] = []
  const turns = 2 * Math.PI + 0.55 // a little past closed
  for (let i = 0; i <= 48; i++) {
    const t = -2.4 + (i / 48) * turns
    const wob = 1 + 0.05 * Math.sin(3 * t + 1) - 0.035 * (i / 48) // drifts inward as the pen comes round
    const x = rx * wob * Math.cos(t), y = ry * wob * Math.sin(t)
    pts.push([cx + x * Math.cos(tilt) - y * Math.sin(tilt), cy + x * Math.sin(tilt) + y * Math.cos(tilt)])
  }
  let length = 0
  for (let i = 1; i < pts.length; i++) length += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')
  return { d, length }
}

/** Rings its parent (put it inside a box with position relative). Draws itself in quickly when `on` turns true. */
export function PenRing({ on, color = theme.color.red }: { on: boolean; color?: string }) {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  const { reduce } = useMotion()
  const drawn = useSharedValue(on ? 1 : 0)
  useEffect(() => {
    drawn.value = reduce ? (on ? 1 : 0) : withTiming(on ? 1 : 0, { duration: on ? durations.normal : 80 })
  }, [on, reduce, drawn])
  const loop = size ? penLoop(size.w, size.h) : null
  const props = useAnimatedProps(() => ({
    strokeDashoffset: (loop?.length ?? 0) * (1 - drawn.value),
    opacity: drawn.value > 0 ? 1 : 0,
  }))
  const pad = 8
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} onLayout={e => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {size && loop && (
        <Svg width={size.w + pad * 2} height={size.h + pad * 2} style={{ position: 'absolute', left: -pad, top: -pad }} viewBox={`${-pad} ${-pad} ${size.w + pad * 2} ${size.h + pad * 2}`}>
          <AnimatedPath d={loop.d} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={[loop.length, loop.length]} animatedProps={props} />
        </Svg>
      )}
    </View>
  )
}
