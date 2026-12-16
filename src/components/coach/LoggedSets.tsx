import { useMutation, useQuery } from 'convex/react'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { Text } from '@/components/ui/Text'
import { api } from '../../../convex/_generated/api'
import type { Doc, Id } from '../../../convex/_generated/dataModel'
import { NumberStepper } from '@/components/coach/NumberStepper'
import { Button } from '@/components/ui/Button'
import { theme } from '@/theme'

export const formatSet = (s: Pick<Doc<'sets'>, 'reps' | 'weight' | 'seconds' | 'distance' | 'toFailure'>) =>
  [
    s.reps !== undefined && `${s.reps} reps`,
    s.weight !== undefined && `${s.weight} kg`,
    s.seconds !== undefined && `${s.seconds}s`,
    s.distance !== undefined && `${s.distance} m`,
    s.toFailure && 'to failure',
  ].filter(Boolean).join(' · ')

/** Every set logged in a session, each editable in place. Used by the coach and the history view. */
export function LoggedSets({ sessionId }: { sessionId: Id<'sessions'> }) {
  const data = useQuery(api.sessions.get, { id: sessionId })
  const update = useMutation(api.sessions.updateSet)
  const remove = useMutation(api.sessions.deleteSet)
  const log = useMutation(api.sessions.logSet)
  const [editing, setEditing] = useState<Doc<'sets'> | null>(null)
  if (!data) return null
  if (!data.sets.length) return <Text style={{ color: theme.color.muted }}>No sets yet.</Text>
  return (
    <View style={{ gap: theme.space.sm }}>
      {data.sets.map(s => (
        <View key={s._id}>
          <Pressable accessibilityRole="button" accessibilityHint="Edit this set" onPress={() => setEditing(editing?._id === s._id ? null : s)} style={{ paddingVertical: theme.space.sm, minHeight: 48, borderBottomWidth: theme.rule / 2, borderColor: theme.color.line }}>
            <Text style={{ fontWeight: '700', color: theme.color.text }}>{data.names[s.exerciseId]} · round {s.round}</Text>
            <Text style={{ color: theme.color.muted }}>{formatSet(s)}</Text>
          </Pressable>
          {editing?._id === s._id && (
            <View style={{ gap: theme.space.md, paddingBottom: theme.space.md }}>
              {editing.reps !== undefined && <NumberStepper label="Reps" value={editing.reps} step={1} onChange={reps => setEditing({ ...editing, reps })} />}
              {editing.weight !== undefined && <NumberStepper label="Weight" unit="kg" value={editing.weight} step={2.5} onChange={weight => setEditing({ ...editing, weight })} />}
              {editing.seconds !== undefined && <NumberStepper label="Time" unit="seconds" value={editing.seconds} step={5} onChange={seconds => setEditing({ ...editing, seconds })} />}
              {editing.distance !== undefined && <NumberStepper label="Distance" unit="m" value={editing.distance} step={5} onChange={distance => setEditing({ ...editing, distance })} />}
              <View style={{ flexDirection: 'row', gap: theme.space.sm, justifyContent: 'center' }}>
                <Button label="Save" onPress={() => {
                  void update({ id: editing._id, reps: editing.reps, weight: editing.weight, seconds: editing.seconds, distance: editing.distance, toFailure: editing.toFailure })
                  setEditing(null)
                }} />
                <Button kind="secondary" label="Add another" onPress={() => {
                  const { _id, _creationTime, ...set } = editing
                  void log({ ...set, round: set.round + 1, completedAt: set.completedAt + 1, clientId: `copy-${_id}-${Date.now()}` })
                  setEditing(null)
                }} />
                <Button kind="danger" label="Delete" onPress={() => { void remove({ id: editing._id }); setEditing(null) }} />
              </View>
            </View>
          )}
        </View>
      ))}
    </View>
  )
}
