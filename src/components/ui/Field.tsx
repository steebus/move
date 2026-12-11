import { type TextInputProps, View } from 'react-native'
import { Text, TextInput } from '@/components/ui/Text'
import { theme } from '@/theme'

/** A labelled box ruled on the page. */
export function Field({ label, ...input }: { label: string } & TextInputProps) {
  return (
    <View style={{ gap: theme.space.xs }}>
      <Label>{label}</Label>
      <TextInput
        accessibilityLabel={label}
        {...input}
        style={[{ borderWidth: theme.rule, borderColor: theme.color.line, borderRadius: theme.radius.sm, padding: theme.space.md, fontSize: 17, minHeight: 48 }, input.style]}
      />
    </View>
  )
}

export const Label = ({ children }: { children: string }) => (
  <Text style={{ color: theme.color.muted, fontWeight: '600', fontSize: 15 }}>{children}</Text>
)
