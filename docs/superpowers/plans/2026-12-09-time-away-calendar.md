# One calendar for time away — implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** «Личное» becomes the plan's undeletable, always-drawn calendar of time away, holding every day set apart,
with planner-only switches, export and import that follow busy/free plus a category, days away in Focus and the Mac
app, and per-course pauses as a course setting.

**Architecture:** Rules in `@lc/plan-domain` core (`kinds.ts`, `days.ts`, `edits.ts`, `changes.ts`, a new
`away.ts`); every edit a `PlanChange`; the planner draws from the plan it is given; sync and the feed in
`plan-domain/sync` and `ics`; the focus snapshot gains days away and the Swift client decodes them.

**Tech Stack:** TypeScript 7 (strict, no `as`/`!`/`any`), Vitest, React 19, Paraglide, Storybook, Swift 6 / SwiftUI.

**Spec:** `docs/superpowers/specs/2026-12-09-time-away-calendar-design.md` (research:
`docs/time-away-calendar-research.md` §5–§7).

## Global Constraints

- The system calendar's id is `PERSONAL_CALENDAR` (`'personal'`); it is never removed, hidden or filtered out.
- A day entry for every calendar is drawn as the all-day event `away-<entryId>@learning-curve` of «Личное».
- Defaults by kind (research §6.2): holiday, off, sick, vacation — block, count as a day off on a weekday, study off;
  busy whole day — blocks, day off off, study off; label (`note`) — blocks nothing.
- Never write out of office (`oof`); outward only busy/free, a category, and private app properties.
- Plan content stays Russian; UI strings in ru, en, es; Mac strings in `Localizable.xcstrings` (ru, en, es).
- Each stage: `pnpm run fmt && pnpm run check && pnpm run test`; UI stages also `pnpm run build` and a look on a dev
  server at `HOST=127.0.0.1 PORT=3241` with a scratch `PLAN_DATA_DIR`.

## Review Focus

1. The owner's old edits that hide or remove «Личное» — the calendar and its events (the gym) come back, no crash.
2. A day entry that repeats or spans days — one event with the right exclusive end and `RRULE`, and back to the same
   entry when patched from the card or a calendar app.
3. A session dragged onto a day away whose item allows study — no warning, no block; the budget still follows the
   day-off switch alone.
4. The new event form with «Личное» first in the list — a new event still defaults to the first shown course calendar.
5. A Mac app or a planner older than the new snapshot field — decodes without it.

---

## Stage 2 — «Личное» is the system calendar

### Task 2.1: the flag, the guards and applyEdits

**Files:** Modify `packages/plan-domain/src/core/kinds.ts`, `types.ts` (`PlanCalendar.system?: true`), `edits.ts`
(`applyEdits`, `hiddenCalendarIds`), `changes.ts` (`calendar.remove`, `calendar.hide`, `label.hide`); test
`packages/plan-domain/src/core/changes.test.ts`.

**Interfaces:** Produces `isSystemCalendar(id: string): boolean`, `SYSTEM_CALENDAR: PlanCalendar` (the default
«Личное», colour `#C2456E`, used only when a plan lacks one).

- [ ] Failing tests: "«Личное» cannot be removed" (`calendar.remove personal` throws `PlanChangeError` naming it the
  calendar of time away); "«Личное» cannot be hidden" (`calendar.hide personal true` throws); "hiding a label skips
  «Личное»"; "an old edit that hid or removed «Личное» is ignored" (`applyEdits` with `hidden: ['personal']` and
  `removed.calendars.personal` keeps the calendar shown, `system: true`, and its events); "a plan without «Личное» gets
  it"; "«Личное» may be renamed and recoloured" (`calendar.save`).
- [ ] Implement; `applyEdits` lists «Личное» first.
- [ ] `pnpm exec vitest run packages/plan-domain` passes; commit `feat(plan-domain): «Личное» is the system calendar`.

### Task 2.2: the protocol

**Files:** `packages/plan-domain/src/protocol/schema.ts` (calendar `system`), `guide.ts` (rule: the system calendar of
time away, cannot be removed or hidden, nothing in it is study); `pnpm run test` keeps them in step.

### Task 2.3: the planner

**Files:** `modules/planner/src/features/manage-calendars/ui/CalendarsDialog.tsx` (a lock in place of hide and remove
for the system calendar, no drag handle), `features/filter-calendars/model/use-hidden-calendars.ts` and its readers
(the system calendar never filtered), `pages/planner/model/use-event-draft.ts` (default calendar: first shown that is
not the system one), `features/edit-event/ui/EventForm.tsx` (the Busy preset and the "Busy, not study" type pick
«Личное»); stories in `CalendarsDialog.stories.tsx`; i18n `calendar_system_locked`.

- [ ] Story "The system calendar is locked"; check in the browser; commit `feat(planner): lock «Личное»…`.
- [ ] Grow `time-off.md` (Now, Open item 1 closed) and `event-shapes.md`; `check-skill.mjs`.

## Stage 3 — the layer

### Task 3.1: days away in the domain

**Files:** create `packages/plan-domain/src/core/away.ts` (+ test); export from `core/index.ts`.

**Interfaces:** Produces `interface AwayDay { day: string; name: string; kind: AwayKind; blocks: boolean }`,
`type AwayKind = DayKind | 'busy'`, `awayDays(plan: Plan, from: string, to: string): Map<string, AwayDay[]>` — the
items of «Личное» time away per day: entries for every calendar and busy all-day events of «Личное», plus a busy
all-day event of any calendar (it blocks).

- [ ] Tests: an entry over three days; a repeat; a label (`blocks: false`); a busy all-day event in «Личное» named by
  its title, kind `busy`.

### Task 3.2: the grids

**Files:** `widgets/week-grid/ui/WeekGrid.tsx` (tint of «Личное»'s colour on a day away, column and header),
`widgets/month-grid/ui/MonthGrid.tsx` (cell tint), `widgets/year-grid/ui/YearGrid.tsx` and
`widgets/plan-map/ui/PlanMap.tsx` (day tint), `widgets/timeline-lanes` (a band across every lane); stories for each.

- [ ] Stories: "Days away are tinted whatever is shown" in week, month, year, plan map and timeline; browser look;
  commit `feat(planner): draw time away as a layer in every view`.

## Stage 4 — time away moves into «Личное»

### Task 4.1: entries shown as events of «Личное»

**Files:** `core/days.ts` (`awayUid(id)`, `entryOfUid(uid)`, `entryEvent(entry): PlanEvent`), `edits.ts`
(`applyEdits` adds the events, `PlanEvent.away?: AwayKind` in `types.ts`), `changes.ts` (`event.patch` and
`event.remove` on an away uid become `day.save`/`day.remove`; `event.detach`, `event.split`, `session.continue` refuse
it), content `packages/plan-content/src/schedule.ts` (`meta.days` with the four holidays named).

- [ ] Tests: "a day set apart is an all-day event of «Личное»" (title = name or the kind's Russian name, start
  `from`T00:00, end the day after `to` T00:00, `RRULE` `FREQ=WEEKLY;INTERVAL=n;UNTIL=…` for a repeat,
  availability `free` for a label); "a pause of one course is not drawn as time away"; "patching the event saves the
  entry"; "removing the event removes the entry"; "the content's holidays are named"; "edits stored before keep their
  days" (an old `edits.days` with an entry and with `null` for a content holiday).
- [ ] Planner: away events are not drawn again as chips where the layer names the day.
- [ ] Protocol: `PlanEvent.away` in the schema; the guide says how days away look in `get_plan` and to change them
  with `day.save`/`day.remove`.

### Task 4.2: time away elsewhere is offered a move

**Files:** `core/away.ts` (`awayElsewhere(plan): PlanEvent[]` — busy all-day or `personal` events outside «Личное»
that do not repeat), planner notice in `pages/planner/ui` (a bar like `SickBar`: "N events of time away are in other
calendars — Move to «Личное»"), stories.

## Stage 5 — the switches

### Task 5.1: the rules

**Files:** `core/away.ts` (`AWAY_DEFAULTS`, `switchesOf(plan, event): { dayOff: boolean; study: boolean }`),
`days.ts` (`DayEntry.dayOff?`, `study?`), `types.ts` (`PlanEvent.dayOff?`, `study?`, `PlanMeta.away?`), `edits.ts`
(`PlanEdits.away`, `meta.holidays` = days of blocking items), `blocked-days.ts` (an item with study allowed does not
block), `weekly-hours.ts` (`weekBudget` reads `budgetDaysOff(plan)`), `changes.ts` (`plan.away { kind, dayOff?, study? }`,
`event.patch` takes `dayOff`/`study` on time away), `history.ts`, `describe-step.ts`; protocol files.

- [ ] Tests: the table of defaults; an override on an entry; a kind default changed; a busy whole day switched to a
  day off lowers the budget; study allowed unblocks the day and keeps the budget as the day-off switch says; RB-budget
  in `docs/specs/rebalance-room.md` updated first.

### Task 5.2: the planner

**Files:** `features/plan-settings/ui/SettingsDialog.tsx` (a "Time away" section: per kind two switches),
`DaysOffDialog.tsx` (the two switches on an entry), `features/edit-event/ui/EventDialog.tsx` (the two switches on a
busy all-day event of «Личное»); stories.

## Stage 6 — export

**Files:** `packages/plan-domain/src/ics/ics.ts` (`CATEGORIES:<kind name>`, `X-LC-AWAY`, `X-LC-DAY-OFF`, `X-LC-STUDY`
on time away), `sync/calendar-sync.ts` (`SyncEvent` gains `category` and `private` switches), `sync/google-sync.ts`
(`extendedProperties.private.lcAway/lcDayOff/lcStudy`), `sync/outlook-sync.ts` (`categories`, `showAs` busy/free only,
a single-value extended property for the switches); tests in each `*.test.ts`. Read back: the category and switches
coming back from a giant equal to defaults are not stored as overrides.

## Stage 7 — import

**Files:** `core/away-import.ts` (`awayOffers(blocks)`: whole-day busy blocks of the connected calendar as offers;
`parseAwayIcs(text)`: all-day events of an `.ics` file with kind from `X-LC-AWAY` or `CATEGORIES`, else `off`; the
switches at defaults), planner: "Keep as time away" on a whole-day busy block of the person's calendar in the week,
an "Import days away" dialog from Days off (file picker, list with kind and the two switches per row, Store).

## Stage 8 — Focus and the Mac app

**Files:** `packages/plan-domain/src/focus/snapshot.ts` (`away: { day, name, kind }[]` for the days the snapshot
covers), `schema.ts`, `fixtures/*.json`; `FocusKit/Sources/FocusKit/Protocol/AwayDay.swift`, `FocusSnapshot.swift`
(optional), `Mac/Today/DayStrip.swift` and `TodayView.swift` (a day away marked and named);
`docs/specs/desktop-app.md` rule `MAC-days-away`; `swift-test`, `xcode-build`.

## Stage 9 — Pause course

**Files:** `core/types.ts` (`PlanCalendar.pauses?: { from: string; to: string }[]`), `edits.ts` (`PlanEdits.pauses`;
old entries with `calendars` read as pauses), `changes.ts` (`calendar.pause { id, pauses }`; `day.save` refuses
`calendars`), `days.ts` (`daysOffFor` reads the course's pauses), protocol files; planner: "Pause course" in the
course's row of the Calendars dialog, Days off loses its calendar picker; stories.
