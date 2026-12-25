# Next up rules

Reviewed: 2026-12-23 at 6c4cbb21. Prefix: NEXT. Why and how: `docs/planner-shape-research.md` (§3). Intent and open
items: `.claude/skills/planner-scheduling/features/calendar-views.md`.

How the app says what comes next in one line: the **Next chip** in the app's bar, the browser tab's title and the
wording they share with the day card. What a session says before it starts is in `docs/specs/session-loop.md`.

## Terms

- **chip**: the one line in the app's bar that says what is on, or what comes next and when.
- **lead**: the chip's words put before a browser tab's title.

## What it says

- **NEXT-order** (holds) The chip says the first of these that holds: what is left of the session the stopwatch
  holds; the hour an open session is planned from when its time has come and nobody started it (never "began N minutes ago"); until when an event that is no session lasts; the
  next thing today; a day away and its last day; the next session on a later day, within three weeks. Past that there
  is no chip.
  Pin: `packages/plan-domain/src/focus/next-up.test.ts` "through a day: the hour, the gym, the gap, the countdown, the start, and the day after"
  Pin: `packages/plan-domain/src/focus/next-up.test.ts` "the stopwatch leads whatever the clock says, and counts on past the planned time"
  Pin: `packages/plan-domain/src/focus/next-up.test.ts` "a day away with nothing on it says until when"
- **NEXT-countdown** (holds) The next thing today is counted down to from 90 minutes before it, and named by its hour
  before that: «Свободно до 16:35» when something of the day is already behind, `16:35` when nothing is. In the
  last minute it says «сейчас».
  Pin: `packages/plan-domain/src/focus/next-up.test.ts` "through a day: the hour, the gym, the gap, the countdown, the start, and the day after"
  Pin: `modules/planner/src/widgets/next-chip/ui/NextChip.stories.tsx` "export const FreeUntil: Story"
- **NEXT-closed** (holds) «На сегодня всё» stands only when every session of the day is done or skipped; with one
  missed, the chip names the next session alone.
  Pin: `packages/plan-domain/src/focus/next-up.test.ts` "a day whose sessions are all answered is closed, and one ahead by more than three weeks is not named"
  Pin: `modules/planner/src/widgets/next-chip/ui/NextChip.stories.tsx` "export const DoneForToday: Story"

## How it behaves

- **NEXT-start** (holds) The chip offers to start a session in the ten minutes before it and while its time is on;
  otherwise a press opens the session's card, or Focus while the stopwatch holds it.
  Pin: `modules/planner/src/widgets/next-chip/ui/NextChip.stories.tsx` "export const SoonOffersToStart: Story"
  Pin: `modules/planner/src/widgets/next-chip/ui/NextChip.stories.tsx` "export const Running: Story"
- **NEXT-quiet** (holds) The chip is never red, keeps one width whatever it says, and is not read out as it changes.
  Pin: `modules/planner/src/widgets/next-chip/ui/NextChip.stories.tsx` "export const StartedAndNotBegun: Story"
  Pin: `modules/planner/src/widgets/next-chip/ui/NextChip.stories.tsx` "export const TheWidthNeverMoves: Story"
  Pin: `modules/planner/src/widgets/next-chip/ui/NextChip.stories.tsx` "export const Default: Story"
  Why: a user of another menu-bar calendar complained that its width jumps with the text; a line that updates by
  itself must not talk (WCAG 2.2.2).
- **NEXT-title** (holds) A browser tab's title leads with the chip's words only while something is on or within 90
  minutes; on Focus the stopwatch leads it instead.
  Pin: `modules/planner/src/widgets/next-chip/lib/next-words.ts` "if (next.kind !== 'timed' && next.kind !== 'started' && next.kind !== 'near') return null"
  Pin: `apps/web/src/shell/NextUp.tsx` "const lead = routeId === '/focus' ? null : nextLead(reading.snapshot, reading.at)"
