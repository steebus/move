import { Pressable, Text } from 'react-native'
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated'
import { springs } from '@/motion'
import { theme } from '@/theme'

const AnimatedPressable = Animated.createAnimatedComponent(Pressable)

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress?: () => void }) {
  const style = useAnimatedStyle(() => ({ transform: [{ scale: withSpring(selected ? 1.04 : 1, springs.bouncy) }] }))
  return (
    <AnimatedPressable
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      style={[{
        paddingHorizontal: 14, paddingVertical: 8, borderRadius: theme.radius.pill, minHeight: 36, justifyContent: 'center',
        backgroundColor: selected ? theme.color.accent : theme.color.surface, borderWidth: 1, borderColor: selected ? theme.color.accent : theme.color.line,
      }, style]}>
      <Text style={{ color: selected ? theme.color.accentText : theme.color.text, fontWeight: '600' }}>{label}</Text>
    </AnimatedPressable>
  )
}
