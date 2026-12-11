import { View } from 'react-native'
import { Text, TextInput } from '@/components/ui/Text'
import type { Target } from '../../../convex/schema'
import { Chip } from '@/components/ui/Chip'
import { theme } from '@/theme'

const num = (t: string) => (t === '' ? 0 : Number(t.replace(',', '.')) || 0)
const box = { borderWidth: 1, borderColor: theme.color.line, borderRadius: theme.radius.sm, paddingHorizontal: 8, paddingVertical: 6, width: 56, fontSize: 16, textAlign: 'center', color: theme.color.text } as const

/** None / number / range / to failure (failure only where it makes sense: reps and time). */
export function TargetEditor({ label, target, onChange, allowFailure }: { label: string; target?: Target; onChange: (t?: Target) => void; allowFailure: boolean }) {
  const kind = target?.kind ?? 'none'
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: theme.color.muted, fontWeight: '600' }}>{label}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
        <Chip label="–" selected={kind === 'none'} onPress={() => onChange(undefined)} />
        <Chip label="Number" selected={kind === 'value'} onPress={() => onChange({ kind: 'value', value: target?.kind === 'range' ? target.min : 10 })} />
        <Chip label="Range" selected={kind === 'range'} onPress={() => onChange({ kind: 'range', min: target?.kind === 'value' ? target.value : 8, max: 12 })} />
        {allowFailure && <Chip label="Failure" selected={kind === 'failure'} onPress={() => onChange({ kind: 'failure' })} />}
        {target?.kind === 'value' && (
          <TextInput accessibilityLabel={`${label} target`} keyboardType="decimal-pad" style={box} value={String(target.value)} onChangeText={t => onChange({ kind: 'value', value: num(t) })} />
        )}
        {target?.kind === 'range' && (
          <>
            <TextInput accessibilityLabel={`${label} minimum`} keyboardType="decimal-pad" style={box} value={String(target.min)} onChangeText={t => onChange({ ...target, min: num(t) })} />
            <Text>–</Text>
            <TextInput accessibilityLabel={`${label} maximum`} keyboardType="decimal-pad" style={box} value={String(target.max)} onChangeText={t => onChange({ ...target, max: num(t) })} />
          </>
        )}
      </View>
    </View>
  )
}
