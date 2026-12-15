import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { Text } from '@/components/ui/Text'
import { theme } from '@/theme'

const day = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })

/**
 * One measure per week as pencil bars, this week highlighted. Tap or hover a week to read it; with nothing chosen
 * it reads this week. Each chart has its own scale: they sit side by side as small multiples, never on one axis.
 */
export function WeekBars({ title, unit = '', weeks }: { title: string; unit?: string; weeks: { weekStart: number; value: number }[] }) {
  const [sel, setSel] = useState<number | null>(null)
  const max = Math.max(...weeks.map(w => w.value))
  const shown = sel ?? weeks.length - 1
  const w = weeks[shown]
  const fmt = (v: number) => `${Math.round(v * 10) / 10}${unit && ` ${unit}`}`
  return (
    <View style={{ gap: theme.space.xs, flexGrow: 1, flexBasis: 300, borderWidth: theme.rule, borderColor: theme.color.line, padding: theme.space.md }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <Text style={{ fontSize: 18, fontWeight: '700' }}>{title}</Text>
        <Text style={{ fontSize: 15, fontVariant: ['tabular-nums'] }}>{sel === null ? 'This week' : `Week of ${day(w.weekStart)}`}: <Text style={{ fontWeight: '700' }}>{fmt(w.value)}</Text></Text>
      </View>
      <View accessibilityLabel={`${title} per week: ${weeks.map(x => fmt(x.value)).join(', ')}`} style={{ height: 96, flexDirection: 'row', alignItems: 'flex-end', gap: 2 }}>
        {max === 0 && <Text style={{ fontSize: 15, color: theme.color.muted, alignSelf: 'center' }}>Nothing logged in these weeks.</Text>}
        {max > 0 && weeks.map((x, i) => (
          <Pressable key={x.weekStart} accessibilityLabel={`Week of ${day(x.weekStart)}: ${fmt(x.value)}`}
            onHoverIn={() => setSel(i)} onHoverOut={() => setSel(null)} onPress={() => setSel(sel === i ? null : i)}
            style={{ flex: 1, height: '100%', justifyContent: 'flex-end' }}>
            <View style={{
              height: `${Math.max(x.value ? 3 : 0, (x.value / max) * 100)}%`, borderTopLeftRadius: 2, borderTopRightRadius: 2,
              backgroundColor: i === shown ? theme.color.highlight : theme.color.accent, borderWidth: i === shown ? theme.rule : 0, borderColor: theme.color.line,
            }} />
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ fontSize: 13, color: theme.color.muted }}>{day(weeks[0].weekStart)}</Text>
        <Text style={{ fontSize: 13, color: theme.color.muted }}>this week</Text>
      </View>
    </View>
  )
}
