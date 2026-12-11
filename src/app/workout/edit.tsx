import { useMutation, useQuery } from 'convex/react'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { View } from 'react-native'
import { Text } from '@/components/ui/Text'
import { api } from '../../../convex/_generated/api'
import type { Id } from '../../../convex/_generated/dataModel'
import type { Block, Goal } from '../../../convex/schema'
import { ExercisePicker } from '@/components/exercise/ExercisePicker'
import { Button } from '@/components/ui/Button'
import { Chip } from '@/components/ui/Chip'
import { Field, Label } from '@/components/ui/Field'
import { Screen } from '@/components/ui/Screen'
import { BlockCard, move } from '@/components/workout/BlockCard'
import { goalDefaults } from '@/lib/rules'
import { theme } from '@/theme'

const GOALS: [Goal, string][] = [[null, 'None'], ['strength', 'Strength'], ['hypertrophy', 'Muscle'], ['endurance', 'Endurance']]

/** Applies a goal's rests to every standard block and its rep range wherever no reps target is set yet. */
function applyGoal(blocks: Block[], goal: Goal, tracksReps: (id: string) => boolean): Block[] {
  const d = goalDefaults(goal)
  return blocks.map(b => b.kind !== 'standard' ? b : {
    ...b,
    restBetweenSec: d.restBetweenSec,
    restAfterRoundSec: d.restAfterRoundSec,
    exercises: b.exercises.map(e => (d.reps && !e.targets.reps && tracksReps(e.exerciseId) ? { ...e, targets: { ...e.targets, reps: d.reps } } : e)),
  })
}

function goalSummary(goal: Goal) {
  const d = goalDefaults(goal)
  const reps = d.reps?.kind === 'range' ? `${d.reps.min}–${d.reps.max} reps · ` : ''
  return `${reps}${d.restAfterRoundSec}s rest between rounds`
}

export default function EditWorkout() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  const existing = useQuery(api.workouts.get, id ? { id: id as Id<'workouts'> } : 'skip')
  const all = useQuery(api.exercises.list)
  const create = useMutation(api.workouts.create)
  const update = useMutation(api.workouts.update)
  const remove = useMutation(api.workouts.remove)
  const [name, setName] = useState('')
  const [notes, setNotes] = useState('')
  const [goal, setGoal] = useState<Goal>(null)
  const [blocks, setBlocks] = useState<Block[]>([])
  const [picking, setPicking] = useState<number | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const ids = useMemo(() => [...new Set(blocks.flatMap(b => b.exercises.map(e => e.exerciseId)))], [blocks])
  const referenced = useQuery(api.exercises.many, ids.length ? { ids } : 'skip')
  const exercises = useMemo(() => new Map([...(all ?? []), ...(referenced ?? [])].map(e => [e._id as string, e])), [all, referenced])

  useEffect(() => {
    if (!existing) return
    setName(existing.name); setNotes(existing.notes); setGoal(existing.goal); setBlocks(existing.blocks)
  }, [existing])

  const newBlock = (): Block => {
    const d = goalDefaults(goal)
    return { kind: 'standard', exercises: [], rounds: 3, restBetweenSec: d.restBetweenSec, restAfterRoundSec: d.restAfterRoundSec }
  }
  const save = async () => {
    const w = { name: name.trim() || 'Workout', notes, goal, blocks: blocks.filter(b => b.exercises.length > 0) }
    if (id) { await update({ id: id as Id<'workouts'>, ...w }); return id as Id<'workouts'> }
    return create(w)
  }

  return (
    <Screen title={id ? 'Edit workout' : 'New workout'} edges={['bottom']}>
      <Field label="Name" value={name} onChangeText={setName} placeholder="e.g. Upper/lower circuit" />
      <View style={{ gap: theme.space.sm }}>
        <Label>Goal</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.sm }}>
          {GOALS.map(([g, label]) => (
            <Chip key={label} label={label} selected={goal === g} onPress={() => {
              setGoal(g)
              setBlocks(applyGoal(blocks, g, eid => !!exercises.get(eid)?.tracks.includes('reps')))
            }} />
          ))}
        </View>
        {goal && <Text style={{ color: theme.color.muted }}>{goalSummary(goal)}</Text>}
      </View>
      {blocks.map((b, i) => (
        <BlockCard
          key={i}
          index={i}
          block={b}
          total={blocks.length}
          exercises={exercises}
          onChange={nb => setBlocks(blocks.map((x, j) => (j === i ? nb : x)))}
          onMove={d => setBlocks(move(blocks, i, d))}
          onRemove={() => setBlocks(blocks.filter((_, j) => j !== i))}
          onAddExercise={() => setPicking(i)}
        />
      ))}
      <Button kind="secondary" size="lg" label="+ Add block" onPress={() => setBlocks([...blocks, newBlock()])} />
      <Field label="Notes" value={notes} onChangeText={setNotes} multiline style={{ minHeight: 70 }} />
      <View style={{ flexDirection: 'row', gap: theme.space.md }}>
        <Button size="lg" kind="secondary" label="Save" style={{ flex: 1 }} onPress={async () => { await save(); router.back() }} />
        <Button size="lg" label="Save & start" style={{ flex: 1 }} disabled={!blocks.some(b => b.exercises.length)} onPress={async () => {
          const wid = await save()
          router.replace({ pathname: '/session/coach', params: { workoutId: wid } })
        }} />
      </View>
      {id && (
        <Button kind={confirmDelete ? 'danger' : 'ghost'} label={confirmDelete ? 'Tap again to delete' : 'Delete workout'} onPress={async () => {
          if (!confirmDelete) return setConfirmDelete(true)
          await remove({ id: id as Id<'workouts'> })
          router.replace('/workouts')
        }} />
      )}
      <ExercisePicker
        open={picking !== null}
        onClose={() => setPicking(null)}
        onPick={eid => {
          if (picking === null) return
          const ex = all?.find(e => e._id === eid)
          const reps = goalDefaults(goal).reps
          const targets = reps && ex?.tracks.includes('reps') ? { reps } : {}
          setBlocks(blocks.map((b, j) => (j === picking ? { ...b, exercises: [...b.exercises, { exerciseId: eid, targets }] } : b)))
        }}
      />
    </Screen>
  )
}
