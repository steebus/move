import { Feather, MaterialCommunityIcons } from '@expo/vector-icons'
import { useState } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import Animated from 'react-native-reanimated'
import { Chip } from '@/components/ui/Chip'
import { Text, TextInput } from '@/components/ui/Text'
import { DEFAULT_SORT, type Sort, SORTS, sortLabel, tapSort } from '@/lib/sort'
import { enter } from '@/motion'
import { theme } from '@/theme'

export type Filter = { label: string; value: string | undefined; options: readonly (readonly [string, string])[]; onChange: (v: string | undefined) => void }

/** A square icon button that stays lit while it's on, with a count in its corner when there is one. */
export function IconToggle({ icon, label, on, open, count = 0, onPress }: { icon: 'star' | 'filter' | 'sort'; label: string; on: boolean; open?: boolean; count?: number; onPress: () => void }) {
  const ink = on ? theme.color.accent : theme.color.muted
  return (
    <Pressable accessibilityRole={open === undefined ? 'switch' : 'button'} accessibilityLabel={count ? `${label}, ${count} on` : label}
      accessibilityState={open === undefined ? { checked: on } : { expanded: open }} aria-checked={open === undefined ? on : undefined} aria-expanded={open} onPress={onPress}
      style={({ pressed }) => ({
        width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: theme.radius.sm, borderWidth: 1,
        borderColor: on || open ? theme.color.accent : theme.color.line, backgroundColor: pressed || open ? theme.color.soft : theme.color.surface,
      })}>
      {icon === 'star' ? <MaterialCommunityIcons name={on ? 'star' : 'star-outline'} size={22} color={ink} />
        : icon === 'sort' ? <MaterialCommunityIcons name="sort" size={22} color={ink} />
        : <Feather name="filter" size={19} color={ink} />}
      {count > 0 && (
        <View style={{ position: 'absolute', top: -5, right: -5, minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.color.accent }}>
          <Text style={{ fontSize: 11, fontWeight: '700', color: theme.color.accentText }}>{count}</Text>
        </View>
      )}
    </Pressable>
  )
}

/** The choices for each filter, a sideways strip apiece. Tap a chosen one again to clear it. */
export function FilterPanel({ filters }: { filters: Filter[] }) {
  return (
    <Animated.View entering={enter.fade} style={{ gap: theme.space.xs }}>
      {filters.map(f => (
        <View key={f.label} style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm }}>
          <Text style={{ fontSize: 14, fontWeight: '600', width: 76, flexShrink: 0, color: theme.color.muted }}>{f.label}</Text>
          <ScrollView horizontal style={{ flex: 1 }} keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} contentContainerStyle={{ alignItems: 'center', gap: 6, paddingVertical: 2 }}>
            {f.options.map(([v, l]) => <Chip key={v} label={l} selected={f.value === v} onPress={() => f.onChange(f.value === v ? undefined : v)} />)}
          </ScrollView>
        </View>
      ))}
    </Animated.View>
  )
}

/** The filters in force while their panel is shut: tap one to drop it. */
export function ActiveFilters({ filters }: { filters: Filter[] }) {
  const on = filters.filter(f => f.value !== undefined)
  if (!on.length) return null
  return (
    <Animated.View entering={enter.fade} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {on.map(f => <Cleared key={f.label} label={f.options.find(([v]) => v === f.value)?.[1] ?? f.value!} onPress={() => f.onChange(undefined)} />)}
    </Animated.View>
  )
}

const Cleared = ({ label, onPress }: { label: string; onPress: () => void }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={`Clear ${label}`} onPress={onPress} hitSlop={6}
    style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 32, paddingHorizontal: 10, borderRadius: theme.radius.pill, backgroundColor: theme.color.soft, opacity: pressed ? 0.6 : 1 })}>
    <Text style={{ fontSize: 14, fontWeight: '600', color: theme.color.accent }}>{label}</Text>
    <Feather name="x" size={14} color={theme.color.accent} />
  </Pressable>
)

/**
 * One line over a list: search, then buttons for favourites, filters and sorting. Filters and sorting open their
 * choices underneath, one at a time; shut, only what's switched on shows. Favourites stay on top of any sort.
 */
export function ListBar({ search, favourites, filters, sort }: {
  search: { value: string; onChange: (q: string) => void; placeholder: string; label: string; autoFocus?: boolean }
  favourites: { on: boolean; onChange: (on: boolean) => void }
  filters: Filter[]
  sort?: { value: Sort; onChange: (s: Sort) => void }
}) {
  const [open, setOpen] = useState<'filter' | 'sort' | null>(null)
  const flip = (k: 'filter' | 'sort') => setOpen(open === k ? null : k)
  const count = filters.filter(f => f.value !== undefined).length
  const sorted = !!sort && (sort.value.key !== DEFAULT_SORT.key || sort.value.reverse !== DEFAULT_SORT.reverse)
  return (
    <View style={{ gap: theme.space.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <TextInput
          value={search.value} onChangeText={search.onChange} placeholder={search.placeholder} accessibilityLabel={search.label} autoFocus={search.autoFocus}
          style={{ flex: 1, minWidth: 0, borderRadius: theme.radius.sm, paddingHorizontal: 14, paddingVertical: 8, fontSize: 16, height: 44, borderWidth: 1, borderColor: theme.color.line, backgroundColor: theme.color.surface }}
        />
        <IconToggle icon="star" label="Favourites only" on={favourites.on} onPress={() => favourites.onChange(!favourites.on)} />
        {filters.length > 0 && <IconToggle icon="filter" label="Filters" on={count > 0} count={count} open={open === 'filter'} onPress={() => flip('filter')} />}
        {sort && <IconToggle icon="sort" label={`Sort: ${sortLabel(sort.value)}`} on={sorted} open={open === 'sort'} onPress={() => flip('sort')} />}
      </View>
      {open === 'filter' ? <FilterPanel filters={filters} /> : <ActiveFilters filters={filters} />}
      {open === 'sort' && sort && (
        // The chosen one says which way it runs; tap it again to flip.
        <Animated.View entering={enter.fade} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {SORTS.map(([k, l]) => (
            <Chip key={k} label={sort.value.key === k ? sortLabel(sort.value) : l} selected={sort.value.key === k} onPress={() => sort.onChange(tapSort(sort.value, k))} />
          ))}
        </Animated.View>
      )}
    </View>
  )
}
