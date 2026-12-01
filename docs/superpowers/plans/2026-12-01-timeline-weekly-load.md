# The Weekly Load Row Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A row under the Timeline's axis shows the study hours of every week against the weekly budget, and follows the draft.

**Architecture:** A pure function in `plan-domain/insights` pairs the weekly hours of the plan with those of the draft's plan. The chart draws them in one more grid row that stays under the axis; the page hands it the weeks and the budget.

**Tech Stack:** TypeScript 7 strict, React 19, Vitest, Storybook stories run in `apps/stand`, Paraglide (ru, en, es).

**Spec:** `docs/superpowers/specs/2026-12-01-whole-course-editing-design.md`, Phase 3.

## Global Constraints

- The hours are `weeklyHours` of the whole plan: all-day, repeating and free events do not count, hidden calendars do.
- The budget is `plan.meta.weeklyBudgetHours` of the draft's plan.
- A week over the budget is drawn in the `today` colour, as the plan map does.
- Every UI string in `packages/i18n/messages/{ru,en,es}.json`; `pnpm run check:i18n` after.
- Stage by explicit source paths; nothing under `packages/plan-data/data/` is committed.

## Review Focus

- A week the draft empties: it stays in the row with 0 hours and the tick of what it had.
- A week cut by an edge of the drawn days: its cell is clipped, not drawn outside the track.
- A zoom where a week is narrower than its number: the bar and the tooltip only.
- Hours that are not whole (1.5 h sessions): no false "changed" from float sums.
- A chart without `load` (a host that only shows lanes): no row, the lanes as before.

---

### Task 1: the weeks of a plan and its draft

**Files:** Create `packages/plan-domain/src/insights/week-load.ts`, `week-load.test.ts`; modify `insights/index.ts`.

**Interfaces:**
- Produces:

```ts
export interface WeekLoad {
  /** Monday, `YYYY-MM-DD` */
  week: string
  hours: number
  /** The hours before the draft, when the draft changes them */
  was: number | null
}
/** Every week that has study hours in the plan or in its draft, oldest first. */
export function weekLoads(plan: Plan, drafted?: Plan | null): WeekLoad[]
```

- [ ] Failing tests on the fixture plan: without a draft every `was` is null and the hours equal `weeklyHours`; a draft that shifts `certs` by 7 days gives the first changed week `was` = its old hours; a week the draft empties stays with `hours: 0`; a week the draft does not touch has `was: null`.
- [ ] Run red; implement; run green; `pnpm run check`.
- [ ] Commit `feat(plan-domain): pair a plan's weekly hours with its draft's`.

### Task 2: the row on the chart

**Files:** Create `modules/planner/src/widgets/timeline-lanes/ui/TimelineLoad.tsx`; modify `TimelineChart.tsx` (`load?: { weeks: WeekLoad[]; budget: number }`), `TimelineLegend.tsx`, `TimelineChart.stories.tsx`, `pages/timeline/ui/TimelinePage.tsx`, `TimelinePage.stories.tsx`, the three message files.

**Interfaces:**
- Consumes: `weekLoads` (Task 1).
- The row: a names cell (`m.timeline_load()`, the budget under it) and a track cell, both staying under the axis. One `[data-week]` per week with `role="img"` and the label `m.timeline_load_week({ date, hours, budget })`, plus `m.timeline_load_was({ hours })` when changed; `data-over` when over the budget; `[data-was]` tick; the number only when a week is at least 30px wide.
- Messages: `timeline_load` ("Hours a week"), `timeline_load_week` ("Week of {date}: {hours} of {budget}"), `timeline_load_was` ("was {hours}"), `timeline_legend_over` ("over the budget").

- [ ] Failing stories: chart `WeeklyLoad` (a week over the budget has `data-over`, a changed one has a tick and says what it was); chart `NoLoadWithoutIt`; page `LoadFollowsTheDraft` (a move of a course changes the labels of the weeks it leaves and enters).
- [ ] Run red; implement; run green; `pnpm run check`, planner tests, timeline stories in both themes.
- [ ] Commit `feat(planner): show the weekly load under the timeline's axis`.

### Task 3: whole check

- [ ] `pnpm run check && pnpm run test && pnpm run build`; `/timeline` in the running app with writes blocked: the row shows, a move changes it.
- [ ] `help_timeline` (three languages) names the row. Commit `docs(planner): name the weekly load in the timeline help`.
