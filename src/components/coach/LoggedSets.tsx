import { useMutation, useQuery } from 'convex/react'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { Text } from '@/components/ui/Text'
import { api } from '../../../convex/_generated/api'
import type { Id } from '../../../convex/_generated/dataModel'
import { SetEditor } from '@/components/coach/SetEditor'
import { ExercisePicker } from '@/components/exercise/ExercisePicker'
import { Button } from '@/components/ui/Button'
import { theme } from '@/theme'
import { formatSet } from '@/lib/format'


/** Every set logged in a session, each editable in place. For the history view. */
export function LoggedSets({ sessionId, canAdd }: { sessionId: Id<'sessions'>; canAdd?: boolean }) {
  const data = useQuery(api.sessions.get, { id: sessionId })
  const update = useMutation(api.sessions.updateSet)
  const remove = useMutation(api.sessions.deleteSet)
  const add = useMutation(api.sessions.addSet)
  const [picking, setPicking] = useState(false)
  const [editing, setEditing] = useState<Id<'sets'> | null>(null)
  if (!data) return null
  const adder = canAdd && (
    <>
      <Button kind="secondary" label="+ Add a set" onPress={() => setPicking(true)} />
      <ExercisePicker open={picking} onClose={() => setPicking(false)} onPick={exerciseId => { setPicking(false); void add({ sessionId, exerciseId }) }} />
    </>
  )
  if (!data.sets.length) return <View style={{ gap: theme.space.sm }}><Text style={{ color: theme.color.muted }}>No sets yet.</Text>{adder}</View>
  return (
    <View style={{ gap: theme.space.sm }}>
      {data.sets.map(s => (
        <View key={s._id}>
          <Pressable accessibilityRole="button" accessibilityHint="Edit this set" onPress={() => setEditing(editing === s._id ? null : s._id)} style={{ paddingVertical: theme.space.sm, minHeight: 48, borderBottomWidth: theme.rule / 2, borderColor: theme.color.line }}>
            <Text style={{ fontWeight: '700', color: theme.color.text }}>{data.names[s.exerciseId]} · round {s.round}</Text>
            <Text style={{ color: theme.color.muted }}>{formatSet(s)}</Text>
          </Pressable>
          {editing === s._id && (
            <SetEditor set={s}
              onSave={v => { void update({ id: s._id, ...v }); setEditing(null) }}
              onAnother={() => { void add({ sessionId, exerciseId: s.exerciseId }); setEditing(null) }}
              onDelete={() => { void remove({ id: s._id }); setEditing(null) }} />
          )}
        </View>
      ))}
      {adder}
    </View>
  )
}
