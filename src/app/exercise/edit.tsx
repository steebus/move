import { useMutation, useQuery } from 'convex/react'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { Text } from '@/components/ui/Text'
import { api } from '../../../convex/_generated/api'
import type { Id } from '../../../convex/_generated/dataModel'
import type { Pattern, Track } from '../../../convex/schema'
import { BodyMap } from '@/components/body/BodyMap'
import { Button } from '@/components/ui/Button'
import { Chip } from '@/components/ui/Chip'
import { Field, Label } from '@/components/ui/Field'
import { Screen } from '@/components/ui/Screen'
import { ACTIVITY, exerciseKind } from '@/lib/activity'
import { MUSCLE_LABELS, type Muscle } from '@/lib/muscles'
import { theme } from '@/theme'

const TRACKS: [Track, string][] = [['reps', 'Reps'], ['weight', 'Weight'], ['time', 'Time'], ['distance', 'Distance']]
const PATTERNS: Pattern[] = ['push', 'pull', 'squat', 'hinge', 'carry', 'core']

export default function EditExercise() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  const existing = useQuery(api.exercises.get, id ? { id: id as Id<'exercises'> } : 'skip')
  const create = useMutation(api.exercises.create)
  const update = useMutation(api.exercises.update)
  const remove = useMutation(api.exercises.remove)
  const [f, setF] = useState({
    name: '', notes: '', equipment: '', tracks: ['reps', 'weight'] as Track[], primaryMuscles: [] as string[],
    secondaryMuscles: [] as string[], type: 'compound' as 'compound' | 'isolation', pattern: 'push' as Pattern,
    activity: undefined as 'workout' | 'run' | 'climb' | undefined,
  })
  const [confirmDelete, setConfirmDelete] = useState(false)
  useEffect(() => {
    if (existing) {
      const { _id, _creationTime, archived: _archived, favourite: _favourite, animation: _animation, ...fields } = existing
      setF({ ...fields, activity: fields.activity })
    }
  }, [existing])

  const valid = f.name.trim() && f.tracks.length > 0
  const save = async () => {
    const fields = { ...f, name: f.name.trim() }
    if (id) await update({ id: id as Id<'exercises'>, ...fields })
    else await create(fields)
    router.back()
  }
  const toggleTrack = (t: Track) => setF({ ...f, tracks: f.tracks.includes(t) ? f.tracks.filter(x => x !== t) : [...f.tracks, t] })

  return (
    <Screen title={id ? 'Edit exercise' : 'New exercise'} edges={['bottom']}>
      <Field label="Name" value={f.name} onChangeText={name => setF({ ...f, name })} placeholder="e.g. Bench press" />
      <Field label="Equipment" value={f.equipment} onChangeText={equipment => setF({ ...f, equipment })} placeholder="Barbell, dumbbells, bodyweight…" />
      <View style={{ gap: theme.space.sm }}>
        <Label>Activity</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.sm }}>
          {(['workout', 'run', 'climb'] as const).map(k => (
            <Chip key={k} label={ACTIVITY[k].label} selected={exerciseKind(f) === k} onPress={() => setF({ ...f, activity: k })} />
          ))}
        </View>
        <Text style={{ color: theme.color.muted }}>Decides which activities offer it. A mixed activity offers everything.</Text>
      </View>
      <View style={{ gap: theme.space.sm }}>
        <Label>Tracks</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.sm }}>
          {TRACKS.map(([t, label]) => <Chip key={t} label={label} selected={f.tracks.includes(t)} onPress={() => toggleTrack(t)} />)}
        </View>
        {f.tracks.length === 0 && <Text style={{ color: theme.color.danger }}>Pick at least one.</Text>}
      </View>
      <View style={{ gap: theme.space.sm }}>
        <Label>Type</Label>
        <View style={{ flexDirection: 'row', gap: theme.space.sm }}>
          <Chip label="Compound" selected={f.type === 'compound'} onPress={() => setF({ ...f, type: 'compound' })} />
          <Chip label="Isolation" selected={f.type === 'isolation'} onPress={() => setF({ ...f, type: 'isolation' })} />
        </View>
      </View>
      <View style={{ gap: theme.space.sm }}>
        <Label>Movement</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.sm }}>
          {PATTERNS.map(p => <Chip key={p} label={p[0].toUpperCase() + p.slice(1)} selected={f.pattern === p} onPress={() => setF({ ...f, pattern: p })} />)}
        </View>
      </View>
      <View style={{ gap: theme.space.sm }}>
        <Label>Muscles: tap once for primary, twice for secondary</Label>
        <BodyMap mode="pick" primary={f.primaryMuscles} secondary={f.secondaryMuscles} onChange={(primaryMuscles, secondaryMuscles) => setF({ ...f, primaryMuscles, secondaryMuscles })} />
        <Text style={{ color: theme.color.muted }}>
          Primary: {f.primaryMuscles.map(m => MUSCLE_LABELS[m as Muscle]).join(', ') || 'none'} · Secondary: {f.secondaryMuscles.map(m => MUSCLE_LABELS[m as Muscle]).join(', ') || 'none'}
        </Text>
      </View>
      <Field label="Notes" value={f.notes} onChangeText={notes => setF({ ...f, notes })} multiline style={{ minHeight: 80 }} />
      <Button size="lg" label="Save" disabled={!valid} onPress={save} />
      {id && (
        <Button
          kind={confirmDelete ? 'danger' : 'ghost'}
          label={confirmDelete ? 'Tap again to delete' : 'Delete exercise'}
          onPress={async () => {
            if (!confirmDelete) return setConfirmDelete(true)
            await remove({ id: id as Id<'exercises'> })
            router.replace('/exercises')
          }}
        />
      )}
    </Screen>
  )
}
