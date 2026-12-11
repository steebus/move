import type { ReactNode } from 'react'
import { Pressable, type StyleProp, Text, type ViewStyle } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated'
import { springs } from '@/motion'
import { theme } from '@/theme'

const AnimatedPressable = Animated.createAnimatedComponent(Pressable)

type Props = {
  label?: string
  children?: ReactNode
  onPress?: () => void
  kind?: 'primary' | 'secondary' | 'ghost' | 'danger'
  size?: 'md' | 'lg' | 'xl'
  disabled?: boolean
  style?: StyleProp<ViewStyle>
  accessibilityLabel?: string
}

/** Every tappable thing squishes a little: the press registers immediately, the spring plays around it. */
export function Button({ label, children, onPress, kind = 'primary', size = 'md', disabled, style, accessibilityLabel }: Props) {
  const scale = useSharedValue(1)
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }))
  const bg = { primary: theme.color.accent, secondary: theme.color.surface, ghost: 'transparent', danger: theme.color.danger }[kind]
  const fg = kind === 'primary' || kind === 'danger' ? theme.color.accentText : theme.color.text
  const pad = { md: 12, lg: 16, xl: 22 }[size]
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      disabled={disabled}
      onPress={onPress}
      onPressIn={() => { scale.value = withSpring(0.94, springs.snappy) }}
      onPressOut={() => { scale.value = withSpring(1, springs.bouncy) }}
      style={[
        {
          backgroundColor: bg, paddingVertical: pad, paddingHorizontal: pad + 8, borderRadius: theme.radius.pill,
          alignItems: 'center', justifyContent: 'center', minHeight: size === 'md' ? 44 : 56, opacity: disabled ? 0.5 : 1,
          borderWidth: kind === 'secondary' ? 1 : 0, borderColor: theme.color.line,
        },
        anim,
        style,
      ]}>
      {children ?? (
        <Text style={{ color: fg, fontWeight: '700', fontSize: size === 'xl' ? 22 : size === 'lg' ? 18 : 16 }}>{label}</Text>
      )}
    </AnimatedPressable>
  )
}
