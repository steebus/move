# Activity Load and Stats Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Score every set as a percentage of your previous best, then show it as a chart, with duration and volume against your averages, on each activity, and use it in the workout editor.

**Architecture:** The scoring is pure and lives in `src/lib/effort.ts`. Two owner queries feed the UI: `sessions.stats` for one activity and `exercises.bests` for the editor. Bars are plain Views, with no chart library.

**Tech Stack:** Expo / React Native, Convex (`ownerQuery`), vitest + convex-test, Reanimated via `src/motion.ts`.

**Spec:** `docs/superpowers/specs/2026-12-16-activity-load-design.md`

## Global Constraints

- Every Convex query uses `ownerQuery` from `convex/lib/owner.ts`.
- Motion comes from `src/motion.ts`, respects reduce-motion, and never delays a tap.
- The UI word is "Load"; in code it is `effort` (`workoutStats.load` already means hard sets per muscle).
- Load is a fraction (1 = 100%), shown rounded to a whole %.
- Check with `npm run typecheck`, `npm run lint` and `npm test`. One typecheck error already exists before this work: the `/activity` typed route in `src/app/workout/edit.tsx`. It isn't ours.

## Review Focus

1. **The first time doing an exercise:** there is no earlier best, so the session's own best set is 100%, never "no bar" and never divide-by-zero. *Test in Task 2.*
2. **A set with nothing to score** (reps 0, or no fields at all): it gets no bar, rather than a 0% bar or a NaN. *Test in Task 1.*
3. **A session with no sets** (a workout logged with no sets, or a climb with no tops): the stats still show duration, and the chart is hidden. *Test in Task 2.*
4. **An old V-grade climb top:** it is ignored, as `summary` already does. *Test in Task 1 (`climbRank('V4') === 0`).*
5. **An editor exercise with no history, or targets that are only "to failure":** no badge, and the block is not counted for "Hardest". *Test in Task 1 (`plannedSet` with a failure target returns `{}`).*

---

### Task 0: Commit the pending edit-any-activity change

- [ ] Run `npm test`, then commit the changes already in the tree (session edit screen, `sessions.update`, `withCount`) with the message `feat: open and edit any logged activity: runs and climbs too, move to another day`. Leave the spec and plan files out of this commit.

### Task 1: Scoring in `src/lib/effort.ts`

**Files:** Create `src/lib/effort.ts` and `src/lib/effort.test.ts`.

**Interfaces (produces):**
```ts
export type EffortSet = { reps?: number; weight?: number; seconds?: number; distance?: number }
export type Best = { e1rm?: number; reps?: number; seconds?: number; weightSeconds?: number; distance?: number }
export function bestOf(sets: EffortSet[]): Best
export function effort(set: EffortSet, best: Best): number | null
export function climbRank(grade: string): number            // blue 1 … red 5; unknown 0
export function plannedSet(t: Targets): EffortSet           // the middle of a range, the value of a value; failure → field left out
```
Which measure a set uses (first that applies): weight > 0 and reps ≥ 1 → `epley` e1RM; seconds and weight > 0 → weight × seconds; seconds → seconds; reps → reps; distance → distance. Otherwise `null`. `effort` also returns `null` when the best for that measure is missing or 0.

- [ ] **Write the failing tests** in `effort.test.ts`:
  - `effort({ weight: 100, reps: 3 }, { e1rm: 100 * (1 + 3 / 30) })` → `1`. Then `{ weight: 60, reps: 10 }` scores below `{ weight: 100, reps: 3 }` against the same best.
  - Holds: `effort({ seconds: 45 }, { seconds: 30 })` → `1.5`. `effort({ seconds: 30, weight: 10 }, { weightSeconds: 200 })` → `1.5`.
  - Reps only: `effort({ reps: 12 }, { reps: 10 })` → `1.2`.
  - Nothing to score: `effort({}, { e1rm: 100 })`, `effort({ reps: 0 }, { reps: 10 })` and `effort({ reps: 5 }, {})` are all `null`.
  - `bestOf([{ weight: 100, reps: 1 }, { seconds: 40 }, { seconds: 20, weight: 5 }])` → `{ e1rm: 100, seconds: 40, weightSeconds: 100 }`.
  - `climbRank('blue') === 1`, `climbRank('red') === 5`, `climbRank('V4') === 0`.
  - `plannedSet({ reps: { kind: 'range', min: 8, max: 12 }, weight: { kind: 'value', value: 50 } })` → `{ reps: 10, weight: 50 }`. `plannedSet({ reps: { kind: 'failure' } })` → `{}`.
- [ ] Run `npx vitest run src/lib/effort.test.ts`. Expect FAIL (no module).
- [ ] Implement it, reusing `epley` from `src/lib/rules.ts` and `COLOURS` from `src/lib/climb.ts`.
- [ ] Run again. Expect PASS. Commit: `feat: effort, a set as a share of your best`.

### Task 2: `sessions.stats` query

**Files:** Modify `convex/sessions.ts` and `convex/sessions.test.ts`.

**Interfaces:**
- Consumes `bestOf`, `effort`, `climbRank` (Task 1), and `kinds(ctx).ofSession` (`convex/lib/activity.ts`).
- Produces:
```ts
export const stats = ownerQuery({ args: { id: v.id('sessions') } }) // returns null if missing, else:
type Stats = {
  durationMin: number; avgDurationMin?: number      // same kind, finished, this session left out
  volume?: number; avgVolume?: number                // strength sessions only: Σ reps × kg
  paceSec?: number; avgPaceSec?: number              // runs only: seconds per km
  bars: { label: string; pct: number; best: boolean }[] // in order; pct = round(effort × 100); best = effort > 1
  peak?: number                                      // highest pct
  newBests: string[]                                 // exercise names with a bar over 100
}
```
- For sets, the best is `bestOf` of that exercise's sets with `completedAt < session.startedAt`. Measures missing there fall back to `bestOf` of this session's own sets for that exercise (first-time baseline). Sets are ordered by `completedAt`, and each label reads like `Bench · 5 × 80 kg` (reuse `formatSet` from LoggedSets by moving it to `src/lib/format.ts`).
- For climbs, the best rank is the highest `climbRank` across earlier finished climb sessions, falling back to this session's own best. The bars come in tap order, labelled with the colour name. Tops with rank 0 get no bar.
- Keep a `ponytail:` note: averages scan every session of the kind, which is fine for one person's log.

- [ ] **Write the failing tests:**
  - `'stats scores sets against earlier bests and flags a new best'`: an earlier finished session has bench 100 × 1. This session has 80 × 1 then 110 × 1. Bars are `[80, 110]`, `newBests` is `['Bench']` (or whatever `bench` in `test.setup` is named), and `peak` is 110.
  - `'first time on an exercise, its best set is 100'`: one session with 80 × 1 and 100 × 1 gives bars `[80, 100]` and `newBests` is `[]`.
  - `'duration and volume against the average of the same kind, this session left out'`: two finished strength sessions of 30 and 50 min, and this one of 60 min. Expect `avgDurationMin` 40 and `durationMin` 60.
  - `'no sets: duration, no bars'`: `bars` is `[]` and `peak` is undefined.
  - `'run pace against average'` and `'climb tops ranked against the hardest earlier top'`: an earlier climb topped orange (rank 4). This one tops blue then red, giving bars `[25, 125]`.
- [ ] Run `npx vitest run convex/sessions.test.ts`. Expect FAIL.
- [ ] Implement `stats`.
- [ ] Run again. Expect PASS. Commit: `feat: per-activity stats: load by set, duration and volume against average`.

### Task 3: Stats and load chart on the activity screen

**Files:** Create `src/components/session/LoadBars.tsx`. Modify `src/app/session/[id].tsx`.

**Interfaces:**
- Consumes `api.sessions.stats` (Task 2).
- Produces `LoadBars({ bars }: { bars: Stats['bars'] })`.

- [ ] Build `LoadBars`. The bars are Views in a row: height is a share of `max(peak, 110)`, there is a dashed 100% line, and bars over 100 are filled with `theme.color.red` while the rest use `theme.color.accent`. Each bar is a `Pressable` with at least a 44 dp hit area (flex grows thin bars). Tapping one shows `${label} · ${pct}%` under the chart. Bars grow in with `enter.item(i)`, which `src/motion.ts` already switches off on web, and with no animation when `useMotion().reduce`. Give it an `accessibilityLabel` that lists every bar.
- [ ] On the session screen, above the feeling row, add a stats card:
  - The duration line `52 min · your workout average 47 min (+5)`, with the kind's word coming from the session type.
  - The volume line (strength only).
  - The pace line (runs only).
  - `LoadBars` when `bars.length`.
  - `Peak 103% · new best on Bench`.
  - Copy for a missing average: `52 min · first workout logged`.
- [ ] Check it in the web preview (`preview_start`) on a past strength session, a climb and a run: read the stats text and take a screenshot. Run `npm run typecheck` and `npm run lint`. Commit: `feat: load chart and averages on each activity`.

### Task 4: Load in the workout editor

**Files:** Modify `convex/exercises.ts`, `convex/exercises.test.ts`, `src/components/workout/BlockCard.tsx` and `src/app/workout/edit.tsx`. Add a helper and its test to `src/lib/effort.ts` and `src/lib/effort.test.ts`.

**Interfaces:**
- Produces `exercises.bests`, an `ownerQuery` with no args → `Record<string, Best>`, from `bestOf` over every set per exercise.
- Produces `blockPeak(block: Block, bests: Record<string, Best>): number | null` in `effort.ts`. This is the highest `effort(plannedSet(ex.targets), bests[ex.exerciseId])` in the block.
- `BlockCard` gains props `hardest?: boolean` and `planned?: Record<string, number | null>` (exerciseId → effort).

- [ ] **Write the failing tests:**
  - `'bests is the best of every logged set per exercise'` in `exercises.test.ts`.
  - `blockPeak` returns the higher of two exercises, and `null` when none of them has a best.
- [ ] Run them. Expect FAIL. Implement, then run again. Expect PASS.
- [ ] In `edit.tsx`, query `api.exercises.bests` and compute each block's peak. Mark "Hardest" on the block with the highest peak, only when at least two blocks have one. In `BlockCard`, show a small "Hardest" tag on the block header. Show a badge on each exercise row whose planned effort is over 1: `${pct}% of your best: a new best`. Nothing shows while the query is loading.
- [ ] Check it in the web preview: open a workout, raise a weight target past your best, and see the badge appear. Run `npm run typecheck`, `npm run lint` and `npm test`. Commit: `feat: hardest block and new-best warnings while planning`.

### Task 5: Ship check

- [ ] Run `npm run typecheck`, `npm run lint` and `npm test`. The only typecheck error should be the existing `/activity` one.
- [ ] Ask the user before deploying Convex and building the APK. The new queries need deploying before the phone can use them.
