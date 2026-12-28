import { useEffect } from 'react'
import { View } from 'react-native'
import Animated, { Easing, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated'
import Svg, { Circle, Line, Path } from 'react-native-svg'
import { Text } from '@/components/ui/Text'
import { numeral, theme } from '@/theme'

const AnimatedPath = Animated.createAnimatedComponent(Path)
const S = 240
const R = 104
const C = S / 2

/** A stopwatch ruled in pencil: the time already rested is hatched in, sweeping round to `endsAt`. */
export function RestRing({ endsAt, total, remaining, label, color = theme.color.accent, paused, size = S }: {
  size?: number;
  endsAt: number; total: number; remaining: number; label: string; color?: string; paused?: boolean
}) {
  const progress = useSharedValue(Math.max(0, (endsAt - Date.now()) / (total * 1000))) // 1 = full rest left
  // Paused, endsAt slides forward with the clock; only the time left matters, so hold the wedge where it is.
  const left = paused ? Math.round((endsAt - Date.now()) / 1000) : endsAt
  useEffect(() => {
    const ms = Math.max(0, endsAt - Date.now())
    progress.value = Math.min(1, ms / (total * 1000))
    if (!paused) progress.value = withTiming(0, { duration: ms, easing: Easing.linear })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, total, paused, progress])
  const wedge = useAnimatedProps(() => {
    const done = Math.min(0.9999, 1 - progress.value)
    const a = done * 2 * Math.PI - Math.PI / 2
    const x = C + R * Math.cos(a)
    const y = C + R * Math.sin(a)
    return { d: done <= 0 ? '' : `M ${C} ${C} L ${C} ${C - R} A ${R} ${R} 0 ${done > 0.5 ? 1 : 0} 1 ${x} ${y} Z` }
  })
  const ticks = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * 2 * Math.PI
    const r1 = i % 3 === 0 ? R - 16 : R - 10
    return <Line key={i} x1={C + r1 * Math.sin(a)} y1={C - r1 * Math.cos(a)} x2={C + R * Math.sin(a)} y2={C - R * Math.cos(a)} stroke={i % 3 === 0 ? theme.color.muted : theme.color.line} strokeWidth={2} />
  })
  return (
    <View style={{ alignItems: 'center', justifyContent: 'center' }} accessible accessibilityRole="timer" accessibilityLabel={`${label}: ${remaining} seconds left`}>
      <Svg width={size} height={size} viewBox={`0 0 ${S} ${S}`}>
        <AnimatedPath animatedProps={wedge} fill={color} opacity={0.16} />
        <Circle cx={C} cy={C} r={R} stroke={theme.color.line} strokeWidth={6} fill="none" />
        {ticks}
      </Svg>
      <View style={{ position: 'absolute', alignItems: 'center' }}>
        <Text style={[numeral(Math.round(84 * size / S)), { color }]}>
          {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}
        </Text>
        <Text style={{ fontWeight: '700', fontSize: 16, letterSpacing: 1.5, color: theme.color.muted }}>{label.toUpperCase()}</Text>
      </View>
    </View>
  )
}
