import { router } from 'expo-router'
import type { SheetAction } from '@/components/activity/ActivitySheet'
import { ACTIVITY, type ActivityKind } from '@/lib/activity'

/** What "New" offers for each kind, before your saved ones to copy. */
export function newActions(k: ActivityKind): SheetAction[] {
  const build = { label: `Build a ${k === 'mixed' ? 'mixed session' : ACTIVITY[k].label.toLowerCase()}`, hint: 'From blocks, with only the exercises it allows', icon: 'edit-3' as const, onPress: () => router.push({ pathname: '/workout/edit', params: { kind: k } }) }
  const generate = { label: 'Generate one', hint: 'From the rules: goal, what you have, what needs work', icon: 'cpu' as const, onPress: () => router.push({ pathname: '/workout/generate', params: { kind: k } }) }
  if (k === 'run') return [
    { label: 'Log a run', hint: 'Distance, time, how it felt', icon: 'check', onPress: () => router.push('/run/log') },
    { label: 'Interval timer', hint: 'Beeps for work and rest', icon: 'clock', onPress: () => router.push('/run/intervals') },
    build, generate,
  ]
  if (k === 'climb') return [
    { label: 'Climbing session', hint: 'Log tops by colour at the wall', icon: 'play', onPress: () => router.push('/climb/session') },
    build, generate,
  ]
  return [build, generate]
}

/** What starting something live offers for each kind, before your saved ones. */
export function startActions(k: ActivityKind): SheetAction[] {
  const freestyle = { label: 'Freestyle', hint: 'Start empty; add exercises as you go', icon: 'play' as const, onPress: () => router.push({ pathname: '/session/coach', params: { empty: '1', kind: k } }) }
  if (k === 'run') return [
    { label: 'Interval timer', hint: 'Beeps for work and rest; log the run at the end', icon: 'clock', onPress: () => router.push('/run/intervals') },
    { label: 'Log a run', hint: 'Just done one? Distance and time', icon: 'check', onPress: () => router.push('/run/log') },
  ]
  if (k === 'climb') return [{ label: 'Climbing session', hint: 'Log tops by colour at the wall', icon: 'play', onPress: () => router.push('/climb/session') }]
  return [freestyle]
}
