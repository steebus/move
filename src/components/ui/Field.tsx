import { useState } from 'react'
import { type TextInputProps, View } from 'react-native'
import { Text, TextInput } from '@/components/ui/Text'
import { theme } from '@/theme'

/** A labelled input; the edge turns cobalt while you type. */
export function Field({ label, ...input }: { label: string } & TextInputProps) {
  const [focus, setFocus] = useState(false)
  return (
    <View style={{ gap: theme.space.xs }}>
      <Label>{label}</Label>
      <TextInput
        accessibilityLabel={label}
        {...input}
        onFocus={e => { setFocus(true); input.onFocus?.(e) }}
        onBlur={e => { setFocus(false); input.onBlur?.(e) }}
        style={[{ borderWidth: focus ? 2 : 1, borderColor: focus ? theme.color.accent : theme.color.line, backgroundColor: theme.color.field, borderRadius: theme.radius.sm, paddingHorizontal: focus ? 13 : 14, paddingVertical: focus ? 11 : 12, fontSize: 17, minHeight: 48, outlineStyle: 'none' } as never, input.style]}
      />
    </View>
  )
}

export const Label = ({ children }: { children: string }) => (
  <Text style={{ color: theme.color.muted, fontWeight: '600', fontSize: 14 }}>{children}</Text>
)
