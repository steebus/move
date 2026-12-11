import { View } from 'react-native'
import { Text, TextInput } from '@/components/ui/Text'
import { theme } from '@/theme'

const parse = (t: string) => (t === '' ? 0 : Number(t.replace(',', '.')) || 0)

/** A blank to write a number in: lighter paper, ruled edge, the unit printed after it. */
export function NumberInput({ value, onChange, unit, label, width = 76, decimal }: {
  value: number; onChange: (n: number) => void; unit?: string; label: string; width?: number; decimal?: boolean
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <TextInput
        accessibilityLabel={label} keyboardType={decimal ? 'decimal-pad' : 'number-pad'} selectTextOnFocus
        value={String(value)} onChangeText={t => onChange(parse(t))}
        style={{ width, minHeight: 44, paddingHorizontal: 8, borderWidth: theme.rule, borderColor: theme.color.line, borderRadius: theme.radius.sm, backgroundColor: theme.color.field, fontSize: 19, fontWeight: '700', textAlign: 'center', fontVariant: ['tabular-nums'], color: theme.color.text }}
      />
      {unit ? <Text style={{ fontSize: 15, color: theme.color.muted }}>{unit}</Text> : null}
    </View>
  )
}

/** A small caption over a setting. */
export const Caption = ({ children }: { children: string }) => (
  <Text style={{ fontSize: 13, fontWeight: '600', color: theme.color.muted }}>{children}</Text>
)
