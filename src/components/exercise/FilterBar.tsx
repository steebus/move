import { ScrollView, View } from 'react-native'
import { Chip } from '@/components/ui/Chip'
import { Text, TextInput } from '@/components/ui/Text'
import type { ExerciseFilter } from '@/lib/filter'
import { MUSCLE_LABELS, MUSCLES } from '@/lib/muscles'
import { theme } from '@/theme'

/** Search plus one-tap muscle and equipment filters. Tap a chosen filter again to clear it. */
export function FilterBar({ value, onChange, equipment, autoFocus }: {
  value: ExerciseFilter; onChange: (f: ExerciseFilter) => void; equipment: string[]; autoFocus?: boolean
}) {
  const toggle = (k: 'muscle' | 'equipment', v: string) => onChange({ ...value, [k]: value[k] === v ? undefined : v })
  const strip = (label: string, items: [string, string][], k: 'muscle' | 'equipment') => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm }}>
      <Text style={{ fontSize: 13, fontWeight: '700', width: 84, color: theme.color.muted, textTransform: 'uppercase', letterSpacing: 0.8 }}>{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ alignItems: 'center', gap: theme.space.sm, paddingVertical: 2 }}>
        {items.map(([v, l]) => <Chip key={v} label={l} selected={value[k] === v} onPress={() => toggle(k, v)} />)}
      </ScrollView>
    </View>
  )
  return (
    <View style={{ gap: theme.space.sm }}>
      <TextInput
        value={value.q ?? ''} onChangeText={q => onChange({ ...value, q })} placeholder="Search by name or muscle" accessibilityLabel="Search exercises" autoFocus={autoFocus}
        style={{ borderRadius: theme.radius.pill, paddingHorizontal: theme.space.lg + 4, paddingVertical: theme.space.md, fontSize: 17, minHeight: 52, borderWidth: 1, borderColor: theme.color.line, backgroundColor: theme.color.surface }}
      />
      {strip('Muscle', MUSCLES.map(m => [m, MUSCLE_LABELS[m]]), 'muscle')}
      {strip('Equipment', [...equipment].sort().map(e => [e, e]), 'equipment')}
    </View>
  )
}
