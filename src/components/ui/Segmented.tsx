import { Pressable, View } from 'react-native'
import { Text } from '@/components/ui/Text'
import { theme } from '@/theme'

/** One ruled strip of choices; the chosen one is inked solid. For modes, where exactly one applies. */
export function Segmented<T extends string>({ options, value, onChange, label }: {
  options: readonly (readonly [T, string])[]; value: T; onChange: (v: T) => void; label: string
}) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', alignSelf: 'flex-start', borderWidth: theme.rule, borderColor: theme.color.line, borderRadius: theme.radius.sm }}>
      {options.map(([v, l], i) => {
        const on = v === value
        return (
          <Pressable key={v} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${label}: ${l}`} onPress={() => onChange(v)}
            style={({ pressed }) => ({ minHeight: 40, paddingHorizontal: 12, justifyContent: 'center', borderLeftWidth: i ? theme.rule : 0, borderColor: theme.color.line, backgroundColor: on ? theme.color.text : pressed ? theme.color.highlight : 'transparent' })}>
            <Text style={{ fontSize: 15, fontWeight: on ? '700' : '500', color: on ? theme.color.accentText : theme.color.text }}>{l}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}
