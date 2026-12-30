import { Pressable, View } from 'react-native'
import { Text } from '@/components/ui/Text'
import { theme } from '@/theme'

/** A track of choices; the chosen one rides on a white puck. For modes, where exactly one applies. */
export function Segmented<T extends string>({ options, value, onChange, label }: {
  options: readonly (readonly [T, string])[]; value: T; onChange: (v: T) => void; label: string
}) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', alignSelf: 'flex-start', flexWrap: 'wrap', padding: 3, gap: 2, borderRadius: theme.radius.sm + 3, backgroundColor: theme.color.shade }}>
      {options.map(([v, l]) => {
        const on = v === value
        return (
          <Pressable key={v} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${label}: ${l}`} onPress={() => onChange(v)} hitSlop={{ top: 5, bottom: 5 }}
            style={({ pressed }) => ({ minHeight: 34, paddingHorizontal: 11, justifyContent: 'center', borderRadius: theme.radius.sm, backgroundColor: on ? theme.color.surface : pressed ? theme.color.soft : 'transparent', boxShadow: on ? theme.nudge : undefined })}>
            <Text style={{ fontSize: 14, fontWeight: on ? '700' : '500', color: on ? theme.color.accent : theme.color.muted }}>{l}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}
