import { authTables } from '@convex-dev/auth/server'
import { defineSchema, defineTable } from 'convex/server'
import { type Infer, v } from 'convex/values'

export const track = v.union(v.literal('reps'), v.literal('weight'), v.literal('time'), v.literal('distance'))
export const target = v.union(
  v.object({ kind: v.literal('value'), value: v.number() }),
  v.object({ kind: v.literal('range'), min: v.number(), max: v.number() }),
  v.object({ kind: v.literal('failure') }),
)
export const targets = v.object({
  reps: v.optional(target),
  weight: v.optional(target),
  time: v.optional(target),
  distance: v.optional(target),
})
export const blockExercise = v.object({ exerciseId: v.id('exercises'), targets })
export const block = v.union(
  v.object({
    kind: v.literal('standard'),
    exercises: v.array(blockExercise),
    rounds: v.union(v.number(), v.null()), // null = open: the coach asks after each round
    restBetweenSec: v.number(),
    restAfterRoundSec: v.number(),
  }),
  v.object({
    kind: v.literal('timed'),
    exercises: v.array(blockExercise),
    rounds: v.number(), // total work intervals
    workSec: v.number(),
    restSec: v.number(),
  }),
)
export const goal = v.union(v.literal('strength'), v.literal('hypertrophy'), v.literal('endurance'), v.null())
export const pattern = v.union(
  v.literal('push'), v.literal('pull'), v.literal('squat'), v.literal('hinge'), v.literal('carry'), v.literal('core'),
)
export const exerciseType = v.union(v.literal('compound'), v.literal('isolation'))
export const sessionType = v.union(v.literal('strength'))

export type Track = Infer<typeof track>
export type Target = Infer<typeof target>
export type Targets = Infer<typeof targets>
export type BlockExercise = Infer<typeof blockExercise>
export type Block = Infer<typeof block>
export type Goal = Infer<typeof goal>
export type Pattern = Infer<typeof pattern>

export const exerciseFields = {
  name: v.string(),
  notes: v.string(),
  equipment: v.string(),
  tracks: v.array(track),
  primaryMuscles: v.array(v.string()),
  secondaryMuscles: v.array(v.string()),
  type: exerciseType,
  pattern,
}

export const setValues = {
  reps: v.optional(v.number()),
  weight: v.optional(v.number()),
  seconds: v.optional(v.number()),
  distance: v.optional(v.number()),
}

export default defineSchema({
  ...authTables,

  exercises: defineTable({ ...exerciseFields, archived: v.boolean() }).index('by_name', ['name']),

  workouts: defineTable({ name: v.string(), notes: v.string(), goal, blocks: v.array(block) }),

  sessions: defineTable({
    type: sessionType,
    workoutId: v.optional(v.id('workouts')),
    blocks: v.array(block), // the session's own snapshot; edits never touch the template
    startedAt: v.number(),
    endedAt: v.optional(v.number()),
    feeling: v.optional(v.number()),
    note: v.optional(v.string()),
  }).index('by_startedAt', ['startedAt']),

  sets: defineTable({
    sessionId: v.id('sessions'),
    exerciseId: v.id('exercises'),
    clientId: v.string(), // made on the phone, so a retried write can't create a duplicate
    blockIndex: v.number(),
    round: v.number(),
    ...setValues,
    toFailure: v.boolean(),
    completedAt: v.number(),
  })
    .index('by_session', ['sessionId'])
    .index('by_exercise_completedAt', ['exerciseId', 'completedAt'])
    .index('by_completedAt', ['completedAt'])
    .index('by_clientId', ['clientId']),
})
