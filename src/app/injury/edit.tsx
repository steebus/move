import { useMutation, useQuery } from 'convex/react'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { api } from '../../../convex/_generated/api'
import type { Id } from '../../../convex/_generated/dataModel'
import { BodyMap } from '@/components/body/BodyMap'
import { Button } from '@/components/ui/Button'
import { Chip } from '@/components/ui/Chip'
import { Field, Label } from '@/components/ui/Field'
import { Screen } from '@/components/ui/Screen'
import { Text } from '@/components/ui/Text'
import { dayKey } from '@/lib/calendar'
import { AREA_LABELS, AREAS, type Area, SEVERITY } from '@/lib/muscles'
import { theme } from '@/theme'

const SIDES = [['left', 'Left'], ['right', 'Right'], ['both', 'Both / middle']] as const

export default function EditInjury() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  const all = useQuery(api.injuries.list, id ? {} : 'skip')
  const existing = all?.find(i => i._id === id)
  const create = useMutation(api.injuries.create)
  const update = useMutation(api.injuries.update)
  const remove = useMutation(api.injuries.remove)
  const [f, setF] = useState({ muscle: '' as Area | '', side: 'both' as 'left' | 'right' | 'both', severity: 1, startedOn: dayKey(new Date()), resolvedOn: undefined as string | undefined, note: '' })
  const [confirmDelete, setConfirmDelete] = useState(false)
  useEffect(() => {
    if (existing) { const { _id, _creationTime, ...rest } = existing; setF(rest as typeof f) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [existing?._id])

  const valid = !!f.muscle && /^\d{4}-\d{2}-\d{2}$/.test(f.startedOn)
  const save = async () => {
    const fields = { ...f, muscle: f.muscle as string, note: f.note.trim() }
    if (id) await update({ id: id as Id<'injuries'>, ...fields })
    else await create(fields)
    router.back()
  }

  return (
    <Screen title={id ? 'Injury' : 'Log an injury'} edges={['bottom']}>
      <View style={{ gap: theme.space.sm }}>
        <Label>Where</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {AREAS.map(a => <Chip key={a} label={AREA_LABELS[a]} selected={f.muscle === a} onPress={() => setF({ ...f, muscle: a })} />)}
        </View>
      </View>
      <View style={{ gap: theme.space.sm }}>
        <Label>Side</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {SIDES.map(([s, l]) => <Chip key={s} label={l} selected={f.side === s} onPress={() => setF({ ...f, side: s })} />)}
        </View>
      </View>
      <View style={{ gap: theme.space.sm }}>
        <Label>How bad</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {[1, 2, 3].map(n => <Chip key={n} label={SEVERITY[n]} selected={f.severity === n} onPress={() => setF({ ...f, severity: n })} />)}
        </View>
      </View>
      {f.muscle ? <BodyMap mode="show" primary={[]} secondary={[]} injured={[{ muscle: f.muscle, side: f.side }]} scale={0.7} /> : null}
      <Field label="Started (YYYY-MM-DD)" value={f.startedOn} onChangeText={startedOn => setF({ ...f, startedOn })} />
      <Field label="Notes" value={f.note} onChangeText={note => setF({ ...f, note })} multiline style={{ minHeight: 70 }} placeholder="What happened, what makes it worse" />
      {id && (
        <Button kind="secondary" label={f.resolvedOn ? `Healed ${f.resolvedOn} · reopen` : 'Mark as healed today'}
          onPress={() => setF({ ...f, resolvedOn: f.resolvedOn ? undefined : dayKey(new Date()) })} />
      )}
      {!valid && <Text style={{ fontSize: 15, color: theme.color.muted }}>Pick where it hurts to save.</Text>}
      <Button size="lg" label="Save" disabled={!valid} onPress={() => void save()} />
      {id && (
        <Button kind={confirmDelete ? 'danger' : 'ghost'} label={confirmDelete ? 'Tap again to delete' : 'Delete'} onPress={async () => {
          if (!confirmDelete) return setConfirmDelete(true)
          await remove({ id: id as Id<'injuries'> })
          router.back()
        }} />
      )}
    </Screen>
  )
}
