import type { ReactNode } from 'react'
import { ScrollView, View } from 'react-native'
import { Chip } from '@/components/ui/Chip'
import { Text, TextInput } from '@/components/ui/Text'
import { ACTIVITY, type ActivityKind } from '@/lib/activity'
import type { ExerciseFilter } from '@/lib/filter'
import { MUSCLE_LABELS, MUSCLES } from '@/lib/muscles'
import { theme } from '@/theme'

const KINDS: ActivityKind[] = ['workout', 'run', 'climb']

/**
 * Search plus one-tap filters: favourites, activity (unless the caller fixes it), muscle and equipment.
 * Tap a chosen filter again to clear it.
 */
export function FilterBar({ value, onChange, equipment, autoFocus, kinds = true }: {
  value: ExerciseFilter; onChange: (f: ExerciseFilter) => void; equipment: string[]; autoFocus?: boolean; kinds?: boolean
}) {
  const toggle = (k: 'muscle' | 'equipment' | 'kind', v: string) => onChange({ ...value, [k]: value[k] === v ? undefined : v })
  const strip = (label: string, items: [string, string][], k: 'muscle' | 'equipment' | 'kind', lead?: ReactNode) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm }}>
      <Text style={{ fontSize: 15, fontWeight: '600', width: 84, color: theme.color.muted }}>{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ alignItems: 'center', gap: theme.space.sm, paddingVertical: 2 }}>
        {lead}
        {items.map(([v, l]) => <Chip key={v} label={l} selected={value[k] === v} onPress={() => toggle(k, v)} />)}
      </ScrollView>
    </View>
  )
  const favourites = <Chip label="★ Favourites" selected={!!value.favourites} onPress={() => onChange({ ...value, favourites: !value.favourites || undefined })} />
  return (
    <View style={{ gap: theme.space.sm }}>
      <TextInput
        value={value.q ?? ''} onChangeText={q => onChange({ ...value, q })} placeholder="Search by name or muscle" accessibilityLabel="Search exercises" autoFocus={autoFocus}
        style={{ borderRadius: theme.radius.pill, paddingHorizontal: theme.space.lg + 4, paddingVertical: theme.space.md, fontSize: 17, minHeight: 52, borderWidth: 1, borderColor: theme.color.line, backgroundColor: theme.color.surface }}
      />
      {kinds ? strip('Show', KINDS.map(k => [k, ACTIVITY[k].label]), 'kind', favourites) : <View style={{ flexDirection: 'row' }}>{favourites}</View>}
      {strip('Muscle', MUSCLES.map(m => [m, MUSCLE_LABELS[m]]), 'muscle')}
      {strip('Equipment', [...equipment].sort().map(e => [e, e]), 'equipment')}
    </View>
  )
}
