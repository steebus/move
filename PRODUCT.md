# Product

<!-- impeccable:product-schema 1 -->

## Platform

android

## Users
One person, the owner (Steve). Trains with weights and CrossFit-style circuits, runs, and boulders indoors. Uses Move
mid-workout in the gym with the phone on a bench, outdoors on runs (glancing at a timer in bright light), and on the
couch planning workouts and reading history. The phone is an Honor Magic V5 foldable with a 120 Hz screen, used both
folded and unfolded. The web build (Vercel) is a backup that must work but is not designed separately.

## Product Purpose
A training log and live coach built for exactly how its owner trains. It exists because the previous app couldn't run
circuit supersets (one set each of several exercises, repeated for open-ended rounds), had a weak live coach, and had
no runs or climbing. Success: the owner reaches for Move every session and trusts what it records.

## Positioning
A personal app with no audience to please: workouts are blocks (circuits with fixed or open rounds, Tabata-style timed
blocks), the coach is driven by hard-coded training rules (rep ranges per goal, rest defaults, progression), and a body
heatmap shows which muscles were trained this week, over 30 days and in the last 72 hours.

## Operating Context
- Live coach: phone propped up, read at arm's length, tapped with sweaty or chalky hands; big type and big targets are
  non-negotiable. Rest timers, beeps and haptics carry the rhythm.
- Runs (later phase): bright sun, quick glances at a timer.
- Review: unhurried reading of history, exercise pages, the heatmap and goals.

## Capabilities and Constraints
- Expo SDK 58 / React Native, Expo Router, Convex backend; Reanimated for motion (must hit 120 Hz, respect
  reduce-motion, never delay a tap).
- Foldable layouts: one column folded, two columns from 600 dp unfolded.
- Body map: react-native-body-highlighter (front and back figures, muscle slugs), restyled to match.
- Phase 1 built: exercises, workouts with blocks, live coach, history, home heatmap. Later: planning, goals, runs with
  interval beeps and GPS, bouldering, body metrics, analysis, smart workout generator.

## Brand Commitments
- Name: Move. No logo yet.
- Motion and delight are a requirement: the owner wants the app to feel fluid and fun everywhere.
- Claymorphism is a style the owner is curious about, as one candidate among several (not binding).

## Evidence on Hand
Real data only: the owner's own exercises (about 68 starter exercises in convex/seedData.ts), workouts and logged sets.
No testimonials, users or metrics exist or should be invented.

## Product Principles
1. The workout comes first: nothing gets between the owner and the next set.
2. Readable at arm's length, tappable with sweaty hands.
3. Every number is real: logged, never estimated without saying so.
4. Fun is part of the function: motion and celebration make training feel good, without slowing anything.

## Accessibility & Inclusion
Large type and large touch targets during workouts; respect reduce-motion; legible in bright outdoor light.
