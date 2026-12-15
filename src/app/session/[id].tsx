import { useMutation, useQuery } from 'convex/react'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { Text } from '@/components/ui/Text'
import { api } from '../../../convex/_generated/api'
import type { Id } from '../../../convex/_generated/dataModel'
import { FEELING, minutes } from '@/lib/format'
import { LoggedSets } from '@/components/coach/LoggedSets'
import { Button } from '@/components/ui/Button'
import { Field } from '@/components/ui/Field'
import { cardStyle, Screen } from '@/components/ui/Screen'
import { theme } from '@/theme'

export default function SessionView() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const sessionId = id as Id<'sessions'>
  const data = useQuery(api.sessions.get, { id: sessionId })
  const update = useMutation(api.sessions.update)
  const remove = useMutation(api.sessions.remove)
  const [note, setNote] = useState('')
  const [confirm, setConfirm] = useState(false)
  useEffect(() => { if (data) setNote(data.session.note ?? '') }, [data?.session.note])
  if (data === undefined) return null
  if (data === null) return <Screen title="Not found"><Text>That workout was deleted.</Text></Screen>
  const s = data.session
  return (
    <Screen title={new Date(s.startedAt).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })} edges={['bottom']}>
      <Text style={{ color: theme.color.muted }}>{minutes(s.startedAt, s.endedAt)} · {data.sets.length} {data.sets.length === 1 ? 'set' : 'sets'}</Text>
      <View style={{ flexDirection: 'row', gap: theme.space.sm }}>
        {[1, 2, 3, 4, 5].map(f => (
          <Button key={f} kind={s.feeling === f ? 'primary' : 'secondary'} onPress={() => update({ id: sessionId, feeling: f })} accessibilityLabel={`Feeling ${f} of 5`}>
            <Text style={{ fontSize: 22 }}>{FEELING[f]}</Text>
          </Button>
        ))}
      </View>
      <Field label="Note" value={note} onChangeText={setNote} onBlur={() => update({ id: sessionId, note })} multiline style={{ minHeight: 70 }} />
      <View style={cardStyle}><LoggedSets sessionId={sessionId} /></View>
      <Button kind={confirm ? 'danger' : 'ghost'} label={confirm ? 'Tap again to delete this workout' : 'Delete workout'} onPress={async () => {
        if (!confirm) return setConfirm(true)
        await remove({ id: sessionId })
        router.back()
      }} />
    </Screen>
  )
}
