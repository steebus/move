# Phase 7a: GPS runs (Android) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Record a run from the phone's GPS (distance, time, route, elevation) and show the route afterwards. This is the
Phase 3 stretch goal.

**Architecture:** `expo-location` with a background location task (`expo-task-manager`) collects fixes into local
storage while a run is live, so the screen can be off and the app backgrounded. Pure functions in `src/lib/gps.ts` turn
fixes into distance, elevation gain and a simplified route. On finish, the run is saved through the existing
`runs.log` with an optional `route`. Web keeps manual logging only; every location call goes through `src/platform.ts`.

**Tech Stack:** Expo SDK 58, expo-location, expo-task-manager, react-native-svg (route drawn as a path, no map SDK),
Convex, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-11-move-design.md` (Later phases, item 3).

## Global Constraints

- Android-only APIs go through `src/platform.ts`, which no-ops on the web.
- Every Convex query/mutation uses `ownerQuery` / `ownerMutation`.
- Motion respects reduce-motion and never delays a tap.
- Schema changes are additive (a push to main deploys Convex prod).
- No map SDK or API key: the route is drawn as an SVG line on the logbook paper. Add a map later only if wanted.
- After every APK build, copy the APK to `H:\My Drive\_PROJECTS\Move\app-release.apk`.

## Review Focus

- GPS jitter while standing still must not add distance: fixes with accuracy worse than 25 m are dropped, and a step
  under 3 m is ignored.
- The app killed mid-run: fixes already stored survive, and reopening offers to resume or finish the run.
- Location permission refused, or only "while using": the run still times correctly and says GPS is off, and you
  can type the distance at the end.
- A paused run: time and distance stop, and the gap isn't drawn as a straight line across the route.
- A very long run (2 h at a 1 s interval ≈ 7,200 fixes): the stored route is simplified to at most 500 points.

---

### Task 1: GPS maths

**Files:** Create `src/lib/gps.ts` and `src/lib/gps.test.ts`.

**Produces:**
- `type Fix = { t: number; lat: number; lon: number; alt?: number; acc?: number; seg: number }`, where `seg`
  increments after a pause.
- `haversine(a, b): number` (metres).
- `distance(fixes): number`: filtered as Review Focus says, and summed only within a segment.
- `elevationGain(fixes): number`: sums rises above a 2 m hysteresis.
- `simplify(fixes, max = 500): Fix[]`: Ramer–Douglas–Peucker, keeping the segment ends.
- `splits(fixes): number[]`: seconds per completed km.

- [ ] Tests first:
  - London to Paris is about 343.5 km, within 0.5%.
  - A stationary cluster of 60 noisy fixes adds 0 m.
  - Two segments don't add the gap between them.
  - Elevation 100→103→102→106 gives a 6 m gain.
  - `simplify` of 7,200 points on a line gives ≤ 500 points and keeps both ends.
  - `splits` on a synthetic 2.3 km run gives 2 entries.
- [ ] Watch them fail, implement, watch them pass. Commit.

### Task 2: Store the route

**Files:**
- Modify `convex/schema.ts`: `run` gains `route: v.optional(v.array(v.object({ t, lat, lon, alt: optional, seg })))`
  and `elevationM: v.optional(v.number())`.
- Modify `convex/runs.ts` and `convex/runs.test.ts`.

- [ ] Tests first:
  - `runs.log` with a route stores it.
  - `runs.list` returns no route, so the list stays light.
  - The new `runs.get({ id })` returns the route.
  - A route over 500 points is refused.
- [ ] Implement. Run `npx convex codegen`. Commit.

### Task 3: Background tracking in platform.ts

**Files:** Modify `src/platform.ts` and `app.json`.

- In `app.json`, add the expo-location plugin with background location enabled on Android, the foreground-service
  notification text "Move is recording your run", and the permissions ACCESS_FINE_LOCATION,
  ACCESS_BACKGROUND_LOCATION and FOREGROUND_SERVICE_LOCATION.
- Add the dependencies with `npx expo install expo-location expo-task-manager`.
- `platform.ts` exports:
  - `startRunTracking(): Promise<'ok' | 'denied' | 'foreground-only'>`
  - `stopRunTracking(): Promise<void>`
  - `readFixes(): Promise<Fix[]>`
  - `clearFixes(): Promise<void>`
  - `pauseTracking(paused: boolean)`
  
  Fixes are stored in `expo-sqlite/kv-store` under `move.gps.fixes`, appended in batches. Use the balanced-accuracy
  setting with `timeInterval: 1000` and `distanceInterval: 2`.
- On the web, every function is a no-op and `startRunTracking` returns `'denied'`.

- [ ] Before writing any code, read node_modules/expo-location/build/*.d.ts to confirm the SDK 58 task API.
- [ ] Add `npm test` coverage only for the pure batching helper, if one is extracted.
- [ ] Commit.

### Task 4: Live run screen

**Files:** Create `src/app/run/live.tsx`. Modify `src/app/runs.tsx` to add a "Record run (GPS)" button next to "Log a
run", shown on Android only.

- The screen shows big elapsed time, distance, current pace and average pace, which must read at arm's length.
  Buttons: Pause/Resume, and Finish (hold for 1 s, so a sweaty bump doesn't end the run). Keep the screen awake.
  Speak or beep each km split using the existing interval-alert sound path.
- On finish:
  - Ask for a feeling, as run/log does.
  - Save with `distance()`, the elapsed time without pauses, `elevationGain()` and `simplify()`.
  - Then clear the fixes.
- On mount, if leftover fixes exist (the app was killed), offer "Resume run" or "Finish and save".
- If permission is denied, the timer still runs and Finish asks for the distance by hand.

- [ ] Typecheck, lint, test. Commit.

### Task 5: Show the route

**Files:** Create `src/components/run/RouteLine.tsx`. Create `src/app/run/[id].tsx`: run detail with RouteLine, the
splits table, elevation gain, and the existing pace and feeling. `runs.tsx` rows link there.

- RouteLine:
  - Projects lat/lon equirectangularly around the route's centre and fits it to its box.
  - Draws each segment as its own ink path, 2 px with round joins.
  - Marks the start with an open circle and the finish with a tick.
  - Sets an accessibilityLabel with the distance and elevation.
- [ ] Screenshot it with a fixture route on the web, using a temporary preview. Commit.

### Task 6: Ship

- [ ] Run `npm run typecheck`, `npm run lint` and `npm test`. Commit, then push phase-1 and main.
- [ ] Run `npx expo prebuild -p android` without `--clean`, and check `cmake.dir` in android/local.properties. Then run
  `./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a` and copy the APK to Drive.
- [ ] Outdoor test on the phone with Steve: a short walk with the screen locked. The distance should be within ~3% of a
  known route.
