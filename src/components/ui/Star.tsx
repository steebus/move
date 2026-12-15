import { MaterialCommunityIcons } from '@expo/vector-icons'
import { useEffect, useState } from 'react'
import { Pressable } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated'
import { haptic } from '@/platform'
import { springs, useMotion } from '@/motion'
import { theme } from '@/theme'

/**
 * Favourite toggle. Flips at once (the write follows), with one short spring pop when it turns on; reduce-motion
 * gets the flip without the pop.
 */
export function Star({ on, onChange, label, size = 26 }: { on: boolean; onChange: (on: boolean) => void; label: string; size?: number }) {
  const [shown, setShown] = useState(on)
  useEffect(() => setShown(on), [on])
  const { reduce } = useMotion()
  const scale = useSharedValue(1)
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }))
  return (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: shown }} accessibilityLabel={`Favourite: ${label}`} hitSlop={8}
      onPress={() => {
        const next = !shown
        setShown(next)
        if (next) haptic('light')
        if (next && !reduce) scale.value = withSequence(withTiming(1.25, { duration: 90 }), withSpring(1, springs.law))
        onChange(next)
      }}
      style={({ pressed }) => ({ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22, backgroundColor: pressed ? theme.color.soft : 'transparent' })}>
      <Animated.View style={style}>
        <MaterialCommunityIcons name={shown ? 'star' : 'star-outline'} size={size} color={shown ? theme.color.accent : theme.color.muted} />
      </Animated.View>
    </Pressable>
  )
}
