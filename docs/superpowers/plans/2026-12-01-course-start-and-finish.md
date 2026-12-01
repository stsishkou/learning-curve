# A Start And A Finish Together Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One draft entry gives a course a start day and a finish day, from the panel or by dragging a start handle on its lane.

**Architecture:** The draft's per-course work moves into one async pure function (`courseChanges`) that runs the deadline step, the shift, then the re-balance from the shifted resume day; the hook only sequences courses. The exact-day move is a domain function beside `laneStartMove`. The start handle is a third `slider` of the lane, shown only where the host can re-balance.

**Tech Stack:** TypeScript 7 strict, React 19, Vitest, Storybook stories run in `apps/stand`, Paraglide (ru, en, es).

**Spec:** `docs/superpowers/specs/2026-12-01-whole-course-editing-design.md`, Phase 2.

## Global Constraints

- A done session never moves. Nothing is stored before Apply.
- A move with a finish-by day may be any number of days (the re-balance lays the sessions out again); a move without one stays in whole weeks.
- A start is never before today; one shift moves at most 364 days.
- Every UI string in `packages/i18n/messages/{ru,en,es}.json`; `pnpm run check:i18n` after.
- Stage by explicit source paths; nothing under `packages/plan-data/data/` is committed.
- Before each commit: `pnpm run check`, the touched project's tests, and the timeline stories (`pnpm -C apps/stand exec vitest run TimelinePage TimelineChart`).

## Review Focus

- A finish-by day earlier than the start the same draft sets: the entry fails with a reason and blocks Apply; nothing is stored.
- A start handle dragged onto or past the course's last day: it stops there.
- Week buttons after an exact-day start (a move that is not a multiple of 7): they still step by 7 and stay within bounds.
- A course with missed sessions given a start and a finish: the missed ones are re-balanced with the rest, none stays in the past.
- A host without re-balance: no start handle, and "Start on" keeps whole weeks.

---

### Task 1: the exact-day move

**Files:** Modify `packages/plan-domain/src/insights/lanes.ts`, `insights/index.ts`; test `insights/lanes.test.ts`.

**Interfaces:**
- Produces: `laneStartDay(lane: CalendarLane, day: string, today: string): number | null` — the days from `lane.openFrom` to `day`, with `day` raised to `today` and the move capped at 364; null when `openFrom` is null.

- [ ] Failing tests (certs resumes `2026-12-02`): `('2027-01-07', '2026-11-25') → 36`; `('2026-11-01', '2026-11-25') → -7`; `('2028-06-01', '2026-11-25') → 364`; a course all done → null.
- [ ] Run, see them fail; implement; run green; `pnpm run check`.
- [ ] Commit `feat(plan-domain): work out the move that starts a course on a day`.

### Task 2: a move and a finish-by in one entry

**Files:** Modify `modules/planner/src/pages/timeline/model/course-steps.ts`, `course-steps.test.ts`, `use-timeline-draft.ts`.

**Interfaces:**
- `mergeEdit` no longer clears one of `move` / `finishBy` when the other is set.
- Produces:

```ts
/** The day of the calendar's first session that is not done; null when none is left. */
export function resumeDay(plan: Plan, calendar: string): string | null
/**
 * Every change of one course: its deadline step and shift, then the re-balance that finishes it by its day, from
 * the day the shift leaves it resuming on (today when it does not move). Throws with the reason when the
 * re-balance leaves sessions without room or the finish is before the start.
 */
export async function courseChanges(
  plan: Plan, calendar: string, edit: CourseEdit, today: string, rebalance: Rebalance | undefined,
): Promise<PlanChange[]>
```

- The reason for a finish before the start is `m.timeline_finish_before_start()` ("The finish is before the start" / «Финиш раньше начала» / "El final es anterior al inicio").

- [ ] Failing tests, with a fake `rebalance` that records its request and answers one move:
  - `mergeEdit({ finishBy: '2027-02-01' }, { move: 7 })` → `{ move: 7, finishBy: '2027-02-01' }`, and the reverse.
  - move 14 + finishBy: the request's `from` is `2026-12-16` (certs resume + 14, today `2026-12-10`), its `deadline` is `finishBy + 1`, and the changes are `[shift with deadlines, events.move]` in that order.
  - finishBy alone: `from` is today, as before.
  - finishBy `2026-12-10` with move 14: rejects with the finish-before-start reason; the fake was not called.
  - unplaced > 0: rejects with `m.reschedule_unplaced`.
  - no `rebalance`: the shift alone.
- [ ] Run red; implement (`changesOf` in the hook becomes a call of `courseChanges`); run green; `pnpm run check`; timeline stories — update the stories that asserted the old exclusion, if any.
- [ ] Commit `feat(planner): give a course a start and a finish in one draft`.

### Task 3: the start handle and the panel

**Files:** Modify `widgets/timeline-lanes/model/editing.ts` (`onStart?: (calendar: string, day: string) => void`), `ui/LaneHandles.tsx` (`StartHandle`), `ui/LaneRow.tsx`, `ui/TimelineChart.stories.tsx`; `pages/timeline/ui/TimelinePage.tsx`, `CoursePanel.tsx`, `TimelinePage.stories.tsx`; the three message files.

**Interfaces:**
- Consumes: `laneStartDay` (Task 1), `courseChanges` (Task 2).
- `StartHandle`: a `slider` at `lane.openFrom`, its hit area to the left of the day so it never covers the finish handle; step 1 day; from today to the lane's last day; commits `onStart(day)`. Tooltip: `m.timeline_start_day({ day })` · `m.timeline_finish_stays({ day: last })` · `m.timeline_sessions({ count })`. Label `m.timeline_start({ name })`.
- Page: `onStart(calendar, day)` (only with `rebalance`) sets `{ move: laneStartDay(stored lane, day, today), finishBy: edit.finishBy ?? the drafted lane's last day }`. `startOn` from the panel uses `laneStartDay` when the entry has a finish-by day, `laneStartMove` otherwise.
- Panel: the Finish by field's `min` is the drafted resume day; the move line says days (`m.timeline_delta_days`) when the move is not whole weeks.
- Messages: `timeline_start` ("Start of {name}"), `timeline_start_day` ("Start {day}"), `timeline_finish_stays` ("finish stays {day}"), `timeline_legend`-free.

- [ ] Failing stories:
  - chart `StartByKeys`: focus the start slider of LLM, ArrowRight ×3, Enter → `onStart('hfllm', resume + 3 days)`; `StartTipSaysTheFinishStays` on a drag; `NoStartHandleWithoutIt`: no `onStart` → no such slider.
  - page `StartAndFinishTogether`: select LLM, pick a finish-by day, then Start on a day 10 days later → the solver was asked with `from` that day; Apply stores `[shift days 10, events.move]`.
  - page `StartHandleKeepsTheFinish`: keys on the start slider → the solver is asked to finish by the lane's last day.
- [ ] Run red; implement; run green; `pnpm run check`, `check:i18n`, planner tests, stories.
- [ ] Commit `feat(planner): drag a course's start and keep its finish`.

### Task 4: whole check

- [ ] `pnpm run check && pnpm run test && pnpm run build`; the timeline, chart and reschedule stories in both themes.
- [ ] `/timeline` in the running app with writes blocked: a start handle drag shows a re-balanced draft; Start on + Finish by give both dates in the panel.
- [ ] Help text (`help_timeline`, three languages) names the start handle. Commit `docs(planner): name the start handle in the timeline help`.
