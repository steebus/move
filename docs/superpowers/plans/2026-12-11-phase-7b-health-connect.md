# Phase 7b: Google Health Connect (Android) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Two-way sync with Health Connect on the phone:
- Move writes finished sessions (strength, runs, climbing) and body weight.
- Move reads runs and weight logged by other apps (a watch, smart scales), so the timeline and trends are complete.

This is the Phase 3 "further stretch" goal.

**Architecture:**
- The `react-native-health-connect` library with its Expo config plugin, wrapped entirely in `src/platform.ts`.
- Writing is fire-and-forget after a save, keyed by a Move client record id so retries don't duplicate.
- Reading is a manual "Import from Health Connect" plus a quiet import on app open. It goes through Convex mutations
  that skip anything already imported, using an `external` id field.
- Web and iOS: no-ops.

**Tech Stack:** Expo SDK 58 (dev build/APK, not Expo Go), react-native-health-connect, Convex, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-11-move-design.md` (Later phases, item 3).

## Global Constraints

- Android-only APIs go through `src/platform.ts`, which no-ops on the web.
- Every Convex query/mutation uses `ownerQuery` / `ownerMutation`.
- Schema changes are additive.
- Health data stays on Steve's phone and in his own Convex deployment. Nothing goes to any other service, and no
  health values appear in logs or commits.
- Ask only for the permissions used. Write: ExerciseSession, Distance, Weight. Read: ExerciseSession, Distance,
  Weight.
- After every APK build, copy the APK to `H:\My Drive\_PROJECTS\Move\app-release.apk`.

## Review Focus

- **Importing twice:** a second import creates no duplicates, both for Health Connect records Move wrote itself and
  for ones already imported.
- **A run Move wrote coming back on import:** it's recognised by its client record id and skipped.
- **Health Connect not installed, or an outdated provider:** the Settings row says so and links to the Play Store.
  Nothing crashes.
- **Permission revoked after setup:** sync fails quietly, and the Settings row shows "Not connected".
- **Deleting a session in Move:** the matching Health Connect record is deleted too, if Move wrote it.

---

### Task 1: Mapping logic

**Files:** Create `src/lib/health.ts` and `src/lib/health.test.ts`.

**Produces:**
- `toExerciseSession(s)`: a Move session becomes a Health Connect ExerciseSession record. Strength maps to
  STRENGTH_TRAINING, run to RUNNING and climb to ROCK_CLIMBING. The record uses `clientRecordId` `move:<sessionId>`.
- `fromExerciseSession(r)`: returns `{ startedAt, endedAt, distanceM?, type }`, or null for exercise types Move
  doesn't track.
- `isOurs(r)`: true when the clientRecordId starts with `move:`.

- [ ] Tests first, for each mapping, the unknown type returning null, and `isOurs`. Implement. Commit.

### Task 2: Remember imports

**Files:**
- Modify `convex/schema.ts`:
  - `sessions` gains `external: v.optional(v.string())` and an index `by_external`.
  - `metrics` gains `external: v.optional(v.string())`.
- Create `convex/health.ts` and `convex/health.test.ts`.

**Produces:**
- `health.importRuns({ runs: [{ external, startedAt, endedAt, distanceM }] })`: returns the number added, and skips
  any `external` already stored.
- `health.importWeights({ weights: [{ external, date, value }] })`: skips any `external` already stored. A day that
  already has a Move-entered weight is kept as it is.

- [ ] Tests first:
  - Importing the same batch twice adds 0 the second time.
  - Imported runs appear in `sessions.inRange` as type run.
  - A weight on a day with an existing entry doesn't replace it.
- [ ] Implement. Commit.

### Task 3: Health Connect in platform.ts

**Files:** Modify `src/platform.ts` and `app.json` (config plugin, permissions, and the privacy-policy rationale
activity that Health Connect requires).

- Add the dependency with `npx expo install react-native-health-connect`. Before any code, check its README for SDK 58
  and the new-architecture setup. It needs the `expo-build-properties` minSdk ≥ 26 and compileSdk 34+.
- `platform.ts` exports:
  - `healthStatus(): Promise<'unavailable' | 'needs-update' | 'not-connected' | 'connected'>`
  - `connectHealth(): Promise<boolean>`
  - `writeSession(record)`
  - `deleteSession(sessionId)`
  - `writeWeight(date, kg)`
  - `readSince(ms): Promise<{ runs, weights }>`
- On the web, all of these are no-ops. `healthStatus` returns `'unavailable'`.
- [ ] Commit.

### Task 4: Wire it up

**Files:**
- `src/app/(tabs)/settings.tsx` (or the existing settings screen): a Health Connect row with its status, a Connect
  button, and "Import now" showing how many were added.
- The save paths:
  - session finish (coach summary)
  - `run/log`
  - climb finish
  - body weight record
  
  Each calls `writeSession` or `writeWeight` after the Convex save succeeds, and never awaits it in the tap path.
- Delete paths call `deleteSession`.
- On app open in AuthGate, after sign-in: if connected, run `readSince` from the last import time (kept in kv-store),
  then call `importRuns` and `importWeights` with the records where `isOurs` is false.

- [ ] Typecheck, lint, test. Commit.

### Task 5: Ship and check on the phone

- [ ] Run `npm run typecheck`, `npm run lint` and `npm test`. Commit, then push phase-1 and main.
- [ ] Run prebuild without `--clean` and check `cmake.dir`. Build the release APK and copy it to Drive.
- [ ] On the phone with Steve:
  - Connect, finish a short workout, and see it appear in Health Connect.
  - Log a weight in another app, import it, and see it on the Body page.
  - Import again and see 0 added.
