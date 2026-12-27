import { useMutation, useQuery } from 'convex/react'
import { router, useLocalSearchParams } from 'expo-router'
import { useMemo, useState } from 'react'
import { View } from 'react-native'
import { api } from '../../../convex/_generated/api'
import { Button } from '@/components/ui/Button'
import { Chip } from '@/components/ui/Chip'
import { Label } from '@/components/ui/Field'
import { Screen } from '@/components/ui/Screen'
import { Text } from '@/components/ui/Text'
import { generate, generateClimbing, seeded } from '@/lib/generate'
import { atPlace, type Place, PLACES } from '@/lib/places'
import { ACTIVITY, ACTIVITY_KINDS, type ActivityKind, generateRun, offers, RUN_GOALS, runFinisher } from '@/lib/activity'
import { Segmented } from '@/components/ui/Segmented'
import { soreFrom } from '@/lib/injuries'
import { muscleSets } from '@/lib/heat'
import { MUSCLE_LABELS, MUSCLES, type Muscle } from '@/lib/muscles'
import { describeTarget } from '@/components/coach/SetCard'
import { weekStart } from '@/lib/week'
import { theme } from '@/theme'

const CLIMB_HINT = {
  strength: 'Strength: limit boulders, max hangs, campus, then weighted pulls.',
  hypertrophy: 'Muscle: 4×4 boulders and repeaters, for power endurance.',
  endurance: 'Endurance: mileage on the circuit wall and a circuit Tabata.',
} as const
const GOALS = [['strength', 'Strength'], ['hypertrophy', 'Muscle'], ['endurance', 'Endurance']] as const
const label = (m: string) => MUSCLE_LABELS[m as Muscle] ?? m
const RUN_HINT = {
  strength: 'Speed: 6 × 400 m repeats between an easy kilometre each side.',
  hypertrophy: 'Tempo: an easy warm-up, then 5 km steady.',
  endurance: 'Distance: one long, easy 10 km.',
} as const
const CLIMB_GOALS = { strength: 'limit', hypertrophy: 'power endurance', endurance: 'endurance' } as const

/**
 * Pick what kind, a goal, and for a workout where and what to train (or "whatever's behind this week"); the rules
 * build an ordinary, editable activity of that kind.
 */
export default function Generate() {
  const params = useLocalSearchParams<{ kind?: string }>()
  const [kind, setKind] = useState<ActivityKind>(ACTIVITY_KINDS.find(k => k === params.kind) ?? 'workout')
  const [goal, setGoal] = useState<'strength' | 'hypertrophy' | 'endurance'>('hypertrophy')
  const [where, setWhere] = useState<Exclude<Place, 'climbing'>>('gym')
  const place: Place = kind === 'climb' ? 'climbing' : kind === 'workout' ? where : 'gym'
  const missing = useQuery(api.seed.missingStarters, {})
  const addStarters = useMutation(api.seed.addMissingStarters)
  const [areas, setAreas] = useState<string[] | 'undertrained'>('undertrained')
  const [count, setCount] = useState(5)
  const [seed, setSeed] = useState(0) // 0 = the rules' first choice; Shuffle picks another
  // Fixed once per visit so the query arguments don't change on every render.
  const since = useMemo(() => ({ sets: Math.min(weekStart(), Date.now() - 48 * 3_600_000) }), [])
  const library = useQuery(api.exercises.list)
  const sets = useQuery(api.sessions.setsSince, { from: since.sets })
  const last = useQuery(api.exercises.lastRecords, {})
  const injuries = useQuery(api.injuries.list, {})
  const create = useMutation(api.workouts.create)
  const [saving, setSaving] = useState(false)

  const current = (injuries ?? []).filter(i => !i.resolvedOn)
  const sick = current.some(i => i.kind === 'sickness')
  const result = useMemo(() => {
    if (!library || !sets || !last || !injuries) return null
    const exercises = library.filter(e => !soreFrom(e, injuries).length)
    const muscles = new Map(library.map(e => [e._id as string, { primary: e.primaryMuscles, secondary: e.secondaryMuscles }]))
    const now = Date.now()
    const injured = injuries.filter(i => !i.resolvedOn && i.kind !== 'sickness').map(i => i.muscle)
    if (kind === 'climb') return { ...generateClimbing({ exercises, goal, count, last, now, injured }), targets: [], rested: [] }
    if (kind === 'run') return { blocks: generateRun(exercises, goal), targets: [], rested: [] }
    // Lifting picks only from workout exercises, so a run or a boulder never stands in for a quad or forearm lift.
    const lifted = generate({
      exercises: exercises.filter(e => offers('workout', e) && atPlace(place, e.equipment)), goal, areas, last, now, random: seed ? seeded(seed) : undefined,
      count: kind === 'mixed' ? Math.max(1, count - 1) : count,
      recent: muscleSets(sets, muscles, now - 48 * 3_600_000, now),
      week: muscleSets(sets, muscles, weekStart(), now),
      injured,
    })
    const finisher = kind === 'mixed' && lifted.blocks.length ? runFinisher(exercises) : undefined
    return finisher ? { ...lifted, blocks: [...lifted.blocks, finisher] } : lifted
  }, [library, sets, last, injuries, goal, areas, count, seed, place, kind])
  const byId = new Map((library ?? []).map(e => [e._id as string, e]))
  const goalName = GOALS.find(g => g[0] === goal)![1]
  const name = kind === 'climb' ? `Climbing · ${CLIMB_GOALS[goal]}`
    : kind === 'run' ? `Run · ${RUN_GOALS[goal]}`
      : `${goalName}: ${(result?.targets ?? []).map(label).join(', ') || 'mixed'}${kind === 'mixed' ? ' + run' : place === 'gym' ? '' : ` · ${PLACES[place].label}`}`
  // Climbing and running joined the starter library later: offer them to a library seeded before.
  const sportMissing = (missing ?? []).length > 0

  const save = async (start: boolean) => {
    if (!result?.blocks.length) return
    setSaving(true)
    const id = await create({ name, notes: 'Generated from the rules. Edit freely.', goal, kind, blocks: result.blocks })
    setSaving(false)
    if (start) router.replace({ pathname: '/session/coach', params: { workoutId: id } })
    else router.replace({ pathname: '/workout/edit', params: { id } })
  }
  const toggle = (m: string) => setAreas(a => (a === 'undertrained' ? [m] : a.includes(m) ? a.filter(x => x !== m) : [...a, m]))

  return (
    <Screen title="Generate" edges={['bottom']}>
      {sick && <Text style={{ fontSize: 17, color: theme.color.red }}>You're logged as sick. A rest day might do more good.</Text>}
      <View style={{ gap: theme.space.sm }}>
        <Label>What kind?</Label>
        <Segmented label="What kind" value={kind} onChange={k => { setKind(k); setSeed(0) }} options={ACTIVITY_KINDS.map(k => [k, ACTIVITY[k].label] as const)} />
        {kind === 'workout' && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {(['gym', 'bodyweight'] as const).map(p => <Chip key={p} label={PLACES[p].label} selected={where === p} onPress={() => setWhere(p)} />)}
          </View>
        )}
        <Text style={{ fontSize: 15, color: theme.color.muted }}>
          {kind === 'climb' ? `Uses the wall, hangboard, campus board, bar and bodyweight. ${CLIMB_HINT[goal]}`
            : kind === 'run' ? RUN_HINT[goal]
              : kind === 'mixed' ? 'Lifts for what needs work, then a short run to finish.'
                : where === 'bodyweight' ? 'Bodyweight exercises only.' : 'Anything in the gym.'}
        </Text>
        {sportMissing && (
          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: theme.space.sm }}>
            <Text style={{ fontSize: 15, flexShrink: 1 }}>{missing!.length} climbing and running exercises aren't in your library yet.</Text>
            <Button kind="next" label="Add them" onPress={() => void addStarters({})} />
          </View>
        )}
      </View>
      <View style={{ gap: theme.space.sm }}>
        <Label>Goal</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {GOALS.map(([g, l]) => <Chip key={g} label={kind === 'run' ? RUN_GOALS[g] : l} selected={goal === g} onPress={() => setGoal(g)} />)}
        </View>
      </View>
      {(kind === 'workout' || kind === 'mixed') && <View style={{ gap: theme.space.sm }}>
        <Label>Train</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          <Chip label="Whatever's behind this week" selected={areas === 'undertrained'} onPress={() => setAreas('undertrained')} />
          {MUSCLES.map(m => <Chip key={m} label={MUSCLE_LABELS[m]} selected={areas !== 'undertrained' && areas.includes(m)} onPress={() => toggle(m)} />)}
        </View>
      </View>}
      {kind !== 'run' && <View style={{ gap: theme.space.sm }}>
        <Label>Exercises</Label>
        <View style={{ flexDirection: 'row' }}>
          {[3, 4, 5, 6, 7].map(n => <Chip key={n} label={String(n)} selected={count === n} onPress={() => setCount(n)} />)}
        </View>
      </View>}

      <View style={{ gap: theme.space.sm, backgroundColor: theme.color.shade, padding: theme.space.lg, borderWidth: theme.rule, borderColor: theme.color.line }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: theme.space.sm, flexWrap: 'wrap' }}>
          <Text accessibilityRole="header" style={{ fontSize: 22, fontWeight: '700', flexShrink: 1 }}>{result ? name : 'Working it out…'}</Text>
          {result && result.blocks.length > 0 && (kind === 'workout' || kind === 'mixed') && <Button kind="secondary" label="Shuffle" accessibilityLabel="Shuffle: pick different exercises" onPress={() => setSeed(s => s + 1)} />}
        </View>
        {result?.rested.length ? <Text style={{ fontSize: 16, color: theme.color.muted }}>Resting {result.rested.map(label).join(', ')}: trained in the last 48 hours.</Text> : null}
        {result && result.blocks.length === 0 && (
          <Text style={{ fontSize: 17 }}>Nothing fits. {kind === 'run' ? 'Add the starter running exercises first.' : areas === 'undertrained' ? 'Everything has had its sets this week.' : 'Pick other areas, or add exercises for these.'}</Text>
        )}
        {result?.blocks.map((b, i) => {
          const be = b.exercises[0]
          return (
            <View key={i} style={{ flexDirection: 'row', gap: theme.space.sm, alignItems: 'baseline', borderBottomWidth: theme.rule / 2, borderColor: theme.color.line, paddingVertical: theme.space.xs }}>
              <Text style={{ fontSize: 18, fontWeight: '700', width: 24 }}>{i + 1}</Text>
              <Text style={{ fontSize: 18, fontWeight: '600', flex: 1 }}>{byId.get(be.exerciseId)?.name}</Text>
              <Text style={{ fontSize: 16, fontVariant: ['tabular-nums'] }}>
                {b.kind === 'timed' ? `${b.rounds} × ${b.workSec}/${b.restSec} s` : `${b.rounds} × ${describeTarget(be.targets.reps) || describeTarget(be.targets.time, ' s') || describeTarget(be.targets.distance, ' m') || 'as you go'}`}
                {be.targets.weight ? ` @ ${describeTarget(be.targets.weight, ' kg')}` : ''}
              </Text>
            </View>
          )
        })}
        {result && result.blocks.length > 0 && (
          <View style={{ gap: theme.space.sm, marginTop: theme.space.sm }}>
            <Button size="lg" label="Save & start" disabled={saving} onPress={() => void save(true)} />
            <Button kind="secondary" label="Save and edit first" disabled={saving} onPress={() => void save(false)} />
          </View>
        )}
      </View>
    </Screen>
  )
}
