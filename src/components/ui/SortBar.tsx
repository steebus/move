import { ScrollView, View } from 'react-native'
import { Chip } from '@/components/ui/Chip'
import { Text } from '@/components/ui/Text'
import { type Sort, type SortKey, SORTS, tapSort } from '@/lib/sort'
import { theme } from '@/theme'

// The chosen chip says which way it runs; tap it again to flip.
const ON: Record<SortKey, [string, string]> = {
  name: ['A–Z', 'Z–A'],
  recent: ['Longest ago', 'Most recent'],
  times: ['Most done', 'Least done'],
  e1rm: ['1RM high–low', '1RM low–high'],
}

/** Sort a list: name, days since last done, times done, estimated 1RM. Favourites stay on top. */
export function SortBar({ value, onChange }: { value: Sort; onChange: (s: Sort) => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm }}>
      <Text style={{ fontSize: 15, fontWeight: '600', width: 84, color: theme.color.muted }}>Sort</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ alignItems: 'center', gap: theme.space.sm, paddingVertical: 2 }}>
        {SORTS.map(([k, l]) => (
          <Chip key={k} label={value.key === k ? ON[k][value.reverse ? 1 : 0] : l} selected={value.key === k} onPress={() => onChange(tapSort(value, k))} />
        ))}
      </ScrollView>
    </View>
  )
}
