import { Pressable, View } from 'react-native'
import { PenRing } from '@/components/ui/PenRing'
import { Text } from '@/components/ui/Text'
import { theme } from '@/theme'

/** A lettered choice: the chosen one is ringed in red pen and inked, the rest stay light pencil. */
export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress?: () => void }) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      style={({ pressed }) => ({ paddingHorizontal: theme.space.md, minHeight: 44, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
      <View style={{ paddingHorizontal: 2 }}>
        <Text style={{ fontSize: 17, color: selected ? theme.color.text : theme.color.muted, fontWeight: '500' }}>{label}</Text>
        <PenRing on={!!selected} />
      </View>
    </Pressable>
  )
}
