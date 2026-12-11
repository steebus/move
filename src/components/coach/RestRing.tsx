import { useEffect } from 'react'
import { Text, View } from 'react-native'
import Animated, { Easing, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated'
import Svg, { Circle } from 'react-native-svg'
import { theme } from '@/theme'

const AnimatedCircle = Animated.createAnimatedComponent(Circle)
const R = 90
const C = 2 * Math.PI * R

/** A ring that drains smoothly from `total` to zero, ending at `endsAt`. */
export function RestRing({ endsAt, total, remaining, label, color = theme.color.accent }: {
  endsAt: number; total: number; remaining: number; label: string; color?: string
}) {
  const progress = useSharedValue(Math.max(0, (endsAt - Date.now()) / (total * 1000)))
  useEffect(() => {
    const left = Math.max(0, endsAt - Date.now())
    progress.value = Math.min(1, left / (total * 1000))
    progress.value = withTiming(0, { duration: left, easing: Easing.linear })
  }, [endsAt, total, progress])
  const props = useAnimatedProps(() => ({ strokeDashoffset: C * (1 - progress.value) }))
  return (
    <View style={{ alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={220} height={220} viewBox="0 0 220 220">
        <Circle cx={110} cy={110} r={R} stroke={theme.color.line} strokeWidth={14} fill="none" />
        <AnimatedCircle
          cx={110} cy={110} r={R} stroke={color} strokeWidth={14} fill="none" strokeLinecap="round"
          strokeDasharray={C} animatedProps={props} transform="rotate(-90 110 110)"
        />
      </Svg>
      <View style={{ position: 'absolute', alignItems: 'center' }}>
        <Text style={{ fontSize: 56, fontWeight: '800', color: theme.color.text, fontVariant: ['tabular-nums'] }}>
          {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}
        </Text>
        <Text style={{ color: theme.color.muted, fontWeight: '600' }}>{label}</Text>
      </View>
    </View>
  )
}
