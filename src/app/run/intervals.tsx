import { useAudioPlayer } from 'expo-audio'
import { router } from 'expo-router'
import { useKeepAwake } from 'expo-keep-awake'
import { useEffect, useMemo, useRef, useState } from 'react'
import { View } from 'react-native'
import { Button } from '@/components/ui/Button'
import { Field } from '@/components/ui/Field'
import { Screen } from '@/components/ui/Screen'
import { Text } from '@/components/ui/Text'
import { clock, intervalPlan, position, type Segment } from '@/lib/run'
import { cancelIntervalAlerts, haptic, scheduleIntervalAlerts } from '@/platform'
import { display, theme } from '@/theme'

const NAME: Record<Segment['kind'], string> = { warmup: 'Warm up', work: 'Run hard', rest: 'Easy', cooldown: 'Cool down' }

function Running({ plan, onStop }: { plan: Segment[]; onStop: (elapsedSec: number, startedAt: number) => void }) {
  useKeepAwake()
  const [startedAt] = useState(Date.now)
  const [now, setNow] = useState(Date.now)
  const sounds = { tick: useAudioPlayer(require('@/assets/sounds/tick.wav')), go: useAudioPlayer(require('@/assets/sounds/go.wav')), rest: useAudioPlayer(require('@/assets/sounds/rest.wav')) }
  const play = (p: ReturnType<typeof useAudioPlayer>) => { void p.seekTo(0); p.play() }
  const elapsed = (now - startedAt) / 1000
  const pos = position(plan, elapsed)
  const seg = plan[pos.index]
  const left = Math.ceil(pos.left)
  const total = plan.reduce((a, s) => a + s.sec, 0)
  const rounds = Math.max(...plan.map(s => s.round))

  // Counts to the stored start, not tick by tick, so it stays right if the phone sleeps.
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 200); return () => clearInterval(t) }, [])
  useEffect(() => {
    let at = startedAt
    void scheduleIntervalAlerts(plan.slice(1).map((s, i) => ({ at: (at += plan[i].sec * 1000), title: `${NAME[s.kind]}${s.round ? ` · round ${s.round}` : ''}` })))
    return () => void cancelIntervalAlerts()
  }, [plan, startedAt])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { play(sounds.go); haptic('heavy') }, []) // the start
  const last = useRef({ index: 0, left })
  useEffect(() => {
    if (pos.done) { play(sounds.rest); haptic('success'); return }
    if (pos.index !== last.current.index) { play(seg.kind === 'work' ? sounds.go : sounds.rest); haptic('heavy') }
    else if (left !== last.current.left && left <= 3 && left > 0) play(sounds.tick)
    last.current = { index: pos.index, left }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pos.index, left, pos.done])

  const work = seg.kind === 'work' && !pos.done
  const on = work ? theme.color.ink : theme.color.text
  return (
    <Screen title="Intervals" edges={['bottom']}>
      <View style={{ alignItems: 'center', gap: theme.space.md, paddingVertical: theme.space.xl, backgroundColor: work ? theme.color.highlight : 'transparent', borderWidth: theme.rule, borderColor: theme.color.line }}>
        <Text accessibilityRole="header" style={[display(38), { color: on }]}>{pos.done ? 'Done' : NAME[seg.kind]}</Text>
        <Text accessibilityLiveRegion="polite" style={{ fontSize: 96, fontWeight: '700', fontVariant: ['tabular-nums'], color: on }}>{clock(pos.done ? 0 : left)}</Text>
        {seg.round > 0 && !pos.done && <Text style={{ fontSize: 22, color: on }}>Round {seg.round} of {rounds}</Text>}
        {!pos.done && plan[pos.index + 1] && <Text style={{ fontSize: 18, color: on, opacity: 0.7 }}>Next: {NAME[plan[pos.index + 1].kind]} {clock(plan[pos.index + 1].sec)}</Text>}
      </View>
      <View style={{ height: 14, borderWidth: theme.rule, borderColor: theme.color.line }}>
        <View style={{ width: `${Math.min(100, (elapsed / total) * 100)}%`, height: '100%', backgroundColor: theme.color.accent }} />
      </View>
      <Text style={{ fontSize: 17, fontVariant: ['tabular-nums'] }}>{clock(Math.min(elapsed, total))} of {clock(total)}</Text>
      <Button size="xl" kind={pos.done ? 'primary' : 'secondary'} label={pos.done ? 'Log this run' : 'Stop and log'} onPress={() => onStop(Math.min(elapsed, total), startedAt)} />
    </Screen>
  )
}

/** Warm-up, rounds of hard and easy running, cool-down. Beeps on each change and for the last three seconds. */
export default function Intervals() {
  const [f, setF] = useState({ warmup: '5', work: '60', rest: '90', rounds: '8', cooldown: '5' })
  const [running, setRunning] = useState(false)
  const n = (s: string) => Math.max(0, Math.round(Number(s) || 0))
  const plan = useMemo(() => intervalPlan({ warmupSec: n(f.warmup) * 60, workSec: n(f.work), restSec: n(f.rest), rounds: n(f.rounds), cooldownSec: n(f.cooldown) * 60 }), [f])
  const total = plan.reduce((a, s) => a + s.sec, 0)
  const valid = n(f.work) > 0 && n(f.rounds) > 0

  if (running) return <Running plan={plan} onStop={(sec, startedAt) => router.replace({ pathname: '/run/log', params: { durationSec: String(Math.round(sec)), startedAt: String(startedAt) } })} />
  const field = (k: keyof typeof f, label: string) => (
    <View style={{ flexBasis: 140, flexGrow: 1 }}><Field label={label} value={f[k]} onChangeText={v => setF({ ...f, [k]: v })} keyboardType="number-pad" /></View>
  )
  return (
    <Screen title="Intervals" edges={['bottom']}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.md }}>
        {field('warmup', 'Warm-up (min)')}{field('work', 'Hard (s)')}{field('rest', 'Easy (s)')}{field('rounds', 'Rounds')}{field('cooldown', 'Cool-down (min)')}
      </View>
      <Text style={{ fontSize: 18, fontVariant: ['tabular-nums'] }}>{valid ? `${clock(total)} in all · ${n(f.rounds)} × ${clock(n(f.work))} hard / ${clock(n(f.rest))} easy` : 'Set the hard time and rounds.'}</Text>
      <Button size="xl" label="Start" disabled={!valid} onPress={() => setRunning(true)} />
    </Screen>
  )
}
