import { useConvex } from 'convex/react'
import { ConvexError } from 'convex/values'
import { useCallback, useEffect, useRef, useState } from 'react'
import { AppState } from 'react-native'
import { api } from '../../../convex/_generated/api'
import type { Id } from '../../../convex/_generated/dataModel'
import type { Block } from '../../../convex/schema'
import { ack, type Active, clear, enqueue, isOther, load, type PendingSet, remember, save } from '@/lib/activeSession'
import { type Choice, firstStep, nextStep, type Position, type Step } from '@/lib/coach'
import { cancelRestNotification, haptic, notifyRestAt, prepareNotifications } from '@/platform'
import { goalDefaults } from '@/lib/rules'

import type { SetValues } from '@/lib/rules'
export type { SetValues }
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
  const [other, setOther] = useState<Active | null>(null) // a saved workout that isn't the one asked for
  const ref = useRef<Active | null>(null)
  const done = useRef(false) // set once finished: nothing may save or bring the session back after that
  const flushing = useRef<Promise<void> | null>(null)

  const commit = useCallback((next: Active) => {
    if (done.current) return
    ref.current = next
    setActive(next)
    void save(next)
  }, [])

  /** Uploads the outbox. Concurrent callers share one run, so `finish` can wait for an upload already going. */
  const flush = useCallback(() => {
    flushing.current ??= (async () => {
      try {
        while (ref.current?.pending.length && !done.current) {
          const p = ref.current.pending[0]
          try {
            await convex.mutation(api.sessions.logSet, p)
          } catch (e) {
            // ConvexError = the server refused it (session gone, say): retrying can't help, so drop it.
            // Anything else is the network: keep it for the next try.
            if (!(e instanceof ConvexError)) return
          }
          if (ref.current) commit(ack(ref.current, p.clientId))
        }
      } finally {
        flushing.current = null
      }
    })()
    return flushing.current
  }, [convex, commit])

  const start = useCallback(async (cancelled: () => boolean) => {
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
    if (cancelled()) return
    const first = enterStep({ sessionId, workoutId: params.workoutId ?? null, goal, blocks, step: { kind: 'done' }, startedAt, restEndsAt: null, pending: [] }, firstStep(blocks))
    commit(first)
  }, [convex, commit, params.workoutId, params.empty])

  // Start or resume. A saved workout that isn't the one asked for waits for a choice instead of silently resuming.
  useEffect(() => {
    let cancelled = false
    void prepareNotifications()
    ;(async () => {
      const saved = await load()
      if (cancelled) return
      if (saved && isOther(saved, params)) setOther(saved)
      else if (saved) commit(saved)
      else await start(() => cancelled)
    })()
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [commit, start])

  /** Resume the saved workout after all. */
  const resumeOther = () => {
    if (other) commit(other)
    setOther(null)
  }

  /** Finish the saved workout as it stands (no feeling asked), then start the requested one. */
  const replaceOther = async () => {
    if (!other) return
    ref.current = other
    await finishSession(other)
    done.current = false
    ref.current = null
    setOther(null)
    await start(() => false)
  }

  // Retry the outbox: on mount, when the app comes back, and every 10 s while anything is pending.
  useEffect(() => {
    void flush()
    const sub = AppState.addEventListener('change', s => s === 'active' && void flush())
    const timer = setInterval(() => { if (ref.current?.pending.length) void flush() }, 10_000)
    return () => { sub.remove(); clearInterval(timer) }
  }, [flush])

  /** Moves to a step, starting its timer (rest or timed work) and the rest-over notification. */
  function enterStep(a: Active, step: Step): Active {
    cancelRestNotification()
    const now = Date.now()
    if (step.kind === 'rest') {
      const endsAt = now + step.seconds * 1000
      // Tabata-style rests are seconds long and beep on screen: no notification for those.
      if (step.next.kind !== 'work') void notifyRestAt(endsAt)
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
    const queued = remember(enqueue(a, set), exerciseId, values)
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
    if (a.step.next.kind !== 'work') void notifyRestAt(endsAt)
    commit({ ...a, restEndsAt: endsAt })
  }

  /** Called by the screen's ticker when a rest or work timer runs out. */
  const timerEnded = () => {
    const a = ref.current
    if (done.current || !a || a.restEndsAt === null || Date.now() < a.restEndsAt) return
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

  async function finishSession(a: Active, feeling?: number, note?: string) {
    await flush()
    if (ref.current?.pending.length) throw new Error('Some sets are still waiting to upload. Check your connection and try again.')
    done.current = true // from here on nothing saves, ticks or uploads
    cancelRestNotification()
    const id = a.sessionId as Id<'sessions'>
    try {
      await convex.mutation(api.sessions.updateBlocks, { id, blocks: a.blocks })
      await convex.mutation(api.sessions.finish, { id, endedAt: Date.now(), feeling, note: note || undefined })
    } catch (e) {
      // The session is gone on the server (deleted elsewhere): nothing left to finish, just forget it here.
      if (!(e instanceof ConvexError)) { done.current = false; throw e }
    }
    await clear()
  }

  const finish = async (feeling: number, note?: string) => {
    const a = ref.current
    if (!a) return
    await finishSession(a, feeling, note)
    return a.sessionId
  }

  return { active, missing, other, resumeOther, replaceOther, doneSet, skip, choose, skipRest, addRest, timerEnded, addExercise, finish }
}
