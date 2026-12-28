import { useConvex } from 'convex/react'
import { ConvexError } from 'convex/values'
import { useCallback, useEffect, useRef, useState } from 'react'
import { AppState } from 'react-native'
import { api } from '../../../convex/_generated/api'
import type { Id } from '../../../convex/_generated/dataModel'
import type { Block } from '../../../convex/schema'
import type { ActivityKind } from '@/lib/activity'
import { ack, type Active, amend, clear, enqueue, isOther, load, type PendingSet, onBeat, remember, save } from '@/lib/activeSession'
import { type Choice, firstStep, nextStep, type Position, type Step, withBlockRest } from '@/lib/coach'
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
export function useCoach(params: { workoutId?: string; empty?: boolean; programId?: string; kind?: ActivityKind }, onCue: (c: Cue) => void) {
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

  /**
   * Uploads the outbox. Concurrent callers share one run, so `finish` can wait for an upload already going.
   * The run is stored before it can finish: with nothing to send, an async body runs to the end at once, and
   * clearing the slot inside it would leave a finished run stored that every later call got back unsent.
   */
  const flush = useCallback(() => {
    if (flushing.current) return flushing.current
    const run = (async () => {
      while (ref.current?.pending.length && !done.current) {
        const p = ref.current.pending[0]
        try {
          await convex.mutation(api.sessions.logSet, p)
        } catch (e) {
          // ConvexError = the server refused it (session gone, say): retrying can't help, so drop it.
          // Anything else is the network: keep it for the next try.
          if (!(e instanceof ConvexError)) return
        }
        if (ref.current) commit(ack(ref.current, p))
      }
    })()
    flushing.current = run
    void run.finally(() => { if (flushing.current === run) flushing.current = null })
    return run
  }, [convex, commit])

  const start = useCallback(async (cancelled: () => boolean) => {
    let blocks: Block[] = []
    let goal: Active['goal'] = null
    let kind = params.kind
    let workoutId = params.workoutId
    let program: Active['program']
    if (params.programId) {
      const view = await convex.query(api.programs.view, { id: params.programId as Id<'programs'>, now: Date.now() })
      if (!view?.next) { setMissing(true); return }
      blocks = withBlockRest(view.next.blocks, view.next.restBetweenBlocksSec)
      goal = view.program.goal
      kind = view.next.kind
      workoutId = view.next.workoutId
      program = { id: view.program._id, position: view.program.position, deload: view.deload, label: `Week ${view.week}${view.deload ? ' · deload' : ''}`, notes: view.next.notes }
    } else if (params.workoutId) {
      const w = await convex.query(api.workouts.get, { id: params.workoutId as Id<'workouts'> })
      if (!w) { setMissing(true); return }
      blocks = withBlockRest(w.blocks, w.restBetweenBlocksSec)
      goal = w.goal
      kind = w.kind
    } else if (!params.empty) { setMissing(true); return }
    const startedAt = Date.now()
    const sessionId = await convex.mutation(api.sessions.start, {
      workoutId: workoutId as Id<'workouts'> | undefined, blocks, startedAt,
      ...(program && { program: { id: program.id as Id<'programs'>, position: program.position, deload: program.deload } }),
    })
    if (cancelled()) return
    const first = enterStep({ sessionId, workoutId: workoutId ?? null, goal, program, kind, blocks, step: { kind: 'done' }, startedAt, restEndsAt: null, pending: [] }, firstStep(blocks))
    commit(first)
  }, [convex, commit, params.workoutId, params.programId, params.empty, params.kind])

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

  /**
   * Moves to a step, starting its timer (rest or timed work) and the rest-over notification. `from` is when the
   * step began: now, or the end of the last timer when catching up after time in the background.
   */
  function enterStep(a: Active, step: Step, from = Date.now()): Active {
    cancelRestNotification()
    const base = { ...a, step, pausedLeft: undefined }
    if (step.kind === 'rest') {
      const endsAt = onBeat(a.startedAt, from + step.seconds * 1000) // on the workout clock's beat, so both tick together
      // Tabata-style rests are seconds long and beep on screen: no notification for those.
      if (step.next.kind !== 'work' && endsAt > Date.now()) void notifyRestAt(endsAt)
      return { ...base, restEndsAt: endsAt }
    }
    if (step.kind === 'work') return { ...base, restEndsAt: onBeat(a.startedAt, from + step.seconds * 1000) }
    return { ...base, restEndsAt: null }
  }

  function advance(a: Active, at: Position, choice?: Choice) {
    const next = nextStep(a.blocks, at, choice)
    if (next.kind === 'roundEnd') haptic('light')
    commit(enterStep(a, next))
  }

  /** Logs a set and returns the state after it, without saving: for stepping through several at once. */
  function logged(a: Active, at: Position, values: SetValues, completedAt: number): Active {
    const exerciseId = a.blocks[at.blockIndex].exercises[at.exerciseIndex].exerciseId
    const set: PendingSet = {
      clientId: clientId(), sessionId: a.sessionId as Id<'sessions'>, exerciseId,
      blockIndex: at.blockIndex, round: at.round, ...values, completedAt,
    }
    return remember(enqueue(a, set), exerciseId, values)
  }

  function logAndAdvance(a: Active, at: Position, values: SetValues, completedAt = Date.now()) {
    advance(logged(a, at, values, completedAt), at)
    void flush()
  }

  /** Done set: state changes first, the animation plays around it. */
  const doneSet = (values: SetValues) => {
    const a = ref.current
    if (!a || a.step.kind !== 'set') return
    haptic('success')
    logAndAdvance(a, a.step.at, values)
  }

  /** Changes a logged set. `latest`: it's the exercise's most recent, so the next one is pre-filled from it. */
  const editSet = (set: { _id?: Id<'sets'>; clientId: string; exerciseId: string }, values: SetValues, latest: boolean) => {
    const a = ref.current
    if (!a) return
    const next = amend(a, set.clientId, values)
    if (next === a && set._id) void convex.mutation(api.sessions.updateSet, { id: set._id, ...values }).catch(() => {})
    commit(latest ? remember(next, set.exerciseId, values) : next)
    void flush()
  }

  const deleteSet = (id: Id<'sets'>) => void convex.mutation(api.sessions.deleteSet, { id }).catch(() => {})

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
    if (a?.step.kind !== 'rest') return
    if (a.pausedLeft !== undefined) return commit({ ...a, pausedLeft: a.pausedLeft + seconds * 1000 })
    if (a.restEndsAt === null) return
    const endsAt = a.restEndsAt + seconds * 1000
    if (a.step.next.kind !== 'work') void notifyRestAt(endsAt)
    commit({ ...a, restEndsAt: endsAt })
  }

  /**
   * Called by the screen's ticker when a rest or work timer runs out. Back from the background, several may have
   * run out: it steps through every one that has, each timer starting where the last one ended, logging the work
   * intervals on the way, so a Tabata carries on in time instead of restarting the interval it was left on.
   */
  const timerEnded = () => {
    let a = ref.current
    if (done.current || !a || a.restEndsAt === null || Date.now() < a.restEndsAt) return
    let cue: Cue | null = null
    let sets = false
    while (a.restEndsAt !== null && Date.now() >= a.restEndsAt && (a.step.kind === 'rest' || a.step.kind === 'work')) {
      const end: number = a.restEndsAt
      if (a.step.kind === 'rest') {
        cue = a.step.next.kind === 'work' ? 'go' : 'rest'
        a = enterStep(a, a.step.next, end)
      } else {
        cue = 'go'
        sets = true
        const at = a.step.at
        a = enterStep(logged(a, at, { seconds: a.step.seconds, toFailure: false }, end), nextStep(a.blocks, at), end)
      }
    }
    if (cue) onCue(cue)
    haptic('heavy')
    commit(a)
    if (sets) void flush()
  }

  /** Stops the running rest or work timer where it is. */
  const pause = () => {
    const a = ref.current
    if (!a || a.restEndsAt === null) return
    cancelRestNotification()
    commit({ ...a, restEndsAt: null, pausedLeft: Math.max(0, a.restEndsAt - Date.now()) })
  }

  /** Carries on with the time that was left. */
  const resume = () => {
    const a = ref.current
    if (!a || a.pausedLeft === undefined) return
    const endsAt = onBeat(a.startedAt, Date.now() + a.pausedLeft)
    if (a.step.kind === 'rest' && a.step.next.kind !== 'work') void notifyRestAt(endsAt)
    commit({ ...a, restEndsAt: endsAt, pausedLeft: undefined })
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

  return { active, missing, other, resumeOther, replaceOther, doneSet, editSet, deleteSet, skip, choose, skipRest, addRest, timerEnded, pause, resume, addExercise, finish }
}
