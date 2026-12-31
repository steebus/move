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
    restAfterBlockSec: v.optional(v.number()), // before the next block; unset = the workout's, else the round rest
  }),
  v.object({
    kind: v.literal('timed'),
    exercises: v.array(blockExercise),
    rounds: v.number(), // total work intervals
    workSec: v.number(),
    restSec: v.number(),
    restAfterBlockSec: v.optional(v.number()),
  }),
)
export const goal = v.union(v.literal('strength'), v.literal('hypertrophy'), v.literal('endurance'), v.null())
export const pattern = v.union(
  v.literal('push'), v.literal('pull'), v.literal('squat'), v.literal('hinge'), v.literal('carry'), v.literal('core'),
)
export const exerciseType = v.union(v.literal('compound'), v.literal('isolation'))
export const sessionType = v.union(v.literal('strength'), v.literal('run'), v.literal('climb'))
// What kind of activity a workout is (src/lib/activity.ts). Exercises are one of the first three; mixed takes any.
export const exerciseActivity = v.union(v.literal('workout'), v.literal('run'), v.literal('climb'))
export const activityKind = v.union(v.literal('workout'), v.literal('run'), v.literal('climb'), v.literal('mixed'))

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
  activity: v.optional(exerciseActivity), // missing = worked out from the equipment
}

export const injuryFields = {
  kind: v.optional(v.union(v.literal('injury'), v.literal('sickness'))), // missing = injury (rows from before sickness)
  muscle: v.string(), // a body-map area: a muscle or a joint (src/lib/muscles.ts AREAS); '' for a sickness
  side: v.union(v.literal('left'), v.literal('right'), v.literal('both')),
  severity: v.number(), // 1 niggle, 2 limits training, 3 can't train it
  startedOn: v.string(), // YYYY-MM-DD
  resolvedOn: v.optional(v.string()),
  note: v.string(),
  fingers: v.optional(v.array(v.string())), // on 'hands' only: 'left-ring', … (src/lib/injuries.ts FINGERS); missing = the whole hand
}

// Habit: N finished workouts a week. Lift: a set at or above this weight on one exercise.
const period = v.union(v.literal('week'), v.literal('month'))
// habit: how many sessions (perWeek is the count, per the period; old rows have neither and mean any, a week).
// lift: old rows only; new ones are 'best' with measure 'weight'.
export const goalSpec = v.union(
  v.object({ kind: v.literal('habit'), perWeek: v.number(), activity: v.optional(v.union(v.literal('workout'), v.literal('run'), v.literal('climb'), v.literal('mixed'))), per: v.optional(period) }),
  v.object({ kind: v.literal('lift'), exerciseId: v.id('exercises'), weight: v.number() }),
  v.object({ kind: v.literal('best'), exerciseId: v.id('exercises'), measure: v.union(v.literal('weight'), v.literal('reps'), v.literal('seconds'), v.literal('distance')), target: v.number() }),
  v.object({ kind: v.literal('total'), measure: v.union(v.literal('km'), v.literal('minutes'), v.literal('volume')), per: period, target: v.number() }),
  v.object({ kind: v.literal('tops'), colour: v.string(), first: v.optional(v.boolean()), per: v.union(period, v.literal('session')), target: v.number() }),
)
export type GoalSpec = Infer<typeof goalSpec>

// A top on a colour circuit. attempts/sent are from the brief V-grade version, kept so old rows still load.
export const problem = v.object({ grade: v.string(), first: v.optional(v.boolean()), attempts: v.optional(v.number()), sent: v.optional(v.boolean()) })

// A program: workouts done in order, round and round, once through being a "week". No dates.
export const programGoal = v.union(v.literal('strength'), v.literal('hypertrophy'), v.literal('endurance'))
const option = {
  sets: { kind: v.literal('sets'), exerciseIds: v.array(v.id('exercises')), delta: v.number() }, // more or fewer sets from now on
  reps: { kind: v.literal('reps'), exerciseId: v.id('exercises'), reps: target }, // a different rep range
  reset: { kind: v.literal('reset'), exerciseId: v.id('exercises'), weight: v.number() }, // back off to this, then build up
  swap: { kind: v.literal('swap'), exerciseId: v.id('exercises'), to: v.id('exercises') },
}
/** What a suggestion offers to do (src/lib/adapt.ts). */
export const programOption = v.union(v.object(option.sets), v.object(option.reps), v.object(option.reset), v.object(option.swap), v.object({ kind: v.literal('deload') }))
// One you accepted: worked into every later session, and taken back by removing it. The workouts themselves never change.
const accepted = { at: v.number(), label: v.string() }
export const programChange = v.union(
  v.object({ ...option.sets, ...accepted }), v.object({ ...option.reps, ...accepted }), v.object({ ...option.reset, ...accepted }), v.object({ ...option.swap, ...accepted }),
)
export type ProgramOption = Infer<typeof programOption>
export type ProgramChange = Infer<typeof programChange>
export const programFields = {
  name: v.string(),
  goal: programGoal,
  weeks: v.number(),
  days: v.array(v.id('workouts')), // the rotation, in order; a workout can come up more than once
  deloadEvery: v.union(v.number(), v.null()),
}

export const setValues = {
  reps: v.optional(v.number()),
  weight: v.optional(v.number()),
  seconds: v.optional(v.number()),
  distance: v.optional(v.number()),
}

export const equipmentFields = {
  trainWith: v.union(v.literal('gym'), v.literal('mine'), v.literal('bodyweight')),
  gear: v.union(v.array(v.string()), v.null()), // for "mine": what's ticked (names from src/lib/equipment.ts); null = never ticked, so everything
}

export default defineSchema({
  ...authTables,

  // animation: a 3D animation picked by hand (an id in src/lib/animations.data.json); missing = matched by name.
  exercises: defineTable({ ...exerciseFields, archived: v.boolean(), favourite: v.optional(v.boolean()), animation: v.optional(v.string()) }).index('by_name', ['name']),

  // kind missing = a workout saved before activities: worked out from its exercises.
  // oneOff = made while planning a day and not kept: it runs like any other, but stays out of your saved activities.
  workouts: defineTable({
    name: v.string(), notes: v.string(), goal, blocks: v.array(block), kind: v.optional(activityKind), favourite: v.optional(v.boolean()),
    oneOff: v.optional(v.boolean()),
    restBetweenBlocksSec: v.optional(v.number()), // workout-wide rest between blocks; a block's own overrides it
  }),

  sessions: defineTable({
    type: sessionType,
    workoutId: v.optional(v.id('workouts')),
    blocks: v.array(block), // the session's own snapshot; edits never touch the template
    startedAt: v.number(),
    endedAt: v.optional(v.number()),
    feeling: v.optional(v.number()),
    note: v.optional(v.string()),
    // Done as part of a program: which one, and its place in the rotation (sessions before it).
    program: v.optional(v.object({ id: v.id('programs'), position: v.number(), deload: v.boolean() })),
    run: v.optional(v.object({ distanceM: v.number(), durationSec: v.number() })), // type 'run' only
    climb: v.optional(v.object({ place: v.optional(v.string()), problems: v.array(problem), laps: v.optional(v.number()) })), // type 'climb' only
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

  // A workout put on a day. Done / missed is worked out from sessions on that day, not stored.
  // A plan is a workout, or (type 'climb', no workout) a climbing session at the wall.
  plans: defineTable({ date: v.string(), time: v.optional(v.string()), workoutId: v.optional(v.id('workouts')), type: v.optional(v.literal('climb')) }).index('by_date', ['date']),

  // At most one is active. position = sessions done or skipped so far; week and day follow from it.
  // deloads = week numbers, filled from deloadEvery and then yours to change.
  programs: defineTable({
    ...programFields, active: v.boolean(), position: v.number(), deloads: v.array(v.number()), changes: v.array(programChange),
    quiet: v.array(v.object({ key: v.string(), until: v.number() })), // suggestions dismissed for now
  }),

  goals: defineTable({ goal: goalSpec }),

  // One value per kind per day (src/lib/body.ts BODY_KINDS).
  metrics: defineTable({ kind: v.string(), date: v.string(), value: v.number() }).index('by_kind_date', ['kind', 'date']),

  injuries: defineTable(injuryFields).index('by_startedOn', ['startedOn']),

  equipment: defineTable(equipmentFields), // one row, or none until you choose

  // Agents you've let in over MCP (convex/oauth.ts). Codes and tokens are kept only as SHA-256 hashes.
  agents: defineTable({
    userId: v.id('users'), name: v.string(), clientId: v.string(), redirectUri: v.string(),
    zone: v.string(), // your time zone when you approved it: how the agent's times are read and shown
    code: v.optional(v.object({ hash: v.string(), challenge: v.string(), expires: v.number() })), // until it's swapped for tokens
    usedAt: v.number(), // last time it got a token, so to the hour
  }).index('by_code', ['code.hash']),
  // Each refresh token works once. One used again later was copied, so its agent is cut off.
  agentTokens: defineTable({ agentId: v.id('agents'), hash: v.string(), usedAt: v.optional(v.number()) })
    .index('by_hash', ['hash']).index('by_agent', ['agentId']),
})
