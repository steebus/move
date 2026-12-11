import { Pressable } from 'react-native'
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated'
import { Text } from '@/components/ui/Text'
import { springs } from '@/motion'
import { theme } from '@/theme'

const AnimatedPressable = Animated.createAnimatedComponent(Pressable)

/** A lettered choice: the chosen one is inked and underlined, the rest stay light pencil. */
export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress?: () => void }) {
  const line = useAnimatedStyle(() => ({ transform: [{ scaleX: withSpring(selected ? 1 : 0, springs.bouncy) }] }))
  return (
    <AnimatedPressable
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      style={{ paddingHorizontal: theme.space.sm, minHeight: 44, justifyContent: 'center' }}>
      <Text style={{ fontSize: 17, color: selected ? theme.color.text : theme.color.muted, fontWeight: selected ? '700' : '500' }}>{label}</Text>
      <Animated.View style={[{ height: 2.5, backgroundColor: theme.color.text, marginTop: 2 }, line]} />
    </AnimatedPressable>
  )
}
