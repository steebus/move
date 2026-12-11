import { Text, TextInput, View } from 'react-native'
import Animated, { FadeInDown, FadeInUp, FadeOutDown, FadeOutUp } from 'react-native-reanimated'
import { Button } from '@/components/ui/Button'
import { useRef } from 'react'
import { theme } from '@/theme'

type Props = { label: string; value: number | undefined; step: number; unit?: string; onChange: (v: number | undefined) => void; big?: boolean }

/** − value + with the number rolling up or down when it changes. Tap the number to type one. */
export function NumberStepper({ label, value, step, unit, onChange, big }: Props) {
  const prev = useRef(value)
  const up = (value ?? 0) >= (prev.current ?? 0)
  prev.current = value
  const size = big ? theme.font.huge : 28
  const bump = (d: number) => onChange(Math.max(0, Math.round(((value ?? 0) + d) * 100) / 100))
  return (
    <View style={{ alignItems: 'center', gap: theme.space.xs }}>
      <Text style={{ color: theme.color.muted, fontSize: 14, fontWeight: '600' }}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.md }}>
        <Button kind="secondary" size="lg" label="−" accessibilityLabel={`Less ${label}`} onPress={() => bump(-step)} style={{ width: 56 }} />
        <View style={{ minWidth: big ? 120 : 84, height: size * 1.3, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
          <Animated.View key={String(value)} entering={(up ? FadeInUp : FadeInDown).springify()} exiting={up ? FadeOutDown : FadeOutUp}>
            <TextInput
              value={value === undefined ? '' : String(value)}
              placeholder="–"
              keyboardType="decimal-pad"
              selectTextOnFocus
              onChangeText={t => onChange(t === '' ? undefined : Number(t.replace(',', '.')) || 0)}
              style={{ fontSize: size, fontWeight: '800', color: theme.color.text, textAlign: 'center', minWidth: 80 }}
              accessibilityLabel={label}
            />
          </Animated.View>
        </View>
        <Button kind="secondary" size="lg" label="+" accessibilityLabel={`More ${label}`} onPress={() => bump(step)} style={{ width: 56 }} />
      </View>
      {unit ? <Text style={{ color: theme.color.muted }}>{unit}</Text> : null}
    </View>
  )
}
