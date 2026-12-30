import { useEffect } from 'react'
import { Pressable, View } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { Text } from '@/components/ui/Text'
import { durations, ease, useMotion } from '@/motion'
import { theme } from '@/theme'

const TRAVEL = 18

/** A yes-or-no choice: a label with a switch after it. The whole line takes the tap. */
export function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) {
  const { reduce } = useMotion()
  const p = useSharedValue(on ? 1 : 0)
  useEffect(() => { p.value = reduce ? Number(on) : withTiming(Number(on), { duration: durations.fast, easing: ease }) }, [on, reduce, p])
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: p.value * TRAVEL }] }))
  return (
    <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: on }} aria-checked={on} onPress={() => onChange(!on)}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm, minHeight: 44, alignSelf: 'flex-start', opacity: pressed ? 0.7 : 1 })}>
      <Text style={{ fontSize: 15, fontWeight: '600', flexShrink: 1 }}>{label}</Text>
      <View style={{ width: 44, height: 26, borderRadius: 13, padding: 3, backgroundColor: on ? theme.color.accent : theme.color.outline }}>
        <Animated.View style={[{ width: 20, height: 20, borderRadius: 10, backgroundColor: '#FFFFFF' }, knob]} />
      </View>
    </Pressable>
  )
}
