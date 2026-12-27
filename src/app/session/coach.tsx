import { useQuery } from 'convex/react'
import { useAudioPlayer } from 'expo-audio'
import { useKeepAwake } from 'expo-keep-awake'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Alert, AppState, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native'
import { Text, AnimatedText } from '@/components/ui/Text'
import Animated from 'react-native-reanimated'
import { SafeAreaView } from 'react-native-safe-area-context'
import { api } from '../../../convex/_generated/api'
import type { Doc, Id } from '../../../convex/_generated/dataModel'
import type { Targets } from '../../../convex/schema'
import { CircuitGrid } from '@/components/coach/CircuitGrid'
import { FinishSheet } from '@/components/coach/FinishSheet'
import { LoggedSets } from '@/components/coach/LoggedSets'
import { RestRing } from '@/components/coach/RestRing'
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
import { circuitGrid, shortSet } from '@/lib/circuit'
import { isLastRound, type Position, timerAlerts } from '@/lib/coach'
import { cancelRestNotification, clearLiveWorkout, notifyRestAt, showLiveWorkout } from '@/platform'
import { useLayout } from '@/layout'
import { enter, exit } from '@/motion'
import { display, theme } from '@/theme'
import { Sequence } from '@/components/coach/Sequence'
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
  const [showMoves, setShowMoves] = usePref('coachAnimations')
  const [now, setNow] = useState(Date.now())
  const [picker, setPicker] = useState(false)
  const [setsOpen, setSetsOpen] = useState(false)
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
  // The grid shows the standard block you're in: confirmed sets plus the ones still waiting to upload.
  const block = at ? active.blocks[at.blockIndex] : undefined
  const sets = [...(logged?.sets ?? []), ...active.pending.filter(p => !logged?.sets.some(s => s.clientId === p.clientId))]
  const grid = block?.kind === 'standard' && at ? circuitGrid(block, at.blockIndex, sets, step.kind === 'roundEnd' ? null : at) : null
  // The current cell carries the planned set: this session's last values for the exercise, else its targets.
  const last = be ? active.last?.[be.exerciseId] : undefined
  const planned = last ? shortSet({ ...last, toFailure: false })
    : be ? [describeTarget(be.targets.reps), describeTarget(be.targets.weight)].filter(Boolean).join(' × ') : ''
  const gridView = grid ? <CircuitGrid grid={grid} names={names} big={wide} currentLabel={planned || undefined} /> : null

  const paused = active.pausedLeft !== undefined
  const timerEnd = paused ? now + active.pausedLeft! : (active.restEndsAt ?? now)
  const pauseButton = (
    <Button kind={paused ? 'primary' : 'secondary'} size="lg" label={paused ? 'Resume' : 'Pause'} onPress={paused ? coach.resume : coach.pause} style={{ flex: 1 }} />
  )

  // A new step crossfades in: the timer swapping between work and rest mustn't jump about.
  const main = (
    <Animated.View
      key={`${step.kind}:${JSON.stringify(at)}`}
      entering={enter.swap}
      
      style={{ gap: theme.space.lg }}>
      {step.kind === 'set' && ex && be && (
        <SetStep
          exercise={ex}
          targets={be.targets}
          at={step.at}
          startedAt={active.startedAt}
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
        <View style={{ alignItems: 'center', gap: theme.space.lg }}>
          <RestRing endsAt={timerEnd} total={step.seconds} remaining={remaining} label={paused ? 'Paused' : 'Rest'} paused={paused} />
          <View style={{ flexDirection: 'row', gap: theme.space.md, alignSelf: 'stretch' }}>
            <Button kind="secondary" size="lg" label="+15 s" onPress={() => coach.addRest(15)} style={{ flex: 1 }} />
            {pauseButton}
            <Button kind="secondary" size="lg" label="Skip" accessibilityLabel="Skip rest" onPress={coach.skipRest} style={{ flex: 1 }} />
          </View>
        </View>
      )}
      {step.kind === 'work' && (active.restEndsAt !== null || paused) && (
        <View style={{ alignItems: 'center', gap: theme.space.lg }}>
          <Text style={{ fontSize: 44, fontWeight: '700', textAlign: 'center' }}>{ex?.name ?? '…'}</Text>
          <RestRing
            endsAt={timerEnd}
            total={step.seconds}
            remaining={remaining}
            label={paused ? 'Paused' : `Interval ${step.at.round}`}
            color={theme.color.red}
            paused={paused}
          />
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

  // The exercise you're on (or, resting, the one coming up). It stays mounted from step to step, so it glides between them.
  const animation = ex && step.kind !== 'roundEnd' ? animationFor(ex) : undefined
  const moves = animation && (
    <View style={{ gap: theme.space.sm }}>
      <Pressable accessibilityRole="switch" accessibilityState={{ checked: showMoves }} accessibilityLabel="Show animations" onPress={() => setShowMoves(!showMoves)}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: theme.space.sm, minHeight: 48, paddingHorizontal: theme.space.md, borderRadius: theme.radius.pill, backgroundColor: pressed ? theme.color.soft : theme.color.shade })}>
        <Feather name={showMoves ? 'eye-off' : 'play-circle'} size={20} color={theme.color.accent} />
        <Text style={{ fontWeight: '700', color: theme.color.accent }}>{showMoves ? 'Hide animations' : 'Show animations'}</Text>
      </Pressable>
      {showMoves && <>
        {step.kind === 'rest' && <Text style={{ fontWeight: '700' }}>Next: {ex!.name}</Text>}
        <AnimationView animation={animation} height={wide ? 320 : 220} />
      </>}
    </View>
  )

  const upNext = <Sequence blocks={active.blocks} step={step} names={byId} restBetween={i => { const b = active.blocks[i]; return b.restAfterBlockSec ?? (b.kind === 'standard' ? b.restAfterRoundSec : 0) }} />

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.color.bg }}>
      <Paper />
      <View
        style={{
          flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: theme.space.sm,
          paddingHorizontal: theme.space.lg, paddingVertical: theme.space.xs, borderBottomWidth: theme.rule, borderColor: theme.color.line,
        }}>
        <Text style={[display(30), { minWidth: 100 }]}>{at ? `Round ${at.round}` : 'Workout'}</Text>
        <View style={{ alignItems: 'center' }}>
          <Text style={{ fontSize: 26, fontWeight: '600', fontVariant: ['tabular-nums'] }} accessibilityLabel={`Elapsed ${elapsed(now - active.startedAt)}`}>
            {elapsed(now - active.startedAt)}
          </Text>
          {active.program && <Text style={{ color: theme.color.muted, fontSize: 13, fontWeight: '600' }}>{active.program.label}</Text>}
          {active.pending.length > 0 && <Text style={{ color: theme.color.muted, fontSize: 13 }}>saving {active.pending.length}…</Text>}
        </View>
        <View style={{ flexDirection: 'row', minWidth: 100, justifyContent: 'flex-end' }}>
          {!wide && <Button kind="ghost" label="Sets" onPress={() => setSetsOpen(true)} />}
          <Button kind="ghost" label="End" onPress={() => setFinishing(true)} />
        </View>
      </View>
      <KeyboardAvoidingView behavior={Platform.OS === 'web' ? undefined : 'padding'} style={{ flex: 1 }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: theme.space.lg, gap: theme.space.xl, flexDirection: wide ? 'row' : 'column', alignItems: 'flex-start' }}>
        {wide ? (
          <>
            {/* Unfolded: the log on the left page, the set on the right, one ruled line between them. */}
            <View style={{ flex: 1, gap: theme.space.xl }}>
              {gridView}
              <View style={{ gap: theme.space.sm }}>
                <Text style={{ fontSize: 20, fontWeight: '700', textDecorationLine: 'underline' }}>Logged sets</Text>
                <LoggedSets sessionId={active.sessionId as Id<'sessions'>} />
              </View>
            </View>
            <View style={{ width: theme.rule, alignSelf: 'stretch', backgroundColor: theme.color.line }} />
            <View style={{ flex: 1.2, gap: theme.space.lg }}>{main}{moves}{upNext}</View>
          </>
        ) : (
          <View style={{ width: '100%', gap: theme.space.xl }}>
            {gridView}
            {main}
            {moves}
            {upNext}
          </View>
        )}
      </ScrollView>
      </KeyboardAvoidingView>
      {(step.kind === 'set' || step.kind === 'work' || step.kind === 'rest') && (
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: theme.space.md, padding: theme.space.md }}>
          <Button kind="ghost" label="Skip exercise" onPress={coach.skip} />
          <Button kind="ghost" label="Add exercise" onPress={() => setPicker(true)} />
        </View>
      )}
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
      <Sheet open={setsOpen} onClose={() => setSetsOpen(false)} title="Logged sets">
        <LoggedSets sessionId={active.sessionId as Id<'sessions'>} />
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

const deletedExercise = (id: string) =>
  ({ _id: id, name: 'Deleted exercise', tracks: ['reps', 'weight'], pattern: 'push', primary: [], secondary: [] }) as unknown as Doc<'exercises'>

function SetStep({ exercise, targets, at, startedAt, thisSession, planned, note, hint, onDone }: {
  planned?: boolean
  note?: string
  exercise: Doc<'exercises'>
  targets: Targets
  at: Position
  startedAt: number
  thisSession?: Omit<SetValues, 'toFailure'>
  hint?: string
  onDone: (v: SetValues) => void
}) {
  const [values, setValues] = useSetValues(exercise, targets, startedAt, JSON.stringify(at), thisSession, planned)
  const target = [describeTarget(targets.reps, ' reps'), describeTarget(targets.weight, ' kg'), describeTarget(targets.time, ' s')]
    .filter(Boolean)
    .join(' · ')
  return (
    <View style={{ gap: theme.space.lg }}>
      <View accessibilityLabel={`Round ${at.round}, ${exercise.name}`}>
        <Text accessibilityRole="header" style={display(60)}>{exercise.name}</Text>
        {target ? <Text style={{ fontSize: 20, fontWeight: '500' }}>Target {target}</Text> : null}
        {note ? <Text style={{ fontSize: 17, color: theme.color.muted }}>{note}</Text> : null}
        {hint ? (
          <AnimatedText entering={enter.fade} style={{ color: theme.color.red, fontWeight: '700', fontSize: 18, marginTop: theme.space.xs }}>
            {hint}
          </AnimatedText>
        ) : null}
      </View>
      <SetInputs exercise={exercise} values={values} onChange={setValues} />
      <Button size="xl" kind="next" label="Done set" onPress={() => onDone(values)} style={{ alignSelf: 'stretch', minHeight: 84 }} />
    </View>
  )
}

