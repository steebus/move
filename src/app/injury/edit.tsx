import { useMutation, useQuery } from 'convex/react'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { api } from '../../../convex/_generated/api'
import type { Id } from '../../../convex/_generated/dataModel'
import { BodyMap } from '@/components/body/BodyMap'
import { HandPicker } from '@/components/body/HandPicker'
import { Button } from '@/components/ui/Button'
import { Chip } from '@/components/ui/Chip'
import { WhenField } from '@/components/ui/WhenField'
import { Field, Label } from '@/components/ui/Field'
import { Screen } from '@/components/ui/Screen'
import { Text } from '@/components/ui/Text'
import { dayKey } from '@/lib/calendar'
import { sideOf } from '@/lib/injuries'
import { AREA_LABELS, AREAS, type Area, SEVERITY, SICK_SEVERITY } from '@/lib/muscles'
import { theme } from '@/theme'

const SIDES = [['left', 'Left'], ['right', 'Right'], ['both', 'Both / middle']] as const

export default function EditInjury() {
  const { id, kind, date } = useLocalSearchParams<{ id?: string; kind?: 'sickness'; date?: string }>()
  const all = useQuery(api.injuries.list, id ? {} : 'skip')
  const existing = all?.find(i => i._id === id)
  const create = useMutation(api.injuries.create)
  const update = useMutation(api.injuries.update)
  const remove = useMutation(api.injuries.remove)
  const [f, setF] = useState({ kind: (kind ?? 'injury') as 'injury' | 'sickness', muscle: '' as Area | '', side: 'both' as 'left' | 'right' | 'both', severity: 1, startedOn: date ?? dayKey(new Date()), resolvedOn: undefined as string | undefined, note: '', fingers: [] as string[] })
  const [confirmDelete, setConfirmDelete] = useState(false)
  useEffect(() => {
    if (existing) { const { _id, _creationTime, ...rest } = existing; setF({ kind: 'injury', fingers: [], ...rest } as typeof f) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [existing?._id])

  const sick = f.kind === 'sickness'
  const valid = (sick || !!f.muscle) && /^\d{4}-\d{2}-\d{2}$/.test(f.startedOn)
  const save = async () => {
    const fields = { ...f, muscle: sick ? '' : f.muscle as string, side: sick ? 'both' as const : f.side, note: f.note.trim(), fingers: !sick && f.muscle === 'hands' && f.fingers.length ? f.fingers : undefined }
    if (id) await update({ id: id as Id<'injuries'>, ...fields })
    else await create(fields)
    router.back()
  }

  return (
    <Screen title={id ? (sick ? 'Sickness' : 'Injury') : 'Log an injury or sickness'} edges={['bottom']}>
      <View style={{ flexDirection: 'row' }}>
        <Chip label="Injury" selected={!sick} onPress={() => setF({ ...f, kind: 'injury' })} />
        <Chip label="Sickness" selected={sick} onPress={() => setF({ ...f, kind: 'sickness' })} />
      </View>
      {!sick && <><View style={{ gap: theme.space.sm }}>
        <Label>Where</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {AREAS.map(a => <Chip key={a} label={AREA_LABELS[a]} selected={f.muscle === a} onPress={() => setF({ ...f, muscle: a })} />)}
        </View>
      </View>
      {f.muscle === 'hands' && (
        <View style={{ gap: theme.space.sm }}>
          <Label>Which fingers?</Label>
          <HandPicker value={f.fingers} onChange={fingers => setF({ ...f, fingers, side: sideOf(fingers, f.side) })} />
        </View>
      )}
      <View style={{ gap: theme.space.sm }}>
        <Label>Side</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {SIDES.map(([s, l]) => <Chip key={s} label={l} selected={f.side === s} onPress={() => setF({ ...f, side: s, fingers: s === 'both' ? f.fingers : f.fingers.filter(x => x.startsWith(s)) })} />)}
        </View>
      </View></>}
      <View style={{ gap: theme.space.sm }}>
        <Label>How bad</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {[1, 2, 3].map(n => <Chip key={n} label={(sick ? SICK_SEVERITY : SEVERITY)[n]} selected={f.severity === n} onPress={() => setF({ ...f, severity: n })} />)}
        </View>
      </View>
      {!sick && f.muscle ? <BodyMap mode="show" primary={[]} secondary={[]} injured={[{ muscle: f.muscle, side: f.side }]} scale={0.7} /> : null}
      <WhenField label="Started" mode="date" value={f.startedOn} onChange={startedOn => setF({ ...f, startedOn })} />
      <Field label="Notes" value={f.note} onChangeText={note => setF({ ...f, note })} multiline style={{ minHeight: 70 }} placeholder={sick ? 'Cold, flu, stomach bug…' : 'What happened, what makes it worse'} />
      {id && (
        <Button kind="secondary" label={f.resolvedOn ? `${sick ? 'Better' : 'Healed'} ${f.resolvedOn} · reopen` : sick ? 'Mark as better today' : 'Mark as healed today'}
          onPress={() => setF({ ...f, resolvedOn: f.resolvedOn ? undefined : dayKey(new Date()) })} />
      )}
      {!valid && <Text style={{ fontSize: 15, color: theme.color.muted }}>Pick where it hurts, or switch to Sickness, to save.</Text>}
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
