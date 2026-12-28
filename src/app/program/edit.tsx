import { useMutation, useQuery } from 'convex/react'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { View } from 'react-native'
import { api } from '../../../convex/_generated/api'
import type { Id } from '../../../convex/_generated/dataModel'
import type { Block } from '../../../convex/schema'
import { KindTag } from '@/components/activity/KindPicker'
import { Button } from '@/components/ui/Button'
import { Chip } from '@/components/ui/Chip'
import { Field, Label } from '@/components/ui/Field'
import { Row } from '@/components/ui/Row'
import { cardStyle, Screen } from '@/components/ui/Screen'
import { Segmented } from '@/components/ui/Segmented'
import { Sheet } from '@/components/ui/Sheet'
import { Text } from '@/components/ui/Text'
import { offers } from '@/lib/activity'
import { move } from '@/lib/blocks'
import { generate, seeded } from '@/lib/generate'
import { soreFrom } from '@/lib/injuries'
import { TrainWith, useTrainWith } from '@/components/workout/TrainWith'
import { deloadWeeks, prefer, type ProgramGoal, SPLITS } from '@/lib/program'
import { DELOAD_EVERY } from '@/lib/rules.constants'
import { theme } from '@/theme'

const GOALS: [ProgramGoal, string, string][] = [
  ['strength', 'Strength', '3–6 reps. The weight goes up; the sets stay.'],
  ['hypertrophy', 'Muscle', '6–12 reps. Reps, then weight, with more sets as the weeks go on.'],
  ['endurance', 'Endurance', '15–20 reps, short rests.'],
]
type Day = { key: number; name: string; id?: Id<'workouts'>; made?: { split: string; blocks: Block[] } }
let nextKey = 1

/** Make or change a program: a goal, how long, and the workouts to go round, saved ones or generated. */
export default function EditProgram() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  const programs = useQuery(api.programs.list, id ? {} : 'skip')
  const existing = programs?.find(p => p._id === id)
  const workouts = useQuery(api.workouts.list)
  const library = useQuery(api.exercises.list)
  const last = useQuery(api.exercises.lastRecords, {})
  const injuries = useQuery(api.injuries.list, {})
  const create = useMutation(api.programs.create)
  const update = useMutation(api.programs.update)
  const [name, setName] = useState('')
  const [goal, setGoalState] = useState<ProgramGoal>('hypertrophy')
  const [weeks, setWeeks] = useState(10)
  const [every, setEvery] = useState<number | null>(DELOAD_EVERY.hypertrophy)
  const [days, setDays] = useState<Day[]>([])
  const [count, setCount] = useState(3)
  const { where, usable } = useTrainWith()
  const [seed, setSeed] = useState(1)
  const [picking, setPicking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [loaded, setLoaded] = useState(false)
  useEffect(() => {
    if (!existing || !workouts || loaded) return
    setLoaded(true)
    setName(existing.name); setGoalState(existing.goal); setWeeks(existing.weeks); setEvery(existing.deloadEvery)
    setDays(existing.days.map(d => ({ key: nextKey++, id: d, name: workouts.find(w => w._id === d)?.name ?? 'Deleted workout' })))
  }, [existing, workouts, loaded])

  const goalName = GOALS.find(g => g[0] === goal)![1]
  const title = name.trim() || `${goalName} block`
  const byId = new Map((library ?? []).map(e => [e._id as string, e.name]))
  const ready = !!library && !!last && !!injuries

  /** The rules write one workout per day of the split. Days from saved workouts are left alone. */
  const fill = (g: ProgramGoal, n: number, s: number): Day[] => {
    if (!library || !last || !injuries) return []
    // Lifts you can add weight or reps to, week after week, before anything timed; and not the same ones every day.
    const able = library.filter(e => offers('workout', e) && usable(e) && !soreFrom(e, injuries).length)
    const pool = prefer(able, e => e.tracks.includes('reps') && (where === 'bodyweight' || e.tracks.includes('weight')))
    const used = new Set<string>()
    return SPLITS[n].flatMap((split, i) => {
      const { blocks } = generate({ exercises: prefer(pool, e => !used.has(e._id)), goal: g, areas: split.areas, count: split.count, recent: {}, week: {}, injured: [], last, now: Date.now(), random: seeded(s * 100 + i) })
      blocks.forEach(b => used.add(b.exercises[0].exerciseId))
      return blocks.length ? [{ key: nextKey++, name: split.name, made: { split: split.name, blocks } }] : []
    })
  }
  const regenerate = (g = goal, n = count, s = seed) => setDays([...days.filter(d => !d.made), ...fill(g, n, s)])
  const setGoal = (g: ProgramGoal) => {
    setGoalState(g)
    if (every === DELOAD_EVERY[goal]) setEvery(DELOAD_EVERY[g]) // follows the goal until you choose your own
    if (days.some(d => d.made)) regenerate(g)
  }
  // What you train with changed: make the generated days again from it.
  const made = days.some(d => d.made)
  const fits = useRef(usable)
  useEffect(() => {
    if (fits.current === usable) return
    fits.current = usable
    if (made) regenerate()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usable])
  const save = async () => {
    setBusy(true); setFailed(false)
    const fields = {
      name: title, goal, weeks, deloadEvery: every,
      days: days.map(d => d.id ?? { name: d.name, notes: `Made for ${title}.`, goal, kind: 'workout' as const, blocks: d.made!.blocks }),
    }
    try {
      if (id) { await update({ id: id as Id<'programs'>, ...fields }); router.back() }
      else router.replace({ pathname: '/program/[id]', params: { id: await create(fields) } })
    } catch { setFailed(true); setBusy(false) }
  }
  const deloads = deloadWeeks(weeks, every)

  if (id && !loaded) return <Screen title="Edit program" edges={['bottom']}><Text style={{ color: theme.color.muted }}>{programs && !existing ? "That program doesn't exist any more." : 'Reading it…'}</Text></Screen>
  return (
    <Screen title={id ? 'Edit program' : 'New program'} edges={['bottom']}>
      <Field label="Name" value={name} onChangeText={setName} placeholder={`${goalName} block`} />
      <View style={{ gap: theme.space.sm }}>
        <Label>Goal</Label>
        <Segmented label="Goal" value={goal} onChange={setGoal} options={GOALS.map(([g, l]) => [g, l] as const)} />
        <Text style={{ color: theme.color.muted }}>{GOALS.find(g => g[0] === goal)![2]}</Text>
      </View>
      <View style={{ gap: theme.space.sm }}>
        <Label>Weeks</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.sm }}>
          {[...new Set([4, 6, 8, 10, 12, 16, weeks])].sort((a, b) => a - b).map(n => <Chip key={n} label={String(n)} selected={weeks === n} onPress={() => setWeeks(n)} />)}
        </View>
        <Text style={{ color: theme.color.muted }}>A week is once through your sessions, however many days that takes.</Text>
      </View>
      <View style={{ gap: theme.space.sm }}>
        <Label>Deload</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.sm }}>
          {[4, 5, 6, 8].map(n => <Chip key={n} label={`Every ${n} weeks`} selected={every === n} onPress={() => setEvery(n)} />)}
          <Chip label="Only when suggested" selected={every === null} onPress={() => setEvery(null)} />
        </View>
        <Text style={{ color: theme.color.muted }}>
          {deloads.length ? `Lighter in ${deloads.length > 1 ? `weeks ${deloads.slice(0, -1).join(', ')} and ${deloads.at(-1)}` : `week ${deloads[0]}`}: half the sets, 10% less weight.` : every ? `None falls inside ${weeks} weeks.` : 'None planned. You get a suggestion when it looks due.'} You can move them later.
        </Text>
      </View>

      <View style={{ gap: theme.space.sm }}>
        <Label>Sessions, in order</Label>
        {days.length === 0 && <Text style={{ color: theme.color.muted }}>Add your own workouts, generate them, or mix the two.</Text>}
        {days.map((d, i) => (
          <View key={d.key} style={[cardStyle, { padding: theme.space.lg }]}>
            <Text style={{ fontSize: 18, fontWeight: '700' }}>{i + 1}. {d.name}</Text>
            {d.made && <Text style={{ color: theme.color.muted }}>{d.made.blocks.map(b => byId.get(b.exercises[0].exerciseId)).join(', ')}</Text>}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              <Button kind="ghost" label="Up" accessibilityLabel={`Move ${d.name} up`} disabled={i === 0} onPress={() => setDays(move(days, i, -1))} />
              <Button kind="ghost" label="Down" accessibilityLabel={`Move ${d.name} down`} disabled={i === days.length - 1} onPress={() => setDays(move(days, i, 1))} />
              <Button kind="ghost" label="Remove" accessibilityLabel={`Remove ${d.name}`} onPress={() => setDays(days.filter(x => x.key !== d.key))} />
            </View>
          </View>
        ))}
        <Button kind="secondary" label="+ Add a saved workout" onPress={() => setPicking(true)} />
      </View>
      <View style={[cardStyle, { gap: theme.space.md }]}>
        <Label>Generate sessions</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.sm }}>
          {[1, 2, 3, 4, 5, 6].map(n => <Chip key={n} label={String(n)} selected={count === n} onPress={() => { setCount(n); if (made) regenerate(goal, n) }} />)}
        </View>
        <Text style={{ color: theme.color.muted }}>{SPLITS[count].map(s => s.name).join(', ')}</Text>
        <TrainWith library={library} />
        <Button kind="secondary" disabled={!ready} label={made ? 'Shuffle exercises' : `Generate ${count} ${count === 1 ? 'session' : 'sessions'}`}
          onPress={() => { const s = made ? seed + 1 : seed; setSeed(s); regenerate(goal, count, s) }} />
      </View>

      {failed && <Text style={{ color: theme.color.danger }}>That didn't save. Check your connection and try again.</Text>}
      <Button size="lg" label={id ? 'Save' : 'Start this program'} disabled={busy || days.length === 0} onPress={() => void save()} />

      <Sheet open={picking} onClose={() => setPicking(false)} title="Add a workout">
        {workouts?.length === 0 && <Text style={{ color: theme.color.muted }}>Nothing saved yet. Generate some instead.</Text>}
        {workouts?.map(w => (
          <Row key={w._id} onPress={() => { setDays([...days, { key: nextKey++, id: w._id, name: w.name }]); setPicking(false) }}
            style={{ paddingHorizontal: theme.space.xs, borderBottomWidth: theme.rule / 2, borderColor: theme.color.line }}>
            <Text style={{ fontSize: 18, fontWeight: '600' }}>{w.name}</Text>
            <KindTag kind={w.kind} />
          </Row>
        ))}
      </Sheet>
    </Screen>
  )
}
