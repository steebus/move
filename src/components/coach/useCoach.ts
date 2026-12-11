import { useConvex } from 'convex/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { AppState } from 'react-native'
import { api } from '../../../convex/_generated/api'
import type { Id } from '../../../convex/_generated/dataModel'
import type { Block } from '../../../convex/schema'
import { ack, type Active, clear, enqueue, load, type PendingSet, save } from '@/lib/activeSession'
import { type Choice, firstStep, nextStep, type Position, type Step } from '@/lib/coach'
import { cancelNotify, haptic, notifyAt } from '@/platform'
import { goalDefaults } from '@/lib/rules'

export type SetValues = { reps?: number; weight?: number; seconds?: number; distance?: number; toFailure: boolean }
export type Cue = 'tick' | 'go' | 'rest'

/** Where a step is "at", following through a rest to what comes after. */
export const stepAt = (s: Step): Position | null =>
  s.kind === 'rest' ? stepAt(s.next) : s.kind === 'set' || s.kind === 'work' || s.kind === 'roundEnd' ? s.at : null

const clientId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`

/**
 * The live coach's state. Every change is saved on the phone before any network call, and logged sets wait in an
 * outbox until Convex confirms them, so a crash, a reload or a dropped signal never loses a set.
 */
export function useCoach(params: { workoutId?: string; empty?: boolean }, onCue: (c: Cue) => void) {
  const convex = useConvex()
  const [active, setActive] = useState<Active | null>(null)
  const [missing, setMissing] = useState(false)
  const ref = useRef<Active | null>(null)
  const notification = useRef<string | null>(null)
  const flushing = useRef(false)

  const commit = useCallback((next: Active) => {
    ref.current = next
    setActive(next)
    void save(next)
  }, [])

  const flush = useCallback(async () => {
    if (flushing.current) return
    flushing.current = true
    try {
      for (const p of ref.current?.pending ?? []) {
        await convex.mutation(api.sessions.logSet, p)
        if (ref.current) commit(ack(ref.current, p.clientId))
      }
    } catch {
      // offline or failing: the outbox keeps them and the next flush retries
    } finally {
      flushing.current = false
    }
  }, [convex, commit])

  // Start or resume.
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const saved = await load()
      if (saved) { if (!cancelled) commit(saved); return }
      let blocks: Block[] = []
      let goal: Active['goal'] = null
      if (params.workoutId) {
        const w = await convex.query(api.workouts.get, { id: params.workoutId as Id<'workouts'> })
        if (!w) { setMissing(true); return }
        blocks = w.blocks
        goal = w.goal
      } else if (!params.empty) { setMissing(true); return }
      const startedAt = Date.now()
      const sessionId = await convex.mutation(api.sessions.start, {
        workoutId: params.workoutId as Id<'workouts'> | undefined, blocks, startedAt,
      })
      if (cancelled) return
      const first = enterStep({ sessionId, workoutId: params.workoutId ?? null, goal, blocks, step: { kind: 'done' }, startedAt, restEndsAt: null, pending: [] }, firstStep(blocks))
      commit(first)
    })()
    return () => { cancelled = true }
  }, [convex, commit, params.workoutId, params.empty])

  // Retry the outbox: on mount, when the app comes back, and every 10 s while anything is pending.
  useEffect(() => {
    void flush()
    const sub = AppState.addEventListener('change', s => s === 'active' && void flush())
    const timer = setInterval(() => { if (ref.current?.pending.length) void flush() }, 10_000)
    return () => { sub.remove(); clearInterval(timer) }
  }, [flush])

  /** Moves to a step, starting its timer (rest or timed work) and the rest-over notification. */
  function enterStep(a: Active, step: Step): Active {
    cancelNotify(notification.current)
    notification.current = null
    const now = Date.now()
    if (step.kind === 'rest') {
      const endsAt = now + step.seconds * 1000
      void notifyAt(endsAt, 'Rest over').then(id => { notification.current = id })
      return { ...a, step, restEndsAt: endsAt }
    }
    if (step.kind === 'work') return { ...a, step, restEndsAt: now + step.seconds * 1000 }
    return { ...a, step, restEndsAt: null }
  }

  function advance(a: Active, at: Position, choice?: Choice) {
    const next = nextStep(a.blocks, at, choice)
    if (next.kind === 'roundEnd') haptic('light')
    commit(enterStep(a, next))
  }

  function logAndAdvance(a: Active, at: Position, values: SetValues, completedAt = Date.now()) {
    const exerciseId = a.blocks[at.blockIndex].exercises[at.exerciseIndex].exerciseId
    const set: PendingSet = {
      clientId: clientId(), sessionId: a.sessionId as Id<'sessions'>, exerciseId,
      blockIndex: at.blockIndex, round: at.round, ...values, completedAt,
    }
    const queued = enqueue(a, set)
    advance(queued, at)
    void flush()
  }

  /** Done set: state changes first, the animation plays around it. */
  const doneSet = (values: SetValues) => {
    const a = ref.current
    if (!a || a.step.kind !== 'set') return
    haptic('success')
    logAndAdvance(a, a.step.at, values)
  }

  const skip = () => {
    const a = ref.current
    const at = a && stepAt(a.step)
    if (a && at) advance(a, at)
  }

  const choose = (choice: Choice) => {
    const a = ref.current
    if (a?.step.kind === 'roundEnd') advance(a, a.step.at, choice)
  }

  const skipRest = () => {
    const a = ref.current
    if (a?.step.kind === 'rest') commit(enterStep(a, a.step.next))
  }

  const addRest = (seconds: number) => {
    const a = ref.current
    if (a?.step.kind !== 'rest' || a.restEndsAt === null) return
    const endsAt = a.restEndsAt + seconds * 1000
    cancelNotify(notification.current)
    void notifyAt(endsAt, 'Rest over').then(id => { notification.current = id })
    commit({ ...a, restEndsAt: endsAt })
  }

  /** Called by the screen's ticker when a rest or work timer runs out. */
  const timerEnded = () => {
    const a = ref.current
    if (!a || a.restEndsAt === null || Date.now() < a.restEndsAt) return
    if (a.step.kind === 'rest') {
      onCue(a.step.next.kind === 'work' ? 'go' : 'rest')
      haptic('heavy')
      commit(enterStep(a, a.step.next))
    } else if (a.step.kind === 'work') {
      onCue('go')
      logAndAdvance(a, a.step.at, { seconds: a.step.seconds, toFailure: false }, a.restEndsAt)
    }
  }

  /** Adds an exercise to the current standard block, or as a new open block when there isn't one. */
  const addExercise = (exerciseId: Id<'exercises'>) => {
    const a = ref.current
    if (!a) return
    const at = stepAt(a.step)
    const current = at ? a.blocks[at.blockIndex] : undefined
    let blocks: Block[]
    let step = a.step
    if (at && current?.kind === 'standard') {
      blocks = a.blocks.map((b, i) => (i === at.blockIndex ? { ...b, exercises: [...b.exercises, { exerciseId, targets: {} }] } : b))
    } else {
      const d = goalDefaults(null)
      blocks = [...a.blocks, { kind: 'standard', rounds: null, restBetweenSec: d.restBetweenSec, restAfterRoundSec: d.restAfterRoundSec, exercises: [{ exerciseId, targets: {} }] }]
      if (a.step.kind === 'done') step = { kind: 'set', at: { blockIndex: blocks.length - 1, exerciseIndex: 0, round: 1 } }
    }
    commit({ ...a, blocks, step })
    void convex.mutation(api.sessions.updateBlocks, { id: a.sessionId as Id<'sessions'>, blocks }).catch(() => {})
  }

  const finish = async (feeling: number, note?: string) => {
    const a = ref.current
    if (!a) return
    await flush()
    if (ref.current?.pending.length) throw new Error('Some sets are still waiting to upload. Check your connection and try again.')
    cancelNotify(notification.current)
    await convex.mutation(api.sessions.updateBlocks, { id: a.sessionId as Id<'sessions'>, blocks: a.blocks })
    await convex.mutation(api.sessions.finish, { id: a.sessionId as Id<'sessions'>, endedAt: Date.now(), feeling, note: note || undefined })
    await clear()
    return a.sessionId
  }

  return { active, missing, doneSet, skip, choose, skipRest, addRest, timerEnded, addExercise, finish }
}
