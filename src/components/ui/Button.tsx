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

/**
 * primary: the solid marker block. secondary: a box ruled in pencil. ghost: lettering only. danger: red ballpoint.
 * next: a ruled box washed in highlighter, for the step you're most likely to take next when it isn't the main action.
 * The press registers at once; the squish springs around it.
 */
export function Button({ label, children, onPress, kind = 'primary', size = 'md', disabled, style, accessibilityLabel }: Props) {
  const [hover, setHover] = useState(false)
  const scale = useSharedValue(1)
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }))
  const solid = kind === 'primary'
  const ink = kind === 'danger' ? theme.color.red : theme.color.text
  const pad = { md: 10, lg: 14, xl: 20 }[size]
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      onHoverIn={() => setHover(true)}
      onHoverOut={() => setHover(false)}
      onPressIn={() => { scale.value = withSpring(0.96, springs.snappy) }}
      onPressOut={() => { scale.value = withSpring(1, springs.bouncy) }}
      style={[
        {
          backgroundColor: solid ? (hover ? '#3A403E' : theme.color.accent) : kind === 'next' ? theme.color.highlight : hover ? theme.color.shade : 'transparent',
          borderWidth: kind === 'secondary' || kind === 'danger' || kind === 'next' ? theme.rule : 0, borderColor: ink,
          paddingVertical: pad, paddingHorizontal: kind === 'ghost' ? theme.space.sm : pad + 10,
          borderRadius: theme.radius.sm, alignItems: 'center', justifyContent: 'center',
          minHeight: { md: 48, lg: 60, xl: 76 }[size], opacity: disabled ? 0.45 : 1,
        },
        anim,
        style,
      ]}>
      {children ?? (
        <Text style={{
          color: solid ? theme.color.accentText : ink, fontWeight: size === 'md' ? '600' : '700',
          fontSize: { md: 17, lg: 22, xl: 28 }[size], textDecorationLine: kind === 'ghost' ? 'underline' : 'none',
        }}>
          {label}
        </Text>
      )}
    </AnimatedPressable>
  )
}
