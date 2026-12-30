import { useQuery } from 'convex/react'
import { useAudioPlayer } from 'expo-audio'
import { useKeepAwake } from 'expo-keep-awake'
import { router, useLocalSearchParams } from 'expo-router'
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { Alert, AppState, KeyboardAvoidingView, Platform, Pressable, ScrollView, type ScrollViewInstance, View } from 'react-native'
import { Text, AnimatedText } from '@/components/ui/Text'
import Animated from 'react-native-reanimated'
import { SafeAreaView } from 'react-native-safe-area-context'
import { api } from '../../../convex/_generated/api'
import type { Doc, Id } from '../../../convex/_generated/dataModel'
import type { Targets } from '../../../convex/schema'
import { WorkoutGrid } from '@/components/coach/WorkoutGrid'
import { SetEditor } from '@/components/coach/SetEditor'
import { FinishSheet } from '@/components/coach/FinishSheet'
import { RestTimer } from '@/components/coach/RestTimer'
import { describeTarget, SetInputs, useSetValues } from '@/components/coach/SetCard'
import { type Cue, type SetValues, stepAt, useCoach } from '@/components/coach/useCoach'
import { ExercisePicker } from '@/components/exercise/ExercisePicker'
import { Summary } from '@/components/session/Summary'
import { Button } from '@/components/ui/Button'
import { Tick } from '@/components/ui/Hatch'
import { Paper } from '@/components/ui/Paper'
import { Sheet } from '@/components/ui/Sheet'
import { ACTIVITY_KINDS } from '@/lib/activity'
import { nextBeat, restRemaining } from '@/lib/activeSession'
import { type Logged, shortSet, workoutGrid } from '@/lib/circuit'
import { isLastRound, type Position, timerAlerts } from '@/lib/coach'
import { cancelRestNotification, clearLiveWorkout, notifyRestAt, showLiveWorkout } from '@/platform'
import type { LoggedSet } from '@/lib/rules'
import { useLayout } from '@/layout'
import { enter, exit, useMotion } from '@/motion'
import { display, theme } from '@/theme'
import { lapBest } from '@/lib/moments'
import { Feather } from '@expo/vector-icons'
import { AnimationView } from '@/components/animation/AnimationView'
import { animationFor } from '@/lib/animations'
import { usePref } from '@/lib/prefs'

const card = { borderWidth: theme.rule, borderColor: theme.color.line, borderRadius: theme.radius.sm, padding: theme.space.lg, gap: theme.space.sm } as const

function elapsed(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  return `${h ? `${h}:` : ''}${String(m).padStart(h ? 2 : 1, '0')}:${String(s % 60).padStart(2, '0')}`
}

export default function CoachScreen() {
  useKeepAwake()
  const params = useLocalSearchParams<{ workoutId?: string; empty?: string; kind?: string; programId?: string }>()
  const coachParams = useMemo(() => ({
    workoutId: params.workoutId, programId: params.programId, empty: params.empty === '1',
    kind: ACTIVITY_KINDS.find(k => k === params.kind),
  }), [params.workoutId, params.programId, params.empty, params.kind])
  const sounds = {
    tick: useAudioPlayer(require('@/assets/sounds/tick.wav')),
    go: useAudioPlayer(require('@/assets/sounds/go.wav')),
    rest: useAudioPlayer(require('@/assets/sounds/rest.wav')),
  }
  const play = (c: Cue) => {
    const p = sounds[c]
    void p.seekTo(0)
    p.play()
  }
  const coach = useCoach(coachParams, play)
  const { active } = coach
  const { wide } = useLayout()
  const { reduce } = useMotion()
  const [showMoves, setShowMoves] = usePref('coachAnimations')
  const [now, setNow] = useState(Date.now())
  const [picker, setPicker] = useState(false)
  const [editing, setEditing] = useState<string | null>(null) // clientId of the logged set being changed
  const [viewH, setViewH] = useState(0)
  const [mainH, setMainH] = useState(0)
  const scroll = useRef<ScrollViewInstance>(null)
  const [finishing, setFinishing] = useState(false)
  const [finished, setFinished] = useState<Id<'sessions'> | null>(null)
  const [pop, setPop] = useState(0) // Done set: a quick check-mark pop over the screen
  const [best, setBest] = useState<string | null>(null) // …and a "best lap" call-out when the set beat this session's others
  useEffect(() => {
    if (!pop) return
    const t = setTimeout(() => setPop(0), best ? 1800 : 650)
    return () => clearTimeout(t)
  }, [pop])

  const ids = useMemo(() => [...new Set(active?.blocks.flatMap(b => b.exercises.map(e => e.exerciseId)) ?? [])], [active?.blocks])
  const exercises = useQuery(api.exercises.many, ids.length ? { ids } : 'skip')
  const byId = useMemo(() => new Map((exercises ?? []).map(e => [e._id as string, e])), [exercises])
  const names = useMemo(() => new Map([...byId].map(([id, e]) => [id, e.name])), [byId])
  // Last time's sets for every exercise at once, so each step fills in straight away.
  const lastTimes = useQuery(api.sessions.lastForMany, active && ids.length ? { exerciseIds: ids, before: active.startedAt } : 'skip')
  const logged = useQuery(api.sessions.get, active ? { id: active.sessionId as Id<'sessions'> } : 'skip')

  // Ticker: drives the clocks, the last-3-seconds ticks of timed blocks, and timers running out.
  const lastTick = useRef(-1)
  // One beat for every clock: it fires on the workout clock's whole seconds, and countdowns end on those same
  // seconds, so the elapsed clock and the timer always change together.
  const beatFrom = active?.startedAt
  useEffect(() => {
    if (beatFrom === undefined) return
    let t: ReturnType<typeof setTimeout>
    const tick = () => { const n = Date.now(); setNow(n); t = setTimeout(tick, nextBeat(beatFrom, n) - n + 5) }
    tick()
    return () => clearTimeout(t)
  }, [beatFrom])
  const remaining = active ? (active.pausedLeft !== undefined ? Math.ceil(active.pausedLeft / 1000) : restRemaining(active, now)) : 0

  // Minimised: the phone keeps time. One notification says what's on and counts down; every timer change still to
  // come updates that same notification (with a sound). Back in the app, it goes and the coach catches up.
  const live = useRef({ active, byId })
  useEffect(() => { live.current = { active, byId } })
  useEffect(() => {
    const sub = AppState.addEventListener('change', state => {
      const { active: a, byId: names } = live.current
      if (!a) return
      const nameAt = (p: Position) => names.get(a.blocks[p.blockIndex]?.exercises[p.exerciseIndex]?.exerciseId ?? '')?.name ?? 'next exercise'
      if (state === 'background') {
        const p = stepAt(a.step)
        const what = a.step.kind === 'rest' ? 'Resting' : p ? `${nameAt(p)} · round ${p.round}` : 'Workout'
        cancelRestNotification()
        if (a.restEndsAt !== null) {
          void showLiveWorkout(what, a.step.kind === 'work' ? 'Interval' : 'Rest', a.restEndsAt, timerAlerts(a.blocks, a.step, a.restEndsAt, nameAt))
        } else {
          void showLiveWorkout(what, a.pausedLeft !== undefined ? 'Paused' : 'Workout in progress', null, [])
        }
      } else if (state === 'active') {
        clearLiveWorkout()
        if (a.step.kind === 'rest' && a.step.next.kind !== 'work' && a.restEndsAt !== null && a.restEndsAt > Date.now()) void notifyRestAt(a.restEndsAt)
        setNow(Date.now())
      }
    })
    return () => { sub.remove(); clearLiveWorkout() }
  }, [])
  useEffect(() => {
    if (!active || active.restEndsAt === null) return
    if (remaining === 0) {
      coach.timerEnded()
      return
    }
    const at = stepAt(active.step)
    const timed = at && active.blocks[at.blockIndex]?.kind === 'timed'
    if (timed && remaining <= 3 && remaining !== lastTick.current) {
      lastTick.current = remaining
      play('tick')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining, active?.restEndsAt])

  if (finished) return <Summary sessionId={finished} onDone={() => router.replace('/')} />
  if (coach.missing) {
    return (
      <SafeAreaView style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: theme.space.lg }}>
        <Text style={{ fontSize: 18 }}>That workout couldn't be found.</Text>
        <Button label="Back" onPress={() => router.back()} />
      </SafeAreaView>
    )
  }
  if (coach.other) {
    return (
      <SafeAreaView style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: theme.space.lg, padding: theme.space.lg }}>
        <Text style={{ fontSize: 20, fontWeight: '700', color: theme.color.text, textAlign: 'center' }}>You have a workout in progress</Text>
        <Button size="lg" label="Resume it" onPress={coach.resumeOther} />
        <Button kind="secondary" size="lg" label="Finish it and start this one" onPress={() => void coach.replaceOther().catch(e => Alert.alert('Could not finish it', String(e.message ?? e)))} />
      </SafeAreaView>
    )
  }
  if (!active) return null

  const step = active.step
  const at = stepAt(step)
  const be = at ? active.blocks[at.blockIndex]?.exercises[at.exerciseIndex] : undefined
  // An exercise deleted since the workout was planned isn't returned: stand in a reps-and-weight one so the step still works.
  const ex = be ? (byId.get(be.exerciseId) ?? (exercises ? deletedExercise(be.exerciseId) : undefined)) : undefined
  // Confirmed sets, with the outbox on top: those are newer, or edited since.
  const waiting = new Set(active.pending.map(p => p.clientId))
  const sets: (Logged & { _id?: Id<'sets'> })[] = [...(logged?.sets ?? []).filter(s => !waiting.has(s.clientId)), ...active.pending]
  const grid = workoutGrid(active.blocks, sets, step.kind === 'roundEnd' ? null : at)
  // The current cell carries the planned set: this session's last values for the exercise, else its targets.
  const last = be ? active.last?.[be.exerciseId] : undefined
  const planned = last ? shortSet({ ...last, toFailure: false })
    : be ? [describeTarget(be.targets.reps), describeTarget(be.targets.weight)].filter(Boolean).join(' × ') : ''
  // One screen: the table gets the height the controls leave, and scrolls inside it when the workout is longer.
  const room = Math.max(TABLE_MIN, viewH - (wide ? 0 : mainH + theme.space.md) - theme.space.md * 2)
  const gridView = grid.rows.length > 0 && viewH > 0 && (
    <WorkoutGrid grid={grid} names={names} big={wide} currentLabel={planned || undefined} maxHeight={room} onEdit={s => setEditing(s.clientId)} />
  )
  const edited = editing ? sets.find(s => s.clientId === editing) : undefined

  const paused = active.pausedLeft !== undefined
  const pauseButton = (
    <Button kind={paused ? 'primary' : 'secondary'} size="lg" label={paused ? 'Resume' : 'Pause'} onPress={paused ? coach.resume : coach.pause} style={{ flex: 1, paddingHorizontal: theme.space.sm }} />
  )

  // The exercise you're on (or, resting, the one coming up). The figure stays mounted from step to step, so it glides.
  const animation = ex && step.kind !== 'roundEnd' ? animationFor(ex) : undefined
  const moveToggle = animation && (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: showMoves }} accessibilityLabel="Show animations"
      onPress={() => { setShowMoves(!showMoves); if (!showMoves) setTimeout(() => scroll.current?.scrollToEnd({ animated: !reduce }), 80) }}
      style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? theme.color.soft : theme.color.shade })}>
      <Feather name={showMoves ? 'eye-off' : 'play-circle'} size={22} color={theme.color.accent} />
    </Pressable>
  )
  const moves = animation && showMoves && <AnimationView animation={animation} height={wide ? 320 : 220} />
  const digits = wide ? 120 : 84

  // A new step crossfades in: the timer swapping between work and rest mustn't jump about.
  const main = (
    <Animated.View
      key={`${step.kind}:${JSON.stringify(at)}`}
      entering={enter.swap}
      style={{ gap: theme.space.md }}>
      {step.kind === 'set' && ex && be && (
        <SetStep
          exercise={ex}
          targets={be.targets}
          at={step.at}
          last={lastTimes?.[be.exerciseId]}
          max={wide ? 84 : 56}
          aside={moveToggle}
          thisSession={active.last?.[be.exerciseId]}
          planned={!!active.program}
          note={active.program?.deload ? 'Deload: keep it easy, stop well short of failure' : active.program?.notes[be.exerciseId]}
          hint={!active.program?.deload && active.goal === 'hypertrophy' && isLastRound(active.blocks, step.at) ? 'Last set: take it near or to failure' : undefined}
          onDone={v => {
            setBest(lapBest(v, sets.filter(x => x.exerciseId === be.exerciseId).map(x => ({ ...x, toFailure: false }))))
            coach.doneSet(v)
            setPop(Date.now())
          }}
        />
      )}
      {step.kind === 'rest' && (active.restEndsAt !== null || paused) && (
        <View style={{ alignItems: 'center', gap: theme.space.md }}>
          <TitleRow over="Next" title={ex?.name ?? (step.next.kind === 'done' ? 'Finish' : '…')} aside={moveToggle} />
          <RestTimer size={digits} remaining={remaining} label={paused ? 'Paused' : 'Rest'} />
          <View style={{ flexDirection: 'row', gap: theme.space.md, alignSelf: 'stretch' }}>
            <Button kind="secondary" size="lg" label="+15 s" onPress={() => coach.addRest(15)} style={{ flex: 1 }} />
            {pauseButton}
            <Button kind="secondary" size="lg" label="Skip" accessibilityLabel="Skip rest" onPress={coach.skipRest} style={{ flex: 1 }} />
          </View>
        </View>
      )}
      {step.kind === 'work' && (active.restEndsAt !== null || paused) && (
        <View style={{ alignItems: 'center', gap: theme.space.md }}>
          <TitleRow title={ex?.name ?? '…'} aside={moveToggle} />
          <RestTimer size={digits} remaining={remaining} label={paused ? 'Paused' : `Interval ${step.at.round}`} color={theme.color.red} />
          <View style={{ flexDirection: 'row', gap: theme.space.md, alignSelf: 'stretch' }}>{pauseButton}</View>
        </View>
      )}
      {step.kind === 'roundEnd' && (
        <View style={[card, { alignItems: 'center', gap: theme.space.lg }]}>
          <Text style={{ fontSize: 28, fontWeight: '700', color: theme.color.text }}>Round {step.at.round} done</Text>
          <Button size="xl" label="Another round" onPress={() => coach.choose('anotherRound')} style={{ alignSelf: 'stretch' }} />
          <Button
            size="xl"
            kind="secondary"
            label={step.at.blockIndex < active.blocks.length - 1 ? 'Next block' : 'Finish blocks'}
            onPress={() => coach.choose('nextBlock')}
            style={{ alignSelf: 'stretch' }}
          />
        </View>
      )}
      {step.kind === 'done' && (
        <View style={[card, { alignItems: 'center', gap: theme.space.lg }]}>
          <Text style={{ fontSize: 26, fontWeight: '700', color: theme.color.text }}>
            {active.blocks.length ? 'All blocks done' : 'Empty workout'}
          </Text>
          <Text style={{ color: theme.color.muted, textAlign: 'center' }}>Add an exercise to keep going, or finish up.</Text>
          <Button size="xl" label="Add exercise" onPress={() => setPicker(true)} style={{ alignSelf: 'stretch' }} />
          <Button size="xl" kind="secondary" label="Finish workout" onPress={() => setFinishing(true)} style={{ alignSelf: 'stretch' }} />
        </View>
      )}
    </Animated.View>
  )

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.color.bg }}>
      <Paper />
      <View
        style={{
          flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: theme.space.sm,
          paddingHorizontal: theme.space.lg, paddingVertical: theme.space.xs, borderBottomWidth: theme.rule, borderColor: theme.color.line,
        }}>
        <Text numberOfLines={1} style={[display(wide ? 30 : 26), { flexShrink: 0 }]}>{at ? `Round ${at.round}` : 'Workout'}</Text>
        <View style={{ alignItems: 'center', flexShrink: 1 }}>
          <Text numberOfLines={1} style={{ fontSize: wide ? 26 : 22, fontWeight: '600', fontVariant: ['tabular-nums'] }} accessibilityLabel={`Elapsed ${elapsed(now - active.startedAt)}`}>
            {elapsed(now - active.startedAt)}
          </Text>
          {active.program && <Text numberOfLines={1} style={{ color: theme.color.muted, fontSize: 13, fontWeight: '600' }}>{active.program.label}</Text>}
          {active.pending.length > 0 && <Text style={{ color: theme.color.muted, fontSize: 13 }}>saving {active.pending.length}…</Text>}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          {(step.kind === 'set' || step.kind === 'work' || step.kind === 'rest') && (
            <>
              <HeaderIcon icon="skip-forward" label="Skip exercise" onPress={coach.skip} />
              <HeaderIcon icon="plus" label="Add exercise" onPress={() => setPicker(true)} />
            </>
          )}
          <Button kind="ghost" label="End" onPress={() => setFinishing(true)} />
        </View>
      </View>
      <KeyboardAvoidingView behavior={Platform.OS === 'web' ? undefined : 'padding'} style={{ flex: 1 }}>
      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" onLayout={e => setViewH(e.nativeEvent.layout.height)}
        contentContainerStyle={{ paddingHorizontal: theme.space.lg, paddingVertical: theme.space.md, gap: wide ? theme.space.xl : theme.space.md, flexDirection: wide ? 'row' : 'column', alignItems: wide ? 'flex-start' : 'stretch' }}>
        {/* Unfolded: the table on the left page, the set on the right, one ruled line between them. */}
        <View style={wide && { flex: 1 }}>{gridView}</View>
        {wide && <View style={{ width: theme.rule, alignSelf: 'stretch', backgroundColor: theme.color.line }} />}
        <View style={wide && { flex: 1.2, gap: theme.space.md }}>
          <View onLayout={e => setMainH(e.nativeEvent.layout.height)}>{main}</View>
          {wide && moves}
        </View>
        {!wide && moves}
      </ScrollView>
      </KeyboardAvoidingView>
      {pop > 0 && (
        <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View
            key={pop}
            entering={enter.fade}
            exiting={exit.fade}
            accessibilityLiveRegion="polite"
            style={{ minWidth: 128, height: 128, paddingHorizontal: best ? theme.space.lg : 0, borderRadius: theme.radius.lg, backgroundColor: best ? theme.color.accent : theme.color.highlight, alignItems: 'center', justifyContent: 'center', boxShadow: theme.lift }}>
            <Tick size={best ? 56 : 80} color={best ? theme.color.accentText : theme.color.ink} />
            {best && <Text style={{ fontSize: 22, fontWeight: '800', color: theme.color.accentText }}>{best}</Text>}
          </Animated.View>
        </View>
      )}
      <ExercisePicker open={picker} onClose={() => setPicker(false)} onPick={coach.addExercise} kind={active.kind ?? 'mixed'} />
      <Sheet popup open={!!edited} onClose={() => setEditing(null)} title={edited ? `${names.get(edited.exerciseId) ?? 'Set'} · round ${edited.round}` : ''}>
        {edited && (
          <SetEditor key={edited.clientId} set={edited}
            onSave={v => { coach.editSet(edited, v, !sets.some(s => s.exerciseId === edited.exerciseId && s.completedAt > edited.completedAt)); setEditing(null) }}
            // Not on the server yet: nothing to delete there until it is.
            onDelete={edited._id && (() => { coach.deleteSet(edited._id!); setEditing(null) })} />
        )}
      </Sheet>
      <FinishSheet
        open={finishing}
        onClose={() => setFinishing(false)}
        onFinish={async (feeling, note) => {
          const id = await coach.finish(feeling, note)
          setFinishing(false)
          if (id) setFinished(id as Id<'sessions'>)
        }}
      />
    </SafeAreaView>
  )
}

const TABLE_MIN = 150 // the header and about three exercises, however little room there is

function HeaderIcon({ icon, label, onPress }: { icon: 'skip-forward' | 'plus'; label: string; onPress: () => void }) {
  return (
    <Button kind="ghost" accessibilityLabel={label} onPress={onPress} style={{ width: 44, paddingHorizontal: 0 }}>
      <Feather name={icon} size={24} color={theme.color.accent} />
    </Button>
  )
}

function TitleRow({ title, over, aside }: { title: string; over?: string; aside?: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', gap: theme.space.sm }}>
      <View style={{ flex: 1 }}>
        {over && <Text style={{ fontSize: 14, fontWeight: '700', color: theme.color.muted }}>{over}</Text>}
        <Text accessibilityRole="header" numberOfLines={2} style={display(36)}>{title}</Text>
      </View>
      {aside}
    </View>
  )
}

const deletedExercise = (id: string) =>
  ({ _id: id, name: 'Deleted exercise', tracks: ['reps', 'weight'], pattern: 'push', primary: [], secondary: [] }) as unknown as Doc<'exercises'>

function SetStep({ exercise, targets, at, last, max, aside, thisSession, planned, note, hint, onDone }: {
  planned?: boolean
  note?: string
  exercise: Doc<'exercises'>
  targets: Targets
  at: Position
  last: LoggedSet[] | undefined
  max: number
  aside?: ReactNode
  thisSession?: Omit<SetValues, 'toFailure'>
  hint?: string
  onDone: (v: SetValues) => void
}) {
  const [values, setValues] = useSetValues(exercise, targets, last, JSON.stringify(at), thisSession, planned)
  const target = [describeTarget(targets.reps, ' reps'), describeTarget(targets.weight, ' kg'), describeTarget(targets.time, ' s')]
    .filter(Boolean)
    .join(' · ')
  return (
    <View style={{ gap: theme.space.sm }}>
      <View accessibilityLabel={`Round ${at.round}, ${exercise.name}`}>
        <TitleRow title={exercise.name} aside={aside} />
        {target ? <Text style={{ fontSize: 17, fontWeight: '500' }}>Target {target}</Text> : null}
        {note ? <Text style={{ fontSize: 15, color: theme.color.muted }}>{note}</Text> : null}
        {hint ? (
          <AnimatedText entering={enter.fade} style={{ color: theme.color.red, fontWeight: '700', fontSize: 15 }}>
            {hint}
          </AnimatedText>
        ) : null}
      </View>
      <SetInputs exercise={exercise} values={values} onChange={setValues} max={max} />
      <Button size="xl" kind="next" label="Done set" onPress={() => onDone(values)} style={{ alignSelf: 'stretch' }} />
    </View>
  )
}

