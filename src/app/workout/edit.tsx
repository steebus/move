import { useMutation, useQuery } from 'convex/react'
import { router, Stack, useLocalSearchParams } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { View } from 'react-native'
import { Text } from '@/components/ui/Text'
import { api } from '../../../convex/_generated/api'
import type { Id } from '../../../convex/_generated/dataModel'
import type { Block, Goal } from '../../../convex/schema'
import { ExercisePicker } from '@/components/exercise/ExercisePicker'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/components/ui/Toast'
import { Chip } from '@/components/ui/Chip'
import { Field, Label } from '@/components/ui/Field'
import { Screen } from '@/components/ui/Screen'
import { BlockCard } from '@/components/workout/BlockCard'
import { blockPeak, tracked } from '@/lib/effort'
import { EquipmentButton } from '@/components/workout/EquipmentButton'
import { WorkoutGlance } from '@/components/workout/WorkoutGlance'
import { SwapSheet } from '@/components/workout/SwapSheet'
import { move, superset } from '@/lib/blocks'
import { swapTargets } from '@/lib/swap'
import { type Last, suggestTargets } from '@/lib/load'
import { goalDefaults } from '@/lib/rules'
import { ACTIVITY, ACTIVITY_KINDS, type ActivityKind, offers } from '@/lib/activity'
import { Segmented } from '@/components/ui/Segmented'
import { theme } from '@/theme'

const PLACEHOLDER: Record<ActivityKind, string> = { workout: 'e.g. Upper/lower circuit', run: 'e.g. Tuesday tempo', climb: 'e.g. Fingers and boulders', mixed: 'e.g. Lift then run' }
const GOALS: [Goal, string][] = [[null, 'None'], ['strength', 'Strength'], ['hypertrophy', 'Muscle'], ['endurance', 'Endurance']]

type Item = { key: number; block: Block; open: boolean; selected: boolean }
let nextKey = 1
const item = (block: Block, open = true): Item => ({ key: nextKey++, block, open, selected: false })
const letterOf = (i: number) => (i < 26 ? String.fromCharCode(65 + i) : `B${i + 1}`)

/** A new goal resets every set block's rests, rep ranges and starting loads (from last time, per src/lib/load.ts). */
function applyGoal(blocks: Block[], goal: Goal, exOf: (id: string) => { tracks: string[]; pattern: string } | undefined, last: Record<string, Last>): Block[] {
  const d = goalDefaults(goal)
  return blocks.map(b => b.kind !== 'standard' ? b : {
    ...b,
    ...(b.exercises.length > 1 ? {} : { restBetweenSec: d.restBetweenSec }),
    restAfterRoundSec: d.restAfterRoundSec,
    exercises: b.exercises.map(e => {
      const ex = exOf(e.exerciseId)
      return ex ? { ...e, targets: { ...e.targets, ...suggestTargets(ex, goal, last[e.exerciseId]) } } : e
    }),
  })
}

function goalSummary(goal: Goal) {
  const d = goalDefaults(goal)
  const reps = d.reps?.kind === 'range' ? `${d.reps.min}–${d.reps.max} reps · ` : ''
  return `${reps}${d.restAfterRoundSec}s rest between rounds`
}

export default function EditWorkout() {
  // `planDate` (and `planTime`): making a new one for that day on the calendar, saved with your activities only if you say so.
  const { id, kind: kindParam, planDate, planTime } = useLocalSearchParams<{ id?: string; kind?: string; planDate?: string; planTime?: string }>()
  const existing = useQuery(api.workouts.get, id ? { id: id as Id<'workouts'> } : 'skip')
  const all = useQuery(api.exercises.list)
  const create = useMutation(api.workouts.create)
  const createPlanned = useMutation(api.plans.createWithWorkout)
  const update = useMutation(api.workouts.update)
  const remove = useMutation(api.workouts.remove)
  const [name, setName] = useState('')
  const [notes, setNotes] = useState('')
  const [restBetween, setRestBetween] = useState('') // workout-wide rest between blocks, seconds; blank = each block's round rest
  const [goal, setGoal] = useState<Goal>(null)
  const [kind, setKind] = useState<ActivityKind>(ACTIVITY_KINDS.find(k => k === kindParam) ?? 'workout')
  const [keep, setKeep] = useState<'once' | 'keep'>('once')
  const [planning, setPlanning] = useState(false)
  const [items, setItems] = useState<Item[]>([])
  const { toast, show } = useToast()
  const blocks = items.map(i => i.block)
  const last = useQuery(api.exercises.lastRecords, {})
  const bests = useQuery(api.exercises.bests, {})
  const [picking, setPicking] = useState<number | null>(null)
  const [swapping, setSwapping] = useState<{ block: number; at: number } | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const ids = useMemo(() => [...new Set(items.flatMap(i => i.block.exercises.map(e => e.exerciseId)))], [items])
  const referenced = useQuery(api.exercises.many, ids.length ? { ids } : 'skip')
  const exercises = useMemo(() => new Map([...(all ?? []), ...(referenced ?? [])].map(e => [e._id as string, e])), [all, referenced])
  // The block with the heaviest planned set, against your bests; only marked when two or more blocks can be scored.
  const peaks = bests ? blocks.map(b => blockPeak({ ...b, exercises: b.exercises.map(e => ({ ...e, targets: tracked(e.targets, exercises.get(e.exerciseId)?.tracks ?? []) })) }, bests)) : []
  const scored = peaks.filter(p => p !== null)
  const hardest = scored.length > 1 ? peaks.indexOf(Math.max(...scored)) : -1
  // Exercises already in that the kind wouldn't offer: kept, but said, so a kind change is never silent.
  const strays = [...new Set(ids.map(i => exercises.get(i)).filter(e => e && !offers(kind, e)).map(e => e!.name))]

  useEffect(() => {
    if (!existing) return
    setName(existing.name); setNotes(existing.notes); setRestBetween(existing.restBetweenBlocksSec === undefined ? '' : String(existing.restBetweenBlocksSec)); setGoal(existing.goal); setKind(existing.kind); setItems(existing.blocks.map(b => item(b, existing.blocks.length <= 2)))
  }, [existing])

  const newBlock = (): Block => {
    const d = goalDefaults(goal)
    return { kind: 'standard', exercises: [], rounds: 3, restBetweenSec: d.restBetweenSec, restAfterRoundSec: d.restAfterRoundSec }
  }
  const patch = (i: number, p: Partial<Item>) => setItems(items.map((x, j) => (j === i ? { ...x, ...p } : x)))
  const selectedCount = items.filter(i => i.selected).length
  const draft = () => {
    const between = restBetween.trim() === '' ? undefined : Math.max(0, Math.round(Number(restBetween)) || 0)
    return { name: name.trim() || ACTIVITY[kind].label, notes, goal, kind, restBetweenBlocksSec: between, blocks: blocks.filter(b => b.exercises.length > 0) }
  }
  const save = async () => {
    const w = draft()
    if (id) { await update({ id: id as Id<'workouts'>, ...w, ...(existing?.oneOff && { oneOff: keep === 'once' }) }); return id as Id<'workouts'> }
    return create(w)
  }
  const plan = async () => {
    setPlanning(true)
    try {
      await createPlanned({ date: planDate!, time: planTime || undefined, workout: { ...draft(), oneOff: keep === 'once' } })
      router.back()
    } catch {
      setPlanning(false)
      show("Couldn't plan it. Try again.")
    }
  }

  return (
    <Screen edges={['bottom']} overlay={toast}>
      {/* The title sits in the header beside the back arrow, so the page starts with the work. */}
      <Stack.Screen options={{ headerTitle: `${id ? 'Edit' : 'New'} ${kind === 'mixed' ? 'mixed session' : ACTIVITY[kind].label.toLowerCase()}`, headerTitleStyle: { fontFamily: theme.family.bold, fontSize: 24 } }} />
      <Field label="Name" value={name} onChangeText={setName} placeholder={PLACEHOLDER[kind]} />
      <View style={{ gap: theme.space.sm }}>
        <Label>Kind</Label>
        <Segmented label="Kind" value={kind} onChange={setKind} options={ACTIVITY_KINDS.map(k => [k, ACTIVITY[k].label] as const)} />
        {strays.length > 0 && (
          <Text style={{ color: theme.color.red }}>
            {strays.join(', ')} {strays.length === 1 ? "isn't" : "aren't"} {kind === 'climb' ? 'climbing' : `a ${ACTIVITY[kind].label.toLowerCase()}`} exercise. They stay, but new ones come only from {ACTIVITY[kind].label.toLowerCase()} exercises{kind === 'workout' ? '' : ', or pick Mixed'}.
          </Text>
        )}
      </View>
      <View style={{ gap: theme.space.sm }}>
        <Label>Goal</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.sm }}>
          {GOALS.map(([g, label]) => (
            <Chip key={label} label={label} selected={goal === g} onPress={() => {
              const was = { goal, items }
              setGoal(g)
              const nb = applyGoal(blocks, g, eid => exercises.get(eid), last ?? {})
              setItems(items.map((x, j) => ({ ...x, block: nb[j] })))
              if (items.length) show('Reps, rests and loads reset for the new goal', () => { setGoal(was.goal); setItems(was.items) })
            }} />
          ))}
        </View>
        {goal && <Text style={{ color: theme.color.muted }}>{goalSummary(goal)}</Text>}
      </View>
      {blocks.some(b => b.exercises.length) && (
        <View style={{ borderWidth: theme.rule, borderColor: theme.color.line, borderRadius: theme.radius.sm, padding: theme.space.md, gap: theme.space.md }}>
          <WorkoutGlance blocks={blocks} exercises={exercises} />
          <EquipmentButton name={name} blocks={blocks} />
        </View>
      )}
      {selectedCount > 0 && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: theme.space.sm, padding: theme.space.sm, backgroundColor: theme.color.highlight, borderWidth: theme.rule, borderColor: theme.color.line }}>
          <Text style={{ fontSize: 16, fontWeight: '700', marginHorizontal: theme.space.xs, color: theme.color.ink }}>{selectedCount} selected</Text>
          <Button kind="primary" label="Superset" disabled={selectedCount < 2} onPress={() => {
            const chosen = items.filter(i => i.selected)
            const at = items.findIndex(i => i.selected)
            const rest = items.filter(i => !i.selected)
            rest.splice(at, 0, item(superset(chosen.map(i => i.block))))
            setItems(rest)
          }} />
          <Button kind="secondary" label="Duplicate" onPress={() => setItems(items.flatMap(i => (i.selected ? [{ ...i, selected: false }, item(i.block, false)] : [i])))} />
          <Button kind="secondary" label="Delete" onPress={() => {
            const before = items
            setItems(items.filter(i => !i.selected))
            show(`Deleted ${selectedCount} ${selectedCount === 1 ? 'block' : 'blocks'}`, () => setItems(before))
          }} />
          <Button kind="secondary" label="Clear" onPress={() => setItems(items.map(i => ({ ...i, selected: false })))} />
        </View>
      )}
      {items.length > 1 && (
        <View style={{ flexDirection: 'row', gap: theme.space.sm, alignSelf: 'flex-end' }}>
          <Button kind="ghost" label="Fold all" onPress={() => setItems(items.map(i => ({ ...i, open: false })))} />
          <Button kind="ghost" label="Unfold all" onPress={() => setItems(items.map(i => ({ ...i, open: true })))} />
        </View>
      )}
      {items.map((it, i) => (
        <BlockCard
          bests={bests}
          hardest={hardest === i}
          key={it.key}
          letter={letterOf(i)}
          block={it.block}
          open={it.open}
          selected={it.selected}
          first={i === 0}
          last={i === items.length - 1}
          exercises={exercises}
          onChange={nb => patch(i, { block: nb })}
          onToggleOpen={() => patch(i, { open: !it.open })}
          onToggleSelect={() => patch(i, { selected: !it.selected })}
          onMove={d => setItems(move(items, i, d))}
          onDuplicate={() => setItems([...items.slice(0, i + 1), item(it.block, false), ...items.slice(i + 1)])}
          onRemove={() => { const before = items; setItems(items.filter((_, j) => j !== i)); show(`Removed block ${letterOf(i)}`, () => setItems(before)) }}
          onAddExercise={() => setPicking(i)}
          onSwap={at => setSwapping({ block: i, at })}
        />
      ))}
      <Button kind="secondary" size="lg" label="+ Add block" onPress={() => { setItems([...items, item(newBlock())]); setPicking(items.length) }} />
      {items.length > 1 && <Field label="Rest between blocks (seconds)" value={restBetween} onChangeText={setRestBetween} keyboardType="number-pad" placeholder="Each block's round rest" />}
      <Field label="Notes" value={notes} onChangeText={setNotes} multiline style={{ minHeight: 70 }} />
      {(planDate || existing?.oneOff) && (
        <View style={{ gap: theme.space.sm }}>
          <Label>Use it again?</Label>
          <Segmented label="Use it again" value={keep} onChange={setKeep} options={[['once', 'Just this once'], ['keep', 'Save to my activities']]} />
          {keep === 'once' && <Text style={{ color: theme.color.muted }}>You can still save it later, from the calendar or after you've done it.</Text>}
        </View>
      )}
      {planDate ? (
        <Button size="lg" label={`Plan for ${new Date(`${planDate}T12:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}`}
          disabled={planning || !blocks.some(b => b.exercises.length)} onPress={() => void plan()} />
      ) : <View style={{ flexDirection: 'row', gap: theme.space.md }}>
        <Button size="lg" kind="secondary" label="Save" style={{ flex: 1 }} onPress={async () => { await save(); router.back() }} />
        <Button size="lg" label="Save & start" style={{ flex: 1 }} disabled={!blocks.some(b => b.exercises.length)} onPress={async () => {
          const wid = await save()
          router.replace({ pathname: '/session/coach', params: { workoutId: wid } })
        }} />
      </View>}
      {id && !existing?.oneOff && (
        <Button kind={confirmDelete ? 'danger' : 'ghost'} label={confirmDelete ? 'Tap again to delete' : 'Delete'} onPress={async () => {
          if (!confirmDelete) return setConfirmDelete(true)
          await remove({ id: id as Id<'workouts'> })
          router.replace('/activity')
        }} />
      )}
      <SwapSheet
        exercise={swapping ? exercises.get(blocks[swapping.block]?.exercises[swapping.at]?.exerciseId) : undefined}
        inWorkout={ids}
        kind={kind}
        onClose={() => setSwapping(null)}
        onPick={to => {
          if (!swapping) return
          const before = items
          const from = blocks[swapping.block].exercises[swapping.at]
          setItems(items.map((it, j) => (j === swapping.block ? { ...it, block: { ...it.block, exercises: it.block.exercises.map((e, k) => (k === swapping.at ? { exerciseId: to._id, targets: swapTargets(e.targets, to, goal, last?.[to._id]) } : e)) } } : it)))
          setSwapping(null)
          show(`${exercises.get(from.exerciseId)?.name} → ${to.name}`, () => setItems(before))
        }}
      />
      <ExercisePicker
        open={picking !== null}
        onClose={() => setPicking(null)}
        kind={kind}
        onPick={eid => {
          if (picking === null) return
          const ex = all?.find(e => e._id === eid)
          const targets = ex ? suggestTargets(ex, goal, last?.[eid]) : {}
          setItems(items.map((it, j) => (j === picking ? { ...it, block: { ...it.block, exercises: [...it.block.exercises, { exerciseId: eid, targets }] } } : it)))
        }}
      />
    </Screen>
  )
}
