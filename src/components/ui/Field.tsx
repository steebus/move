import { Text, TextInput, type TextInputProps, View } from 'react-native'
import { theme } from '@/theme'

export function Field({ label, ...input }: { label: string } & TextInputProps) {
  return (
    <View style={{ gap: theme.space.xs }}>
      <Text style={{ color: theme.color.muted, fontWeight: '600' }}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        {...input}
        style={[{ backgroundColor: theme.color.surface, borderWidth: 1, borderColor: theme.color.line, borderRadius: theme.radius.md, padding: theme.space.md, fontSize: 16, color: theme.color.text }, input.style]}
      />
    </View>
  )
}

export const Label = ({ children }: { children: string }) => (
  <Text style={{ color: theme.color.muted, fontWeight: '600' }}>{children}</Text>
)
