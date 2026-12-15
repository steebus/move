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
          <Pressable key={v} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${label}: ${l}`} onPress={() => onChange(v)}
            style={({ pressed }) => ({ minHeight: 40, paddingHorizontal: 14, justifyContent: 'center', borderRadius: theme.radius.sm, backgroundColor: on ? theme.color.surface : pressed ? theme.color.soft : 'transparent', boxShadow: on ? '0px 1px 3px rgba(14,18,32,0.12)' : undefined })}>
            <Text style={{ fontSize: 15, fontWeight: on ? '700' : '500', color: on ? theme.color.accent : theme.color.muted }}>{l}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}
