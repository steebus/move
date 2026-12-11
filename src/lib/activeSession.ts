import AsyncStorage from '@react-native-async-storage/async-storage'
import type { FunctionArgs } from 'convex/server'
import type { api } from '../../convex/_generated/api'
import type { Block, Goal } from '../../convex/schema'
import type { Step } from './coach'

export type PendingSet = FunctionArgs<typeof api.sessions.logSet>

/** Everything needed to resume a workout after a crash, kept on the phone. */
export type Active = {
  sessionId: string
  workoutId: string | null
  goal: Goal
  blocks: Block[]
  step: Step
  startedAt: number
  restEndsAt: number | null
  pending: PendingSet[] // sets not yet confirmed by Convex
}

const KEY = 'move.active'

export const enqueue = (a: Active, s: PendingSet): Active =>
  a.pending.some(p => p.clientId === s.clientId) ? a : { ...a, pending: [...a.pending, s] }

export const ack = (a: Active, clientId: string): Active => ({ ...a, pending: a.pending.filter(p => p.clientId !== clientId) })

export const restRemaining = (a: Active, now: number): number =>
  a.restEndsAt === null ? 0 : Math.max(0, Math.ceil((a.restEndsAt - now) / 1000))

export async function load(): Promise<Active | null> {
  const raw = await AsyncStorage.getItem(KEY)
  return raw ? (JSON.parse(raw) as Active) : null
}
export const save = (a: Active) => AsyncStorage.setItem(KEY, JSON.stringify(a))
export const clear = () => AsyncStorage.removeItem(KEY)
