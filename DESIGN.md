---
name: Move
description: Today's page of a training logbook, drawn in pencil on green graph paper.
colors:
  pad: "#E5E6C9"
  graph-rule: "#C6CDAC"
  graphite: "#252A29"
  light-pencil: "#5C6359"
  highlighter: "#E9E562"
  red-ballpoint: "#C8302A"
  scrim: "rgba(37,42,41,0.35)"
typography:
  numeral:
    fontFamily: "Atkinson Hyperlegible Next, sans-serif"
    fontSize: "64px"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "normal"
    fontFeature: "tnum"
  display:
    fontFamily: "Atkinson Hyperlegible Next, sans-serif"
    fontSize: "44px"
    fontWeight: 700
    letterSpacing: "normal"
  headline:
    fontFamily: "Atkinson Hyperlegible Next, sans-serif"
    fontSize: "28px"
    fontWeight: 700
    letterSpacing: "normal"
  title:
    fontFamily: "Atkinson Hyperlegible Next, sans-serif"
    fontSize: "20px"
    fontWeight: 700
    letterSpacing: "normal"
  body:
    fontFamily: "Atkinson Hyperlegible Next, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    letterSpacing: "normal"
  label:
    fontFamily: "Atkinson Hyperlegible Next, sans-serif"
    fontSize: "15px"
    fontWeight: 600
    letterSpacing: "normal"
rounded:
  sm: "2px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  xxl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.graphite}"
    textColor: "{colors.pad}"
    rounded: "{rounded.sm}"
    padding: "10px 20px"
    height: "48px"
  button-primary-xl:
    backgroundColor: "{colors.graphite}"
    textColor: "{colors.pad}"
    rounded: "{rounded.sm}"
    padding: "20px 30px"
    height: "76px"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.graphite}"
    rounded: "{rounded.sm}"
    padding: "10px 20px"
    height: "48px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.graphite}"
    padding: "10px 8px"
    height: "48px"
  button-danger:
    backgroundColor: "transparent"
    textColor: "{colors.red-ballpoint}"
    rounded: "{rounded.sm}"
    padding: "10px 20px"
    height: "48px"
  field:
    backgroundColor: "transparent"
    textColor: "{colors.graphite}"
    rounded: "{rounded.sm}"
    padding: "{spacing.md}"
    height: "48px"
  chip:
    textColor: "{colors.light-pencil}"
    padding: "0 8px"
    height: "44px"
  chip-selected:
    textColor: "{colors.graphite}"
    padding: "0 8px"
    height: "44px"
  ruled-box:
    backgroundColor: "transparent"
    rounded: "{rounded.sm}"
    padding: "{spacing.lg}"
---

# Design System: Move

## Overview

**Creative North Star: "The Training Logbook"**

Every screen is today's page of a training log kept on an engineering pad. The ground is green-tinted graph paper with a 16dp square ruled in pale green; everything on it is drawn, not rendered: boxes are ruled in graphite at pencil weight, the primary action is a solid black marker block, the current item is swiped with yellow highlighter, and personal bests and to-failure sets are written in red ballpoint. There are no white cards, no shadows, no gradients. Depth is ink on paper.

State is shown the way a person marks a logbook, not with chips or badges: a finished set is struck through with a slightly rising pencil stroke, the current set is bracketed and washed in highlighter, an open-ended round is a dashed column waiting to be filled, and muscle load is pencil hatching at three densities. Type is one family, Atkinson Hyperlegible Next, set large and heavy enough to read on a phone propped on a bench at arm's length.

Motion obeys one law: a short spring with a single overshoot (`springs.law` in `src/motion.ts`: damping 20, stiffness 240, mass 1) for presses and toggles. Things arriving on screen don't spring: they ease in over 160ms and travel 6dp at most (`enter` in `src/motion.ts`); the coach crossfades between steps and timers. Presses register immediately; the squish springs around them. Reduce-motion is respected.

**Key Characteristics:**
- Graph-paper ground on every screen and sheet (`Paper`), never a flat fill alone.
- Five inks only: graphite, light pencil, black marker, yellow highlighter, red ballpoint.
- States as marks: strike = done, bracket + wash = current, dashed column = open, hatching = load.
- Near-square corners (2px); ruled 1.5px edges; no elevation.
- One typeface, weights 400 to 700, normal tracking, tabular numerals for every live number.
- One spring for everything that springs.

## Colors

A paper-and-ink palette: a pale green pad, graphite for nearly everything, and two hot inks used only where they carry meaning.

### Primary
- **Graphite** (graphite): the ink of the whole book. Body text, ruled box edges, hatching, the pencil tick, the strike through done sets, and (as solid fill) the black marker block of the primary button.

### Secondary
- **Highlighter Yellow** (highlighter): "now". The wash behind the current set in the circuit grid, the in-progress or planned-today workout box on Home, today's date on the calendar, the `next` button (the step you're most likely to take next when it isn't the main action), the selected chart point, the active sidebar tab, the pressed state of stepper cells and list rows, and the set-done stamp in the coach.

### Tertiary
- **Red Ballpoint** (red-ballpoint): bests and to-failure. "New best" lines and their drawn underline, the rotated BEST stamp, the ellipse ringed round a personal-best value on the exercise page, the pen loop round a selected chip, the "Taken to failure" label, the all-time best ringed on a progress chart, injuries (the body area's outline gone over in red, and the injury lines in lists), missed planned workouts, and danger buttons.

### Neutral
- **Pad Green** (pad): the page itself; also the only "surface" color (boxes are ruled on the same page, never filled white) and the lettering color on the marker block.
- **Graph Rule** (graph-rule): the graph-paper grid lines (0.75px) and the faintest row dividers in history tables.
- **Light Pencil** (light-pencil): secondary text, field labels, placeholders, unselected chips and inactive tabs.
- **Pencil Shade** (shade, #D7DAB6): a panel shaded with the side of the pencil. Groups the secondary column (Home's side column, the calendar's day panel, the web sidebar) so the main column reads first, and is the hover state of rows and ghost buttons on the web.
- **Scrim** (scrim): graphite at 35% behind a sheet.

### Named Rules
**The Five Inks Rule.** Nothing on the page is a color that a pencil, a marker, a highlighter or a ballpoint could not make. New hues need a new physical ink, not a new token.

**The Highlighter Means Now Rule.** Yellow marks the one current thing (current set, live workout, the cell under your finger). Never use it as decoration or for a category. One yellow thing per view: if a `next` button and a live box would both show, the box wins.

**The Red Is Earned Rule.** Red ballpoint appears only for a personal best, a set taken to failure, or a destructive action. A screen with no best, no failure and no injury has no red.

## Typography

**Display Font:** Atkinson Hyperlegible Next (with the platform sans as fallback)
**Body Font:** Atkinson Hyperlegible Next
**Label/Mono Font:** same family; numerals use tabular figures (`tnum`)

**Character:** One hyperlegible grotesque throughout, chosen for legibility at arm's length with sweaty hands, not for flavor. Hierarchy comes from size and weight, never from a second face.

Weights ship as separate files (400, 500, 600, 700); `familyFor()` in `src/theme.ts` maps a `fontWeight` to its file so Android never fakes bold. All text goes through `Text`/`TextInput` in `src/components/ui/Text.tsx`.

### Hierarchy
- **Numeral** (700, 64px rest timer; 40 to 96px live set steppers sized to fit; 30 to 40px tallies; line-height 1.15; tabular): the numbers a lifter reads mid-set.
- **Display** (700, 40 to 52px): screen titles (40px), the current exercise name in the coach (44 to 52px), "Workout done" (44px).
- **Headline** (700, 26 to 28px): section heads ("What you've trained", "History"), sheet titles (26px), coach header round.
- **Title** (700, 19 to 22px): list item names, "New best" lines, decision prompts.
- **Body** (400 to 500, 17 to 20px): prose, targets, "Up next". 17px is the floor for anything read during a workout.
- **Label** (600, 15px; 13px only for tab labels and save status): field labels, column heads, stat labels.

### Named Rules
**The Arm's Length Rule.** Nothing heavier than 700, no negative tracking, and nothing live in the coach under 17px. Legibility beats drama.

**The Tabular Numbers Rule.** Every number that changes while you watch (timer, reps, weight, elapsed, tallies) uses tabular figures so it never jitters.

## Layout

A 16dp graph-paper square is the visual grid; spacing runs on a 4px base (4, 8, 12, 16, 24, 32), with 16px screen padding and 16px gaps between page blocks as the default rhythm. Content is one column folded. From 600dp wide (the unfolded Magic V5) `useLayout()` switches to two columns and caps content at 1100px, centred; in the coach the logged sets sit left and the live set right, separated by a single 1.5px graphite rule. Touch targets are at least 44px (chips), 48px (buttons, fields, rows) and 64 to 84px for the live coach's stepper cells and Done set.

## Elevation & Depth

Flat. There are no shadows anywhere (Android `elevation: 0` is set on the tab bar explicitly). Depth is conveyed by ink only: a ruled edge, a solid marker fill, a highlighter wash, or hatching. Sheets are a fresh page sliding up over a graphite scrim, distinguished by a heavier 3px top rule and their own graph-paper ground.

### Named Rules
**The Ink Not Light Rule.** If something needs to stand forward, ink it heavier (fill, wash, hatch, thicker rule). Never lift it with a shadow, blur or glow.

## Shapes

Near-square everywhere: 2px corners on buttons, fields, boxes and steppers, the slight softness of a pencil corner rather than a rounded UI. Edges are ruled at 1.5px (the pencil line weight); 3px for emphasis (sheet tops, stamps); half-weight 0.75px rules divide table rows. The only full-round shape is the hand-drawn red ellipse ringed around a best value, rotated a few degrees. Stamps (the BEST stamp, the set-done tick) are square boxes rotated -4 to -8 degrees, like something pressed by hand. Ticks and strikes are drawn paths with round caps that overshoot and rise slightly, never straight typographic glyphs.

## Components

### Buttons
Marker and pencil: tactile, flat, unmistakable.
- **Shape:** near-square (2px).
- **Primary:** the solid black marker block, pad-colored lettering, 600 weight at md (17px), 700 at lg/xl (22/28px). Heights 48 / 60 / 76px; Done set in the coach is 84px. One marker block per view.
- **Press:** scales to 0.96 on press-in and springs back on release, both on `springs.law`; the press fires immediately. Disabled is 45% opacity.
- **Secondary:** a box ruled in graphite at 1.5px, no fill.
- **Ghost:** graphite lettering, underlined, no box.
- **Danger:** a box ruled in red ballpoint with red lettering.

### Chips
- **Style:** lettering only, no box or fill. 17px.
- **State:** unselected is light pencil at 500; selected is graphite at 500, ringed in a hand-drawn red ballpoint loop (`PenRing`: slightly tilted, overshooting where the pen started) that draws itself in over 260ms.

### Cards / Containers (ruled boxes)
- **Corner Style:** 2px.
- **Background:** none; the graph paper shows through. The only filled box is the highlighter-yellow "workout in progress" box.
- **Shadow Strategy:** none (see Elevation & Depth).
- **Border:** 1.5px graphite.
- **Internal Padding:** 16px, 8px gaps.

### Inputs / Fields
- **Style:** a 1.5px graphite ruled box, 2px corners, 12px padding, 17px text, 48px min height; label above in light pencil at 600/15px; placeholder in light pencil.
- **Focus / Error:** no custom treatment in the build.

### Navigation
Bottom tabs on the pad color with a 1.5px graphite top rule and no elevation. Labels 600/13px; the current tab is graphite, the rest light pencil. Icons are Feather line icons (a stand-in; see gaps).

### Number Stepper (signature)
The label, the value as a big tabular numeral (tap to type, decimal pad), and a ruled − | + box beneath, split by a 1.5px rule. A pressed cell washes highlighter yellow and fires a light haptic; the numeral pops to 1.06 and springs back on change. Steppers side by side share one numeral size so their boxes stay level.

### Circuit Grid (signature)
The circuit as a logbook table: exercises down, rounds across, ruled in graphite. Done cells are struck through with a rising pencil stroke; the current cell is bracketed `[ ]` in 700 and washed with a ragged-edged highlighter swipe; an open block's next round is a dashed column.

### Rest Ring (signature)
A stopwatch ruled in pencil (240px, 12 ticks, heavier at the quarters): the time already rested hatches in at medium density, sweeping linearly to the end time, with the remaining time as a 64px tabular numeral over it.

### Body Map (signature)
Front and back figures outlined in graphite. Muscle load is hatching density: light (8px gap), medium (4.5px), heavy (2.6px, cross-hatched, near-solid). In pick/show mode, primary muscles hatch heavy and secondary light. A legend of hatched swatches sits beneath. Hatching fades in over 420ms when the data changes.

### Bests
"New best: …" in red ballpoint, 700/22px, with a 2.5px red underline that draws in left to right on the spring; a rotated red BEST stamp (3px rule) zooms in when any best exists.

## Do's and Don'ts

### Do:
- **Do** put `Paper` (the graph-paper ground) behind every screen and sheet.
- **Do** rule boxes at 1.5px graphite with 2px corners and leave them unfilled.
- **Do** show state as marks: strike for done, bracket + highlighter wash for current, dashed for open, hatching density for load.
- **Do** reserve the black marker block for the one primary action on a view.
- **Do** use tabular figures for every live number, and keep coach text at 17px or larger.
- **Do** drive every spring from `springs.law` in `src/motion.ts`, fire taps immediately, and respect reduce-motion.
- **Do** draw ticks and strikes as SVG paths (`Tick`, `Strike`) rather than typing glyphs.

### Don't:
- **Don't** use shadows, elevation, blur or gradients; ink heavier instead.
- **Don't** add white or filled cards; boxes are ruled on the same page.
- **Don't** use weights above 700 (the 800 file is loaded in `theme.family` but is not part of the system) or negative letter-spacing.
- **Don't** use yellow for anything but the current item, or red for anything but bests, failure and danger.
- **Don't** introduce status chips, badges or pills for state; mark the page instead.
- **Don't** add a second typeface.

## Known gaps (deferred, not built)

These belong to the world but are not in the shipped code. Do not treat their absence as a rule.
- Raster marker texture on the primary button (currently a flat graphite fill).
- The paper grain plate (`assets/plates/paper.png`); the grid is SVG-only for now.
- A pencil-drawn icon set; Feather icons are used as a stand-in.
- A red ballpoint ellipse round a personal best inside the live coach (it exists on the exercise page only).
- Naturalistic line art for the body figure; the library's path data is used.
- The binding gutter on the unfolded two-page layout (a single 1.5px rule stands in).
