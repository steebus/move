# Move: design

A personal training app for one user (Steve). It covers weights and CrossFit-style training, runs and indoor
bouldering in one place, along with body metrics. It's a web app on Vercel plus an Android APK that Steve builds
locally and sideloads.

This document covers the whole product at outline level and **phase 1 in full**. Each later phase gets its own short
design before it's built.

## Why

Steve's current app falls short in three ways:

1. **Workouts aren't flexible enough.** It can't do a circuit-style superset: one set each of curls, overhead press,
   squats and push-ups, repeated for as many rounds as they feel like.
2. **The live coach is fine otherwise**, but it can't run those supersets.
3. **It has no runs or climbing.**

What success looks like: Steve can write down any session they actually do, the app runs them through it
mid-workout without fighting the structure, and every kind of training lands on one timeline.

## Goals, non-goals, anti-goals

**Goals**
- Any workout Steve does can be expressed: straight sets, supersets, circuits with a fixed or open number of rounds,
  and Tabata.
- A live coach that follows that structure, with timers, and lets them change reps and weight on the go.
- Runs and bouldering as first-class session types (later phases), sharing one timeline with everything else.
- Goals, analysis and smart workout generation (later phases).

**Non-goals**
- More than one user, sharing, or social features.
- Play Store release, EAS cloud builds, iOS.
- Offline-first sync. Signal is good wherever Steve trains (revisit if the climbing wall proves otherwise).

**Anti-goals** (would count as failure even if it technically works)
- The coach forcing a fixed structure, for example making them pick a number of rounds up front.
- Losing a logged set: to a dropped connection, the app being killed, or the phone restarting mid-workout.

## Approaches considered

- **A. One Expo app, online-first. Chosen.** A single React Native codebase: web through react-native-web on Vercel,
  Android through a local build. Every logged set is written straight to the backend, and the workout in progress
  is also saved on the phone so a crash or dropped signal resumes cleanly. Android-only features are skipped on the
  web.
- **B. Same app, offline-first sync.** Very robust, but much more setup and harder-to-debug sync that good signal
  makes unnecessary.
- **C. Separate web and Android apps.** Every screen built twice. Dropped.

Steve picked A, and changed the backend from Supabase to **Convex**, set up like the `margin` project.

## Stack (decided)

- **Expo** (React Native, TypeScript, Expo Router). Web export deployed to Vercel.
- **Convex** backend with **Convex Auth** using Google sign-in, as in `D:\_projects\margin`.
- **Android:** built locally with Android Studio / Gradle (`expo prebuild`, then a release build) and installed by
  hand. No EAS.

Builder's calls, stated here:
- **One Convex deployment,** as in margin. Convex functions reject any signed-in user whose email isn't the one in an
  `ALLOWED_EMAIL` environment variable. The web URL is public, so this gate is required.
- **Units:** kg and km, no unit switching. (`ponytail: add a units setting if ever needed`)
- **Checks:** TypeScript, oxlint and Vitest, like margin. Coach logic gets unit tests. Convex functions get
  `convex-test` tests where they hold real logic.

## The core idea: workouts are lists of blocks

A **block** is an ordered group of exercises. In each round you do one set of each, in order.

- Straight sets: a block with one exercise.
- A classic superset: a block with two.
- Steve's circuit: a block with four (curls → OHP → squats → push-ups).

A block has a number of **rounds, either fixed or open.** If it's open, the coach asks after each round instead of
deciding for them.

A **timed** block (Tabata and similar) sets work seconds, rest seconds and a number of rounds. Its exercises are done
for time, not reps, and the coach moves on by itself, with sound cues.

```
Workout "Upper/lower circuit"
  Block 1  [standard]  Curls → OHP → Squats → Push-ups   rounds: open   rest 30s between, 90s after round
  Block 2  [timed]     Plank / Mountain climbers          8 × (20s on / 10s off)
```

## Phase 1: library, workouts, live coach, logging

### Exercises
- CRUD. Fields: name, notes/description, equipment, and:
  - **Tracked values:** any combination of **reps, weight, time, distance**, picked when the exercise is created
    (bench = reps + weight, push-ups = reps, weighted plank = time + weight, plank = time, farmer carry = distance +
    weight). The coach and the log show only the fields an exercise tracks.
  - **Muscles:** primary and secondary, picked by tapping regions on the body map (see Body map). They drive the
    heatmap and the smart rules.
  - **Type:** compound or isolation, and a movement pattern (push, pull, squat, hinge, carry, core). The rules need
    these.
- **Starter library:** about 60 common exercises are seeded with their muscles, type and pattern already filled in,
  so the rules have something to work with from day one. All of them can be edited or deleted. (My call.)
- **Exercise page:** details, a body map of the muscles it works, history (every logged set, grouped by session,
  newest first), and bests for each tracked value (heaviest weight, most reps, longest time, longest distance, best
  estimated 1RM). For weighted lifts it also shows the next weight for 6 reps, estimated 1RM and working weight (the
  heaviest set) per session, and a scatter of weight against reps.
- **A lift with no weight logged** gets a guess at its 1RM and 6-rep weight from lifts like it (`src/lib/alike.ts`), with
  a confidence score out of 100: near-copies (dumbbell and barbell curl) score high, the same family lower, and machines,
  time off, high reps and disagreement bring it down. The ratios (`KIN`) and scores (`TRUST`) are rules of thumb.
- **Exercise cards** show the date last done and how many sessions it's been in.

### Workouts (templates)
- CRUD. A workout has a name, notes and an ordered list of blocks. Blocks and their exercises can be reordered.
- Each exercise in a block can have optional targets for its tracked values. A target can be a number (8), a range
  (8–12) or **to failure** (for reps or time). The coach pre-fills these.
- A workout can have a **training goal**: strength, hypertrophy, endurance, or none. The goal fills in sensible
  default targets and rest times from the rules (below), which can then be changed.
- Blocks are stored inside the workout record; they don't need their own table.

### Live coach ("Start workout")
- Start one from a workout, or start an empty session and add exercises as you go.
- The screen shows: **the current exercise** and its round (e.g. "Round 3 · OHP"), **the next one**, inputs for reps
  and weight (pre-filled with the target, or what was done last time for this exercise), a big **Done set** button,
  and the elapsed session time.
- **Rest timers:** one between exercises in a block and one after a round, each set per block. The timer counts
  down to a stored end time (not tick by tick), so it stays correct when the app is in the background. On Android,
  a local notification fires when rest ends.
- **End of a round in an open block:** choose **another round** or **next block**.
- **Timed blocks:** run by themselves, with beeps for the countdown and the switch between work and rest. Each work
  interval moves to the next exercise in the block, wrapping around (plank, climbers, plank, …).
- Changes made during a session never alter the workout template. (`ponytail: "save changes to workout" button if
  wanted`)
- **Changing things mid-workout:** edit any set already logged in the session, skip an exercise, add an exercise to
  the current block, adjust targets, or end early.
- **Finish:** a feeling rating (1–5) and an optional note, then a summary.
- **No set is lost:** each set is written to Convex as it's done. The whole session in progress is also kept on the
  phone (AsyncStorage) and resumes after a crash or restart. If a write fails, it's retried from that local copy.
- Keep the screen awake during a session.

### History
- A list of past sessions (date, workout, duration, feeling), each opening a session view with every set. Sessions
  can be edited and deleted afterwards.

### Data (Convex tables, phase 1)
- `exercises`: name, notes, equipment, tracks (subset of `reps` | `weight` | `time` | `distance`),
  primaryMuscles[], secondaryMuscles[], type (`compound` | `isolation`), pattern
- `workouts`: name, notes, goal, blocks[]. Each block holds its kind (`standard` | `timed`), exercises with optional
  targets (number, range or to failure), rounds (number or open), rest settings, and work and rest seconds for
  timed blocks
- `sessions`: type (`strength` now; `run` and `climb` later), workoutId (optional), startedAt, endedAt, feeling,
  note
- `sets`: sessionId, exerciseId, blockIndex, round, reps, weight, seconds, distance, toFailure, completedAt.
  Indexed by session and by exercise (for exercise history).

`sessions` is the shared timeline that runs, climbs and goals build on later.

### Coach logic
A pure function, *given the workout, the sets logged so far and Steve's choice at round end, what's the next step?*,
lives in `src/lib` and has unit tests covering straight sets, a 4-exercise open circuit, a fixed-round superset, a
timed block, and skip and add mid-block.

### Training rules (hardcoded, no AI)
All the "smart" behaviour is plain rules in one tested module in `src/lib`. Every number lives in one constants file,
so the rules can be tuned without touching the logic.

Defaults, from the research (sources at the end):

| Goal | Reps | Load | Rest | Notes |
|---|---|---|---|---|
| Strength | 3–6 | heavy, ~85%+ of est. 1RM | 2–3 min | compounds first |
| Hypertrophy | 6–12 | moderate, ~65–85% | 60–120 s | last set near or to failure |
| Endurance | 15–20+ | light, <65% | 30–60 s | suits circuits |

- **Weekly volume per muscle:** aim for 10–20 hard sets. A set counts 1 toward its primary muscles and 0.5 toward
  secondary ones. Research counts indirect sets inconsistently, so the half credit is my call.
- **Estimated 1RM:** Epley (weight × (1 + reps / 30)) from logged sets, used to suggest loads. Sets taken to failure
  give the most reliable estimate.
- **Failure:** treated as a tool, not a default. The evidence shows little extra growth from going to failure at
  equal volume, so the rules put failure on the last set only.
- **Progression (double progression):** when every set reaches the top of the rep range, suggest adding weight next
  time (+2.5 kg for upper body, +5 kg for lower) and dropping back to the bottom of the range. Below the range, the
  weight comes down by the same step. Working to 6 reps: 6 or more goes up, 4 or 5 stays, 3 or fewer comes down. The
  set with the fewest reps at the heaviest weight decides. The coach, programs and exercise page share this rule
  (`nextWeight` in `src/lib/rules.ts`).

Phase 1 uses the rules for goal defaults (targets and rest) and for the coach's pre-filled load: the progression
suggestion if one applies, otherwise last time's numbers. Phase 6 builds workout generation on the same module.

### Body map
- A front and back human figure, with each muscle region filled by intensity (like the reference image). It's used
  for picking an exercise's muscles, on the exercise page, and as a **heatmap of how hard each muscle has been
  trained**.
- **Heatmap windows:** this week, last 30 days (as a weekly average), and **recent** (the last 72 hours, roughly what
  is still recovering). Colour is hard sets per muscle compared with the 10–20 weekly band, so under-trained areas
  stand out. The phase 1 home screen shows it. Fuller analysis is phase 5.
- **Component:** `react-native-body-highlighter` (MIT, built on react-native-svg, so it works on the web too). Its
  muscle names become the app's muscle list. Check the licence in the installed version before shipping. Its look
  gets restyled in the design round. If it can't be made to match, the fallback is our own SVG with the same muscle
  names.

## Later phases (outline; each gets its own design)

2. **Planning, goals and timeline:**
   - **Planned workouts:** put a workout on a future date ("Wednesday next week: Workout ABC"), optionally with a
     time. Planned workouts appear on the timeline, can be started from there, are marked done when you start
     one, and show as missed if their date passes.
   - Habit goals ("3 workouts a week") and achievement goals ("deadlift 100 kg"), checked against logged data.
   - A calendar/timeline view of past and planned sessions, and reminders on Android for planned workouts and goals.
3. **Runs:** log runs (distance, time, pace, feeling) and an interval timer with sound. Stretch: GPS for distance,
   route and elevation (Android). Further stretch: Google Health Connect (Android).
4. **Bouldering:** session logging (problems by grade, sends and attempts, details to be designed).
5. **Body metrics and analysis:** body weight and measurements, and trends over time for weights, reps, volume,
   distances and workout frequency.
6. **Smart workouts (rules only, no AI):** pick a goal and body areas (or "whatever's under-trained this week") and
   the rules build a workout. Exercises are chosen by muscle and pattern, compounds before isolation, avoiding
   muscles trained in the last 48 hours, with sets, reps, load and rest taken from the goal table. The result is an
   ordinary workout that can be edited.

## Activities (December 2026)

Everything you do is an **activity** of one kind: Workout, Run, Climb or Mixed (`src/lib/activity.ts`). The kind is
picked first wherever something begins: New, Generate, Start on Home, Log and Plan on the calendar. A two-step sheet
(`src/components/activity/ActivitySheet.tsx`) asks "What kind?", then offers that kind's own tools (log a run, a
climbing session, freestyle) and your saved activities of that kind, favourites first.

- **One-offs.** Planning a day can also make a new activity on the spot ("Make a new one"). It's an ordinary workout
  marked `oneOff`, left out of your saved activities until you save it: while making it, by tapping it on the
  calendar, or from the end-of-workout summary or its page in History.
- **Gating.** Exercises belong to workout, run or climb: set in the exercise editor, else worked out from the
  equipment (Running → run; wall, hangboard, campus board → climb). A climb also offers the wall-side bar and
  bodyweight work; Mixed offers everything. The exercise picker, the editor and the coach's Add exercise follow it.
- **Stored.** `workouts.kind` is optional: rows from before are worked out from their exercises. Sessions don't store
  it; queries work it out (runs and climbs by type, coached sessions by their workout).
- **Favourites.** A star on workouts and exercises (`favourite` on both tables). Favourites sort first everywhere
  and have their own filter.
- **Activity tab** (was Workouts): one list, filtered by kind, favourites and name. Kind tools and the climbing
  presets show only under their kind. History and Trends filter by kind too.
- **Lists stay compact.** Above a list there's one line (`ListBar`): search, then icon buttons for favourites, filters
  and sorting. Filter and sort choices open underneath on a tap; shut, only the filters that are on show. A yes-or-no
  choice is a switch (`Toggle`), not a pair of chips.
- **Generator.** Run goals are Speed, Tempo and Distance; Mixed is lifts plus a short run finisher; Workout picks
  only workout exercises, so a run or a boulder never stands in for a lift.

## Programs (December 2026)

A **program** is a goal (strength, muscle or endurance), a number of weeks and a list of workouts done in order, round
and round. It has no dates: once through the list is a "week", Home shows whichever session is next, and a missed day
pushes everything back. Sessions come from saved workouts, generated splits (`SPLITS`), or both.

- **The workouts are never rewritten.** `planSession` (`src/lib/program.ts`) works out a session when it's needed: the
  workout, plus accepted changes, plus targets from what was last logged, plus the week's sets or deload.
- **Overload.** Every set at the top of its reps: the weight goes up. Too few reps: it comes down. No weight: reps, time or distance do. Muscle and
  endurance also add sets as the weeks go on, starting over after a deload.
- **Deloads** (half the sets, 10% lighter) are planned every 4, 5 or 6 weeks for strength, muscle and endurance. Any
  week can be switched either way. A deload never counts as "last time", nor towards a plateau.
- **Suggestions** (`src/lib/adapt.ts`): an exercise or muscle with no better estimated 1RM in three sessions, one that's
  slipping, a muscle over 20 hard sets two weeks running, or a deload that looks due. Each says why and offers changes.
  Nothing changes until one is accepted; accepted ones can be undone, dismissed ones stay quiet for two weeks.
- **Override anything:** skip, jump to any session, move deloads, edit a workout, pause, or train something else.
- The thresholds in `rules.constants.ts` (`DELOAD_EVERY`, `SET_RAMP`, `ADAPT`) are sensible defaults, not study results.

## Coach screen (December 2026)

One screen, no scrolling: a table of the whole workout (`workoutGrid`, exercises down, rounds across), then the set or
the timer. The table takes the height the controls leave and scrolls inside itself; past three rounds it scrolls
sideways. Tap a logged set to change it, even before it has uploaded (the outbox re-sends it and `logSet` updates).
Animations open below and are the only thing that makes the page scroll. The background notification is a plain one, not
an Android 16 Live Update: Honor's MagicOS showed an empty box.

## Equipment list (December 2026)

A popup from workout cards, the workout screen and a program's next session: what to set up, with weights.
`equipmentFor` (`src/lib/equipment.ts`) asks the coach's own `prefill`, so the weights match what it suggests. Bar
weights include the bar (20 kg, EZ 10 kg). Benches, racks and the like are known by name for starter exercises; your own
list what you typed as their equipment.

**What you have.** Generate and the program builder ask what to train with: the whole gym, bodyweight, or "My equipment",
ticked from a list and kept on the device. An exercise counts only if everything it needs is ticked (`canDo`).

**Swap.** In the workout editor, an exercise can be swapped for one with the same main muscles, closest first
(`src/lib/swap.ts`). Its reps, time and distance carry over; the weight is worked out for the new exercise.

## Animations (December 2026)

3D figures from [talktofit-3d-exercises](https://github.com/cihataykas/talktofit-3d-exercises), pinned to one commit.
The player is copied into `src/vendor/exercise-player` (see its README) and runs as an Expo DOM component: on the page
on the web, in a WebView on Android. The motions stream from GitHub and are cached, so a first look needs signal. A
name maps to an animation in `src/lib/animations.ts`; an exercise can pick its own (`exercises.animation`).

## Finger injuries (December 2026)

A hands injury can name fingers (`injuries.fingers`, e.g. `left-ring`). Any hand or finger injury rules out hangboard and
campus board; from "Limits training" up, also climbing and forearm work (`soreFrom` in `src/lib/injuries.ts`).

## Design direction

Explored with the impeccable skill once phase 1 has real screens. Claymorphism is one candidate among several, shown
as mockups for Steve to choose from. Phase 1 uses a plain, clean placeholder style to keep that choice open. The live
coach screen must read at arm's length with sweaty hands: big type and big touch targets, whatever the style.

### Motion and delight (a requirement, not polish)
The app should feel fluid and fun everywhere. Motion is built in from phase 1 rather than added at the end. The visual
style can change in the design round, but the motion is part of how each screen works.

- **Library:** `react-native-reanimated` (ships with Expo) for animations and layout transitions, and
  `react-native-gesture-handler` for gestures that follow the finger. Both work on the web.
- **Examples:** screens that share elements as you move between them (an exercise card growing into its page),
  springy list reordering when editing blocks, a satisfying pop and haptic tick on **Done set**, the next exercise sliding in, numbers rolling when reps and weight change, the body
  map's muscles filling in, and a celebration for personal bests and finished workouts.
- **Haptics** (`expo-haptics`, Android) on key moments: set done, rest over, round complete, personal best.
- **Rules:** animations must never slow down logging. A tap registers immediately and the animation plays around
  it. Respect the system's reduce-motion setting.
- **120 Hz:** Steve's phone (Honor Magic V5) runs at 120 Hz. The Android app asks for the display's highest refresh
  rate, and animations run on the UI thread (Reanimated), so they keep up at 120 fps.

### Foldable layout
The phone is a foldable: a narrow outer screen when folded and a near-square inner screen when unfolded. Every screen
works in both. At about 600 dp wide and up, screens use the extra room (the coach puts the inputs beside the
rest timer and up-next card, lists become two columns, and the exercise page shows details next to history) rather
than stretching one column. The app follows rotation and folding without losing state, and a workout in progress
carries straight across a fold or unfold.

## Left to the builder

Library choices within the stack, screen and component layout, navigation structure, the exact list of muscle groups
and equipment, sound assets, and the Vercel build settings for an Expo web export.

## Sources for the training rules

- Schoenfeld et al. 2017, weekly sets and hypertrophy (dose–response): https://pmc.ncbi.nlm.nih.gov/articles/PMC5243816
- Refalo et al. 2022, proximity to failure and hypertrophy: https://pmc.ncbi.nlm.nih.gov/articles/PMC9935748
- Currier et al. 2023, Bayesian network meta-analysis of prescriptions for strength and hypertrophy: https://pubmed.ncbi.nlm.nih.gov/36334240/
- Bell et al. 2023, expert consensus on deloading: https://pmc.ncbi.nlm.nih.gov/articles/PMC10511399
