import { useMutation, useQuery } from 'convex/react'
import { useState } from 'react'
import { View } from 'react-native'
import { api } from '../../convex/_generated/api'
import type { Id } from '../../convex/_generated/dataModel'
import type { GoalSpec } from '../../convex/schema'
import { ExercisePicker } from '@/components/exercise/ExercisePicker'
import { GoalLine } from '@/components/goal/GoalLine'
import { Button } from '@/components/ui/Button'
import { Chip } from '@/components/ui/Chip'
import { Toggle } from '@/components/ui/Toggle'
import { Field, Label } from '@/components/ui/Field'
import { Screen } from '@/components/ui/Screen'
import { Segmented } from '@/components/ui/Segmented'
import { Text } from '@/components/ui/Text'
import { ACTIVITY, ACTIVITY_KINDS, type ActivityKind } from '@/lib/activity'
import { COLOURS } from '@/lib/climb'
import { monthStart, weekStart } from '@/lib/week'
import { display, theme } from '@/theme'

type Type = 'habit' | 'best' | 'total' | 'tops'
const TYPES = [['habit', 'Sessions'], ['best', 'Best set'], ['total', 'Total'], ['tops', 'Tops']] as const
const MEASURES = [['weight', 'Weight (kg)'], ['reps', 'Reps'], ['seconds', 'Hold (s)'], ['distance', 'Distance (m)']] as const
const TOTALS = [['km', 'Run km'], ['minutes', 'Minutes'], ['volume', 'Kg moved']] as const
const PERIODS = [['week', 'A week'], ['month', 'A month']] as const

/** Goals of any kind you can measure from the log: sessions, a best set, a weekly or monthly total, tops by colour. */
export default function Goals() {
  const goals = useQuery(api.goals.progress, { weekStart: weekStart(), monthStart: monthStart() })
  const create = useMutation(api.goals.create)
  const remove = useMutation(api.goals.remove)
  const [type, setType] = useState<Type>('habit')
  const [target, setTarget] = useState('')
  const [activity, setActivity] = useState<ActivityKind>()
  const [per, setPer] = useState<'week' | 'month'>('week')
  const [measure, setMeasure] = useState<(typeof MEASURES)[number][0]>('weight')
  const [total, setTotal] = useState<(typeof TOTALS)[number][0]>('km')
  const [colour, setColour] = useState('green')
  const [first, setFirst] = useState(false)
  const [inSession, setInSession] = useState(false)
  const [exerciseId, setExerciseId] = useState<Id<'exercises'>>()
  const exercise = useQuery(api.exercises.get, exerciseId ? { id: exerciseId } : 'skip')
  const [picking, setPicking] = useState(false)
  const n = Number(target.replace(',', '.'))

  const spec = (): GoalSpec | null => {
    if (!(n > 0)) return null
    if (type === 'habit') return { kind: 'habit', perWeek: Math.round(n), activity, per }
    if (type === 'best') return exerciseId ? { kind: 'best', exerciseId, measure, target: n } : null
    if (type === 'total') return { kind: 'total', measure: total, per, target: n }
    return { kind: 'tops', colour, first: first || undefined, per: inSession ? 'session' : per, target: Math.round(n) }
  }
  const goal = spec()
  const unit = type === 'best' ? MEASURES.find(m => m[0] === measure)![1] : type === 'total' ? TOTALS.find(t => t[0] === total)![1] : 'How many'

  return (
    <Screen title="Goals" edges={['bottom']}>
      {goals === undefined && <Text style={{ fontSize: 17, color: theme.color.muted }}>Reading your log…</Text>}
      {goals?.length === 0 && <Text style={{ fontSize: 17, color: theme.color.muted }}>No goals yet. Set one below.</Text>}
      {goals?.map(g => (
        <View key={g._id} style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm }}>
          <View style={{ flex: 1 }}><GoalLine goal={g} /></View>
          <Button kind="ghost" label="Remove" onPress={() => void remove({ id: g._id })} />
        </View>
      ))}

      <View style={{ gap: theme.space.md, backgroundColor: theme.color.shade, padding: theme.space.lg, borderWidth: theme.rule, borderColor: theme.color.line }}>
        <Text accessibilityRole="header" style={display(26)}>New goal</Text>
        <Segmented label="Goal type" value={type} onChange={setType} options={TYPES} />

        {type === 'habit' && (
          <View style={{ gap: theme.space.sm }}>
            <Label>Activity</Label>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.sm }}>
              <Chip label="Any" selected={!activity} onPress={() => setActivity(undefined)} />
              {ACTIVITY_KINDS.map(k => <Chip key={k} label={ACTIVITY[k].label} selected={activity === k} onPress={() => setActivity(k)} />)}
            </View>
          </View>
        )}
        {type === 'best' && (
          <>
            <Button kind="secondary" label={exercise ? exercise.name : 'Choose exercise'} onPress={() => setPicking(true)} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.sm }}>
              {MEASURES.map(([m, l]) => <Chip key={m} label={l} selected={measure === m} onPress={() => setMeasure(m)} />)}
            </View>
          </>
        )}
        {type === 'total' && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.sm }}>
            {TOTALS.map(([m, l]) => <Chip key={m} label={l} selected={total === m} onPress={() => setTotal(m)} />)}
          </View>
        )}
        {type === 'tops' && (
          <>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.sm }}>
              {COLOURS.map(c => <Chip key={c.key} label={c.label} selected={colour === c.key} onPress={() => setColour(c.key)} />)}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: theme.space.xl }}>
              <Toggle label="First tops only" on={first} onChange={setFirst} />
              <Toggle label="In one session" on={inSession} onChange={setInSession} />
            </View>
          </>
        )}
        {type !== 'best' && !(type === 'tops' && inSession) && <Segmented label="Period" value={per} onChange={setPer} options={PERIODS} />}

        <View style={{ flexDirection: 'row', gap: theme.space.sm, alignItems: 'flex-end' }}>
          <View style={{ width: 140 }}><Field label={unit} value={target} onChangeText={setTarget} keyboardType="decimal-pad" /></View>
          <Button label="Set goal" disabled={!goal} onPress={() => { if (goal) { void create({ goal }); setTarget('') } }} />
        </View>
      </View>
      <ExercisePicker open={picking} onClose={() => setPicking(false)} onPick={setExerciseId} />
    </Screen>
  )
}
