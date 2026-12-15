import { View } from 'react-native'
import { Tick } from '@/components/ui/Hatch'
import { Text } from '@/components/ui/Text'
import { theme } from '@/theme'

type Goal = { label: string; current: number; target: number; done: boolean; kind: string }

/** A goal as a ruled bar filled in pencil hatching up to where you are; ticked when done. */
export function GoalLine({ goal: g }: { goal: Goal }) {
  const pct = Math.min(1, g.target ? g.current / g.target : 0)
  const unit = g.kind === 'lift' ? ' kg' : ''
  return (
    <View accessible accessibilityLabel={`${g.label}: ${g.current}${unit} of ${g.target}${unit}${g.done ? ', done' : ''}`} style={{ gap: 4, paddingVertical: theme.space.xs }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm }}>
        {g.done && <Tick size={20} />}
        <Text style={{ fontSize: 18, fontWeight: '600', flex: 1 }}>{g.label}</Text>
        <Text style={{ fontSize: 16, fontVariant: ['tabular-nums'] }}>{Math.round(g.current * 10) / 10}{unit} / {g.target}{unit}</Text>
      </View>
      <View style={{ height: 12, borderWidth: theme.rule, borderColor: theme.color.line }}>
        <View style={{ width: `${pct * 100}%`, height: '100%', backgroundColor: g.done ? theme.color.highlight : theme.color.accent }} />
      </View>
    </View>
  )
}
