import { type ReactNode, useState } from 'react'
import { Pressable, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated'
import { Text } from '@/components/ui/Text'
import { springs } from '@/motion'
import { theme } from '@/theme'

const AnimatedPressable = Animated.createAnimatedComponent(Pressable)

type Props = {
  label?: string
  children?: ReactNode
  onPress?: () => void
  kind?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'next'
  size?: 'md' | 'lg' | 'xl'
  disabled?: boolean
  style?: StyleProp<ViewStyle>
  accessibilityLabel?: string
}

const look = {
  primary: { bg: theme.color.accent, hover: theme.color.accentPress, ink: theme.color.accentText, edge: undefined },
  next: { bg: theme.color.highlight, hover: theme.color.highlightPress, ink: theme.color.ink, edge: undefined },
  secondary: { bg: theme.color.surface, hover: theme.color.soft, ink: theme.color.accent, edge: theme.color.line },
  ghost: { bg: 'transparent', hover: theme.color.soft, ink: theme.color.accent, edge: undefined },
  danger: { bg: theme.color.surface, hover: theme.color.dangerSoft, ink: theme.color.red, edge: theme.color.dangerEdge },
} as const

/**
 * primary: solid cobalt, one per view. next: volt, for the step you're most likely to take next.
 * secondary: white on a hairline. ghost: cobalt lettering. danger: red lettering.
 * The press registers at once; the squish springs around it.
 */
export function Button({ label, children, onPress, kind = 'primary', size = 'md', disabled, style, accessibilityLabel }: Props) {
  const [hover, setHover] = useState(false)
  const scale = useSharedValue(1)
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }))
  const l = look[kind]
  const pad = { md: 8, lg: 11, xl: 15 }[size]
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      hitSlop={size === 'md' ? 4 : undefined} // smaller to look at, still a 48 dp target
      onPress={onPress}
      onHoverIn={() => setHover(true)}
      onHoverOut={() => setHover(false)}
      onPressIn={() => { scale.value = withSpring(0.96, springs.law) }}
      onPressOut={() => { scale.value = withSpring(1, springs.law) }}
      style={[
        {
          backgroundColor: hover && !disabled ? l.hover : l.bg,
          borderWidth: l.edge ? 1 : 0, borderColor: l.edge,
          paddingVertical: pad, paddingHorizontal: kind === 'ghost' ? 12 : pad + 8,
          borderRadius: size === 'md' ? theme.radius.sm : theme.radius.md, alignItems: 'center', justifyContent: 'center',
          minHeight: { md: 40, lg: 50, xl: 62 }[size], opacity: disabled ? 0.45 : 1,
        },
        anim,
        style,
      ]}>
      {children ?? (
        <Text numberOfLines={1} style={{ color: l.ink, fontWeight: '700', fontSize: { md: 15, lg: 18, xl: 22 }[size] }}>
          {label}
        </Text>
      )}
    </AnimatedPressable>
  )
}
