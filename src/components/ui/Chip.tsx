import { Pressable } from 'react-native'
import { Text } from '@/components/ui/Text'
import { theme } from '@/theme'

/** A pill choice: chosen is cobalt-filled, the rest sit quiet on a hairline. */
export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress?: () => void }) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      style={({ pressed }) => ({
        paddingHorizontal: 14, minHeight: 40, justifyContent: 'center', borderRadius: theme.radius.pill,
        borderWidth: 1, borderColor: selected ? theme.color.accent : theme.color.line,
        backgroundColor: selected ? theme.color.accent : pressed ? theme.color.soft : theme.color.surface,
      })}>
      <Text style={{ fontSize: 15, color: selected ? theme.color.accentText : theme.color.text, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  )
}
