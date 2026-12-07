# The reminder mark: design

Date: 2026-12-06. Approved in conversation by the owner ("looks great, implement") after two rounds of browser
mockups (`.superpowers/brainstorm/95031-1796585714/content/reminder-mark-v2.html`, untracked). Lines marked
**(call)** were decided by the builder, not by the owner.

## Intent

A system banner slides into a corner, stops, and is missed: reminders land in a blind spot. The Mac app gets a second,
quieter channel that cannot be missed for long: a very small mark on the desktop that breathes, blurs the patch of
screen under it, and grows louder as the time runs out. It is easy to work beside at first and hard to leave alone at
the end. Hovering it says what it is counting down to; clicking it does the thing it reminds of.

## Goals

- One mark, two reasons: a session is about to start; a work block or a break is ending or has ended.
- It appears at a random place of the screen, small and translucent, and breathes.
- It escalates: as less time is left it grows, gets denser and more coloured, and breathes faster. Past zero it
  turns orange, beats like a heart and counts up.
- Hover: the breathing stops and a small glass card opens out of the mark with the countdown and the reason.
- Click: start the session; take the break; go back to work.
- Three looks, chosen in Settings: Glass bead, Sonar, Smudge. The Smudge has no visible edge.
- Fidget: every 30–60 s the mark hops to another place and draws its path on the way.
- Settings hold: the look, the tiny countdown under the mark, whether it can be dragged, Fidget, snooze.

## Non-goals

- The browser's notification and the Mac banner stay as they are. The mark is added beside them.
- No mark in the web planner: a page cannot blur other windows.
- No new planning rule on the Mac (MAC-no-plan-rules holds): the mark reads the snapshot and sends existing presses.

## Anti-goals

- A mark that can be swatted away by default. With snooze off there is no way to dismiss it but to act.
- A blink, a flash or a sound. It breathes on a smooth curve and never cuts.
- A mark that takes the keyboard or blocks clicks around it.

## Behaviour

### When there is a mark

Each second the app works out the reasons that are due and shows the one with the least time left; a block that is
due comes before any session (added after review: a click on a late session's mark would take the stopwatch from
the session being timed). **(call)**

- **Session start.** For every open, timed session of today that is not on the stopwatch: its lead is its own
  `reminder` when it has one (`off` means never), otherwise the Mac's usual lead (Settings, 10 min by default, the
  planner's own list of 5, 10, 15, 30, 60). The mark is due from `start − lead` until the session's `end`. **(call)**
  A lead of 0 gives a mark that appears at the start, already at zero. It leaves when the session is on the stopwatch,
  stops being open, or its hours pass.
- **Block end.** While the stopwatch runs a work block of a rhythm that ends, or a break: the lead is a fifth of the
  block, at most 5 minutes **(call)** (5 min of a 25-minute block, 1 min of a 5-minute break). Once the block is
  over the mark stays, overdue, until the block is answered. A paused work block has no mark.
- A reader (`canCommand == false`) sees the mark; a click does nothing for it.
- Each reason can be switched off in Settings **(call)**, and the mark as a whole.

### Escalation

`left` is the time to zero, `lead` the reason's lead. `u = clamp(1 − left/lead)^1.7`, `o = clamp(−left / 3 min)`.

| | at `u = 0` | at `u = 1` | at `o = 1` |
|---|---|---|---|
| size, pt | 12 | 32 | 50 |
| density (opacity) | 0.26 | 0.76 | 0.96 |
| one breath, s | 4.2 | 1.4 | 0.95 |
| swell of a breath | 7 % | 19 % | 29 % |

The breath is `0.5 − 0.5·cos` of its phase; past zero it blends into a double beat. The colour is the session's
calendar colour, green for a break that is ending, orange for a work block, and everything turns to orange with `o`.
The phase is accumulated, so a change of pace never makes the mark jump.

### Looks

- **Glass bead**: a disc of frosted glass with a faint rim and a glow that follows the breath.
- **Sonar**: a small solid dot that sends out rings; one ring at first, two from `u > 0.35`, three from `u > 0.8`.
- **Smudge**: blur and colour that fade out on a bell curve over a patch 4.6 times the size, with no edge.

The blur is the system's behind-window material (`NSVisualEffectView`), masked to the look's shape. Its strength is the
system's and cannot be varied with public API: on the Mac the breath shows in size, density and glow, where the
mockup also changed the blur radius. **(call)**

### Hover, click, drag

- Hover: the breath eases to its middle and holds; the card opens from the mark (0.34 s, ease-out) with the time, the
  title and a line of what it is. It closes faster than it opens (0.18 s).
- Click: `start(uid)` for a session, `break` for a work block, `start(uid)` of the session on the stopwatch for a
  break. Before zero as well as after.
- Drag (setting, on by default): the mark can be picked up and put elsewhere; a press that moved is not a click. The
  place holds for that reminder. Off: it cannot be picked up.
- Snooze (setting, off by default; 5, 10 or 15 minutes): when on, the card has a Later button. The reason is silent
  for that long and comes back as loud as the time then asks. **(call: the lengths)**

### Place and Fidget

- A reminder appears at a random place of the screen the pointer is on, inside its visible area, at least 60 pt from
  its edges and 200 pt from the pointer. **(call)**
- Fidget (setting, on by default): every 30–60 s the mark crouches (0.14 s), flies along an arc bent by 30 % of the
  distance (0.52–1.1 s by distance, ease-in-out) with a comet tail and a dotted line of the whole path, and lands
  with a small bounce (0.26 s). The hop goes at least 220 pt. It never hops while hovered or dragged.
- Tiny countdown under the mark (setting): in the last 2 minutes (default), never, or always.
- With the system's Reduce Motion: no breath, no flight; the mark moves at once and only its size, density and
  colour change. "Keep the face still" is the timer's and does not still the mark. **(call)**

## Approaches

1. **A state of the floating timer.** The timer already floats and reacts to hover. Rejected: the timer clings to a
   side, shows only while something is timed, and the mark must wander the whole screen with nothing timed.
2. **One transparent window over the whole screen**, the mark drawn inside it. The path of a hop is easy; but the
   window must pass every click through except on the mark, which borderless SwiftUI windows do unreliably.
3. **A small window of its own for the mark, and a second click-through window over the screen only while it hops**
   to draw the path. Chosen: clicks around the mark never meet a window of ours, and the path still crosses the
   screen.

## How it is built

- **Protocol** (`packages/plan-domain/src/focus`, `FocusKit/Protocol`): a session of the snapshot gains an optional
  `reminder` (minutes, or `"off"`), copied from the event. Types, parser, schema, a fixture and the Swift type change
  together.
- **FocusKit/Reminders** (pure, tested): the reasons due at a moment and the one shown (`ReminderBoard`), the
  escalation numbers (`MarkPulse`), a random place (`MarkPlace`), a hop's arc and timing (`HopPath`), a session's
  start as a moment (`MinskDay.moment`).
- **Mac/ReminderMark**: `MarkPanelController` (the two windows, the pointer, the drag, the hops), `MarkView` and the
  three looks, `MarkCard`, `MarkTrailView`, `BlurDisc` (the masked material).
- **Settings**: a "Reminder mark" section; the values live in `AppSettings`.
- **Rules**: `docs/specs/desktop-app.md` gains the rules of the mark, each pinned to a FocusKit test.
- Strings in `Localizable.xcstrings` in ru, en and es.

## Left to the builder

The exact materials, the card's layout, the picture of each look within the numbers above, and how the pointer is
followed (a tracking area or a poll).
