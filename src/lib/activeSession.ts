import AsyncStorage from '@react-native-async-storage/async-storage'
import type { FunctionArgs } from 'convex/server'
import type { api } from '../../convex/_generated/api'
import type { Block, Goal } from '../../convex/schema'
import type { ActivityKind } from './activity'
import type { Step } from './coach'
import type { SetValues } from './rules'

export type PendingSet = FunctionArgs<typeof api.sessions.logSet>

/** Everything needed to resume a workout after a crash, kept on the phone. */
export type Active = {
  sessionId: string
  workoutId: string | null
  goal: Goal
  program?: { id: string; position: number; deload: boolean; label: string; notes: Record<string, string> } // a program's session: notes say why a target moved, per exercise
  kind?: ActivityKind // gates what Add exercise offers; missing on sessions saved before activities
  blocks: Block[]
  step: Step
  startedAt: number
  restEndsAt: number | null
  pausedLeft?: number // ms left on the rest or work timer when it was paused; restEndsAt is null meanwhile
  pending: PendingSet[] // sets not yet confirmed by Convex
  last?: Record<string, Omit<SetValues, 'toFailure'>> // this session's latest values per exercise, to pre-fill the next set
}

const KEY = 'move.active'

export const enqueue = (a: Active, s: PendingSet): Active =>
  a.pending.some(p => p.clientId === s.clientId) ? a : { ...a, pending: [...a.pending, s] }

/** Takes a confirmed set out of the outbox, unless it was edited after it was sent: then it goes again. */
export const ack = (a: Active, sent: PendingSet): Active => ({ ...a, pending: a.pending.filter(p => p !== sent) })

/** Changes a set still in the outbox. Returns the same object when it isn't there (already confirmed). */
export const amend = (a: Active, clientId: string, values: SetValues): Active =>
  a.pending.some(p => p.clientId === clientId) ? { ...a, pending: a.pending.map(p => (p.clientId === clientId ? { ...p, ...values } : p)) } : a

export const remember = (a: Active, exerciseId: string, { toFailure: _f, ...values }: SetValues): Active =>
  ({ ...a, last: { ...a.last, [exerciseId]: values } })

/** Whether opening the coach with these params asks for a different workout than the saved one. */
export const isOther = (saved: Active, p: { workoutId?: string; empty?: boolean; programId?: string }) =>
  p.programId ? p.programId !== saved.program?.id : p.workoutId ? p.workoutId !== saved.workoutId : !!p.empty && saved.workoutId !== null

export const restRemaining = (a: Active, now: number): number =>
  a.restEndsAt === null ? 0 : Math.max(0, Math.ceil((a.restEndsAt - now) / 1000))

export async function load(): Promise<Active | null> {
  const raw = await AsyncStorage.getItem(KEY)
  return raw ? (JSON.parse(raw) as Active) : null
}
export const save = (a: Active) => AsyncStorage.setItem(KEY, JSON.stringify(a))
export const clear = () => AsyncStorage.removeItem(KEY)

/** `at` snapped to the nearest whole second of the workout clock (counted from `startedAt`). */
export const onBeat = (startedAt: number, at: number) => startedAt + Math.round((at - startedAt) / 1000) * 1000
/** The workout clock's next whole second after `now`: when every clock on screen should change. */
export const nextBeat = (startedAt: number, now: number) => startedAt + (Math.floor((now - startedAt) / 1000) + 1) * 1000
