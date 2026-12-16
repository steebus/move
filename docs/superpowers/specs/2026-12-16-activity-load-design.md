# Activity load and stats

## Why

Two questions after a session: **am I making progress**, and **did I train hard enough**. The same measure, used
while planning a workout, warns before a planned set would go past anything done so far.

## What "load" means

A set's load is **its effort as a percentage of your best on that exercise before this session**. Every exercise,
hold and climb lands on one 0–100%+ scale, so a mixed session reads as one chart, and anything over 100% is a new
best.

| Set | Load |
|---|---|
| Weight and reps | Epley e1RM of the set ÷ best e1RM |
| Reps only (bodyweight) | reps ÷ most reps |
| Time (holds), weight 0 or none | seconds ÷ longest hold (the user's rule: holds are time, longer is harder) |
| Time with added weight | weight × seconds ÷ best weight × seconds *(builder's call, not discussed)* |
| Distance | distance ÷ furthest |
| Climbing top | colour rank (blue 1 … red 5) ÷ hardest colour topped before this session |

- "Best before this session" means sets with `completedAt` earlier than the session's `startedAt`. With no earlier
  sets (the first time doing an exercise), the session's own best set is the 100% baseline.
- In code this is `effort` (`src/lib/effort.ts`, pure and tested), because `workoutStats.load` already means hard
  sets per muscle. The UI says "Load".
- Runs have no sets, so no chart. They get duration and pace against the run average.

## On an activity's screen (`src/app/session/[id].tsx`)

Rough layout:

```
52 min   ·   your workout average 47 min   (+5)
Volume 6,240 kg   ·   average 5,800 kg              (strength only)

Load  ▁▂▃▅▆▇█▇▅   ── 100% line
      tap a bar: "Bench · 5 × 80 kg · 96%"
Peak 103% · new best on Bench
```

- **Duration against average:** average length of finished sessions of the same activity kind (workout, run,
  climb, mixed: `convex/lib/activity.ts`), this session left out. Runs also show pace against average pace.
- **Volume** (strength only): Σ reps × kg against the average for the same kind.
- **Load chart:** one bar per set, or per top for climbs, in order (sets by `completedAt`, tops in the order they
  were tapped). It has a 100% line, and bars over 100% are marked. Tapping a bar names the set. Bars grow in with
  `src/motion.ts` and appear as they are when reduce-motion is on.
- **Summary line:** peak load, and which exercises got a new best.
- Data comes from one owner query, `sessions.stats(id)`: per-set load, averages and peak. The screen does no
  heavy maths.

## In the workout editor (`src/app/workout/edit.tsx`, `BlockCard`)

- Each planned set gets a load from its targets: the middle of a range, and a weight target if there is one. It
  uses the same table, against all-time bests.
- **Hardest block:** the block with the highest *peak* planned load is marked "Hardest". Peak, not sum, so a long
  block of easy sets doesn't win. Builder's call.
- **Past your best:** an exercise whose planned set comes out over 100% shows a badge such as "104% of your best:
  a new best". This works like the 1RM check. An exercise with no history shows nothing.
- Bests come from one query, `exercises.bests`, which returns `Bests` from `src/lib/rules.ts` for each exercise.

## Non-goals

- No total-work or fatigue model (such as training stress or ACWR). Volume is the one total figure.
- No new charting library: bars are plain Views, like the climbing pyramid.
- No change to how the coach suggests weights.

## Left to the builder

Exact visuals within the app's existing style, the bar width when there are many sets, and the colour rank for old
V-grade climbs (ignored, as `summary` already does).
