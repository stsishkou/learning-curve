# Whole-Day Events Implementation Plan (time off, stage 1)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Events that last all day, several days or across midnight, an all-day "Count as busy time" that blocks
study without touching the budget, and a time field that is quick to use.

**Architecture:** An all-day event keeps `start` at 00:00 of its first day and ends at 00:00 after its last;
`occurrences` reads that span (and the old `end == start` form as one day), and one helper, `blockedDays`, joins
`meta.holidays` with the days of busy all-day events for every scheduling reader. The design's "normalised on read"
is `allDaySpan`: every reader of an all-day event's days goes through it, and no stored event is rewritten, so the
owner's `plan.json` and `edits.json` do not change and the sync sees no difference. The event form gets an All day
switch and date ranges; a new `TimeField` in `@lc/ui` replaces the native time inputs; the grids draw an event on
every day it touches.

**Tech Stack:** TypeScript (strict), React 19, Tailwind 4, Paraglide (ru/en/es), Vitest, Storybook play tests.

**Spec:** `docs/superpowers/specs/2026-11-29-time-off-design.md`, sections B and G ("Building it", stage 1).

## Global Constraints

- All-day event: `start` = `YYYY-MM-DDT00:00` of its first day, `end` = `T00:00` of the day after its last
  (exclusive). An existing all-day event with `end == start` (milestones, deadlines) reads as that one day.
- "An event blocks study on a day when it is `allDay`, `availability: 'busy'` and covers that day." It does not lower
  the budget and does not keep the streak. A timed event keeps today's rules.
- Timed form: From [date] [time] → To [date] [time]. "The end date starts equal to the start date and follows it when
  the start moves; an end before the start is the only error. 22:00 → 01:00 the next day is valid."
- All-day form: From [date] → To [date], both inclusive. "00:00–00:00" can no longer be typed.
- All-day events show **Count as busy time**, on by default: the existing free/busy choice, for new events only (as
  today, an edit does not change availability).
- Time field: "typing works (`21` is 21:00, `930` is 9:30, `9:30`, `0930`); with the list closed ↑/↓ step 15 minutes,
  with it open they move in the list, as a combobox does; the list opens at the current value in 15-minute steps, and
  the end's list shows each choice's duration ("10:30 · 1 h"); it is a labelled combobox for screen readers and a
  44 px target on a phone."
- `@lc/ui` imports no `@lc/*`: text it shows (durations) is passed in.
- Wall-clock times through the `@lc/plan-domain` date helpers, never `new Date(localString)`.
- `event.add`'s JSON Schema, the guide and `parseChange` change together (`schema.test.ts` fails on drift).
- Every string in ru, en and es; `pnpm run check:i18n`. No `any`, `as`, `!`; comments only for why.

## Review Focus

1. Editing a deadline (`end == start`) without touching its day must not rewrite its end — the form keeps the end form
   an all-day event came with when its range is one day (T4 `EditingADeadlineKeepsItsEnd`).
2. Moving the start date after setting the end date by hand keeps the length; the end never lands before the start
   (T4 `TheEndDateFollowsTheStart`).
3. Typing nonsense (`25`, `abc`) and leaving the field restores the last valid time; nothing invalid is saved (T3
   `InvalidTypingReverts`).
4. Escape with the time list open closes the list, not the dialog (T3 `EscapeClosesTheListFirst`).
5. A busy all-day event in a hidden calendar still blocks study: hiding is a view, not a schedule (T2
   `a hidden calendar's busy all-day event still blocks`).

---

### Task 1: The model — spans, overnight, `allDay` on new events

**Files:**

- Modify: `packages/plan-domain/src/core/occurrences.ts` (all-day branch of `occurrences`, new `daysOf`)
- Modify: `packages/plan-domain/src/core/changes.ts` (`NewEvent`, `parseNewEvent`)
- Modify: `packages/plan-domain/src/core/edits.ts` (reader of added events, ~200–230: keep `allDay`)
- Modify: `packages/plan-domain/src/ics/ics.ts:109-111`, `packages/plan-domain/src/sync/calendar-sync.ts:40-41`
- Modify: `packages/plan-domain/src/protocol/schema.ts` (the new event's properties), `protocol/guide.ts` (one line)
- Test: `packages/plan-domain/src/core/changes.test.ts`, `sync/calendar-sync.test.ts`, create `ics/ics.test.ts`

**Interfaces:**

- Produces: `allDaySpan(event: { start: string; end: string }): { s: number; e: number }` — wall-clock ms,
  `s` = 00:00 of the first day, `e` = `max(startOfDay(end), s + DAY)`; exported from `core/occurrences.ts` and the
  package root.
- Produces: `daysOf(span: { s: number; e: number }): number[]` — 00:00 of every day the span touches (`s` to `e - 1`),
  same file, exported.
- Produces: `NewEvent.allDay?: boolean | undefined`; `occurrences` gives an all-day occurrence `s`/`e` = its span.

- [ ] **Step 1: Write the failing tests**

In `changes.test.ts`, a `describe('all-day, multi-day and overnight events')` using the file's `apply`, `planOf`,
`session`:

```ts
const trip = { ...session(), title: 'Поездка', allDay: true, start: '2026-12-01T00:00', end: '2026-12-04T00:00' }
const week = (plan: Plan) => occurrences(plan, parseLocal('2026-11-30T00:00'), parseLocal('2026-12-07T00:00'), new Set())

test('a three-day all-day event covers its three days', () => {
  const o = week(planOf(apply([{ type: 'event.add', event: trip }]))).find((x) => x.title === 'Поездка')
  expect(o && daysOf(o).map(ymd)).toEqual(['2026-12-01', '2026-12-02', '2026-12-03'])
})
test('an all-day event whose end equals its start is that one day', () => {
  expect(daysOf(allDaySpan({ start: '2026-12-25T00:00', end: '2026-12-25T00:00' })).map(ymd)).toEqual(['2026-12-25'])
})
test('an all-day event starts and ends at 00:00, after its start', () => {
  expect(() => parseChange({ type: 'event.add', event: { ...trip, start: '2026-12-01T09:00' } })).toThrow(
    'an all-day event starts at 00:00 of its first day and ends at 00:00 after its last',
  )
  expect(() => parseChange({ type: 'event.add', event: { ...trip, end: '2026-12-01T00:00' } })).toThrow(
    'an all-day event starts at 00:00 of its first day and ends at 00:00 after its last',
  )
})
test('an overnight event is valid and touches both days', () => {
  const late = { ...session(), title: 'Ночной деплой', start: '2026-12-01T22:00', end: '2026-12-02T01:00' }
  const o = week(planOf(apply([{ type: 'event.add', event: late }]))).find((x) => x.title === 'Ночной деплой')
  expect(o && daysOf(o).map(ymd)).toEqual(['2026-12-01', '2026-12-02'])
})
test('an all-day event survives a trip through the edits file', () => {
  const edits = apply([{ type: 'event.add', event: trip }])
  expect(parseEdits(JSON.parse(JSON.stringify(edits))).added.at(-1)?.allDay).toBe(true)
})
```

In `calendar-sync.test.ts`: `writtenOf` of a three-day all-day event gives `start: '2026-12-01'`,
`end: '2026-12-04'`; of a deadline with `end == start`, `end` is the next day.

In a new `ics/ics.test.ts`: `buildICS` of the three-day event contains `DTSTART;VALUE=DATE:20261201` and
`DTEND;VALUE=DATE:20261204`; of a one-day deadline (`end == start`) `DTEND;VALUE=DATE:` the next day.

- [ ] **Step 2: Run them and see them fail**

Run: `cd packages/plan-domain && pnpm exec vitest run src/core/changes.test.ts src/sync/calendar-sync.test.ts src/ics`
Expected: FAIL — `daysOf`/`allDaySpan` missing, `allDay` dropped, one-day ends.

- [ ] **Step 3: Implement**
  - `occurrences`: a non-repeating all-day event yields its `allDaySpan` when it overlaps `[from, to)`; a repeating
    all-day event repeats that span's length.
  - `parseNewEvent`: `allDay` must be `true`, `false` or absent; when `true`, start and end end with `T00:00` and
    `end > start`, else fail with `"${title}": an all-day event starts at 00:00 of its first day and ends at 00:00 after
    its last`. A milestone keeps its own rule.
  - The added-events reader keeps `allDay: true`.
  - `buildICS` and `writtenOf` take the end date from `allDaySpan`.
  - `schema.ts`: `allDay` (boolean) on a new event, described "All day: start at 00:00 of the first day, end at 00:00
    after the last. A busy all-day event means no study on those days; it does not lower the weekly budget."
    `guide.ts`: the same sentence where new events are described.

- [ ] **Step 4: Run the domain tests**

Run: `cd packages/plan-domain && pnpm exec vitest run`
Expected: all pass, `schema.test.ts` included.

- [ ] **Step 5: Commit** — `feat(plan-domain): all-day events that span days, and overnight events`

---

### Task 2: Busy all-day events block study

**Files:**

- Create: `packages/plan-domain/src/core/blocked-days.ts`
- Modify: `core/free-slot.ts:38`, `insights/replan.ts:95`, `insights/reviews.ts:77`, `core/course-plan.ts:187-190`,
  `rebalance/room.ts:93`, `rebalance/request.ts:119` (read `blockedDays` instead of `meta.holidays`)
- Modify: `core/occurrences.ts` (`overlapping` lists busy all-day occurrences too), `core/index.ts` (export)
- Test: `core/free-slot.test.ts`, `core/rules.test.ts`, `rebalance/request.test.ts`, create `core/blocked-days.test.ts`

**Interfaces:**

- Consumes: `allDaySpan`, `daysOf` (Task 1).
- Produces: `blockedDays(plan: Plan): ReadonlySet<string>` — `meta.holidays` plus every `YYYY-MM-DD` covered by a busy
  all-day occurrence in any calendar (hidden ones too), repeats expanded over the plan's range.

- [ ] **Step 1: Write the failing tests**
  - `blocked-days.test.ts`: `blocked days hold the holidays and the days of busy all-day events` — the fixture plus a
    busy all-day event 1–3 Dec gives `meta.holidays` ∪ {`2026-12-01`, `2026-12-02`, `2026-12-03`}; the same event
    `availability: 'free'` adds nothing.
  - `blocked-days.test.ts`: `a hidden calendar's busy all-day event still blocks` — `blockedDays` takes no hidden set,
    and the result for an event in a calendar listed in `edits.hidden` still contains its days.
  - `free-slot.test.ts`: `the next free slot skips a day a busy all-day event covers` — with a busy all-day event on
    the first weekday tried, `nextFreeSlot` returns a slot on the next weekday.
  - `rules.test.ts`: `a session placed on a busy all-day day warns of the overlap` — the warning is
    `{ rule: 'overlap', other: <the all-day event> }`.
  - `request.test.ts`: the pace count of study days between two dates drops by the weekdays of a busy all-day event.
  - `free-slot.test.ts` or `rules.test.ts`: `studyHoursOn` / the weekly hours are unchanged by a busy all-day event.

- [ ] **Step 2: Run them and see them fail**

Run: `cd packages/plan-domain && pnpm exec vitest run src/core src/rebalance`
Expected: the new tests FAIL.

- [ ] **Step 3: Implement `blockedDays` and switch the six readers; let `overlapping` include busy all-day
      occurrences** (free ones stay out; `countsToBudget` is unchanged; its doc comment says what blocks now). The
      `holiday` warning in `core/rules.ts` keeps reading `meta.holidays`: a session on a busy all-day day already
      warns through `overlapping`, naming the event, and a second warning for the same day would repeat it.

- [ ] **Step 4: Run the domain tests** — `cd packages/plan-domain && pnpm exec vitest run`, all pass.

- [ ] **Step 5: Commit** — `feat(plan-domain): a busy all-day event keeps study off its days`

---

### Task 3: `TimeField` in `@lc/ui`

**Files:**

- Create: `packages/ui/src/time-field.tsx`, `packages/ui/src/time-field.stories.tsx`
- Modify: `packages/ui/src/index.ts` (export)

**Interfaces:**

- Produces:

```ts
export function parseTime(text: string): string | null // 'HH:MM' or null
export function TimeField(props: {
  value: string // 'HH:MM'
  onChange: (value: string) => void
  label: string // the accessible name
  /** Text after each choice in the list, e.g. its duration from the start; nothing when it returns undefined */
  hint?: ((time: string) => string | undefined) | undefined
  id?: string | undefined
  className?: string | undefined
}): JSX.Element
```

- `parseTime`: `21` → `21:00`, `7` → `07:00`, `930` → `09:30`, `0930` → `09:30`, `9:30` → `09:30`, `21.15` →
  `21:15`; `24`, `25`, `1260`, `abc`, `''` → null. Minutes need not be a multiple of 15.
- The input is `role="combobox"` with `aria-expanded`, `aria-controls` its listbox and `aria-activedescendant` the
  active option; options every 15 minutes, 00:00–23:45; opening scrolls the list to the current value (or the nearest
  step after it). Enter or a click chooses; Escape closes the open list and stops there (`preventDefault` +
  `stopPropagation`, so a dialog stays open); blur commits typed text when `parseTime` reads it, else restores
  `value`. Below `md`, at least 44 px tall.

- [ ] **Step 1: Write the failing stories** (`title: 'UI/TimeField'`, a controlled wrapper that shows the value):
  - `ParsesWhatIsTyped`: type `930`, Tab → value `09:30`; type `21`, Tab → `21:00`; type `9:30` → `09:30`.
  - `InvalidTypingReverts`: from `10:00`, type `25`, Tab → `10:00`; type `abc`, Tab → `10:00`.
  - `ArrowsStepAQuarter`: list closed, from `10:00`: ArrowDown → `10:15`, ArrowUp twice → `09:45`.
  - `TheListOpensAtTheValue`: from `14:30`, open (Alt+ArrowDown or a click) → the active option is `14:30` and in
    view; ArrowDown moves the active option to `14:45` without changing the value; Enter → value `14:45`, list closed.
  - `HintsFollowEachChoice`: with `hint={(t) => (t === '10:30' ? '1 h' : undefined)}`, the `10:30` option reads
    `10:30 · 1 h`.
  - `EscapeClosesTheListFirst`: inside an open `<dialog>` (showModal), open the list, Escape → list closed, dialog
    still open; Escape again → dialog closed.
  - `Phone` (`mobile2`): the input's `offsetHeight` ≥ 44.

- [ ] **Step 2: Run them and see them fail**

Run: `cd apps/stand && pnpm exec vitest run --project stories ../../packages/ui/src/time-field.stories.tsx`
Expected: FAIL (no component).

- [ ] **Step 3: Implement `parseTime` and `TimeField`** in the kit's look (`INPUT` from `field.ts`), the list in a
      popover-like panel under the input.

- [ ] **Step 4: Run the stories, light and dark** (`VITE_STAND_THEME=dark`) — all pass.

- [ ] **Step 5: Commit** — `feat(ui): a time field that reads typed times and lists quarters`

---

### Task 4: The event form — All day, ranges, overnight, Count as busy time

**Files:**

- Modify: `modules/planner/src/features/edit-event/ui/EventForm.tsx`, `EventDialog.tsx:498-526`
- Modify: `modules/planner/src/pages/planner/ui/PlannerPage.tsx` (no grid draft block for an all-day draft)
- Modify: `packages/i18n/messages/{ru,en,es}.json`
- Test: `modules/planner/src/features/edit-event/ui/EventDialog.stories.tsx`

**Interfaces:**

- Consumes: `TimeField` (Task 3); `NewEvent.allDay`, `allDaySpan` (Task 1).
- `EventFormValues` gains `allDay: boolean`. The new-event path sends `{ type: 'event.add', event: values }` with
  `allDay`; the edit path still drops `availability` and now also `allDay` from the patch.

**Behaviour:**

- An **All day** switch (`role="switch"` checkbox) for new events only; an edited event keeps its kind.
- Timed: Start [date] [TimeField] · End [date] [TimeField]; the end's `hint` is the duration from the start
  (`fmtHours`, only when the end is after the start). All day: Start [date] · End [date].
- Moving the start date moves the end date by the same number of days. Switching All day on keeps the dates.
- Values: timed `start = ${date}T${from}`, `end = ${endDate}T${to}`; all day `start = ${date}T00:00`, `end` = 00:00
  of the day after `endDate` — except a one-day range on an event whose `end == start` keeps `end == start`.
- The only date/time error is `m.error_time_order()`, when the end is not after the start (all day: end date before
  start date).
- All-day new events show `m.field_count_busy()` with `m.field_count_busy_hint()`, checked = `busy`; timed new
  events keep `m.field_free_time()`. Switching All day on sets busy.
- The overlap note stays for timed events and uses the full start and end.

**Messages** (en · ru · es):

| key | en | ru | es |
| --- | --- | --- | --- |
| `field_all_day` | All day | Весь день | Todo el día |
| `field_count_busy` | Count as busy time | Считать занятым временем | Contar como tiempo ocupado |
| `field_count_busy_hint` | No study on these days; the weekly budget stays the same | В эти дни учёбы нет; недельный бюджет не меняется | Sin estudio esos días; el presupuesto semanal no cambia |
| `field_start_date` | Start date | Дата начала | Fecha de inicio |
| `field_start_time` | Start time | Время начала | Hora de inicio |
| `field_end_date` | End date | Дата окончания | Fecha de fin |
| `field_end_time` | End time | Время окончания | Hora de fin |

- [ ] **Step 1: Write the failing stories** (new events start from the existing `NewEvent` draft, 2026-12-04
      15:00–16:00, calendar `pypy`):
  - `AllDayShowsDates`: switch All day on → no time fields; Start date `2026-12-04`, End date `2026-12-04`; Count as
    busy time checked.
  - `AMultiDayEventSaves`: title "Поездка", All day, End date `2026-12-06`, Save → `onChange` with
    `{ type: 'event.add', event: expect.objectContaining({ allDay: true, start: '2026-12-04T00:00', end: '2026-12-07T00:00', availability: 'busy' }) }`.
  - `AnOvernightEventSaves`: Start time `22:00`, End date `2026-12-05`, End time `01:00`, Save → `start:
    '2026-12-04T22:00'`, `end: '2026-12-05T01:00'`.
  - `AnEndBeforeTheStartIsTheOnlyError`: End time `14:00` on the same day → the alert reads `m.error_time_order()`
    and `onChange` is not called.
  - `TheEndDateFollowsTheStart`: End date `2026-12-05`, then Start date `2026-12-07` → End date `2026-12-08`.
  - `EditingADeadlineKeepsItsEnd`: edit an all-day milestone (`end == start`), change only the title, Save → the
    patch's `end` equals the event's `start`.
  - `EditingAMultiDayEventShowsItsRange`: an all-day event 1–3 Dec (end `2026-12-04T00:00`) opens with Start date
    `2026-12-01`, End date `2026-12-03`.
  - `PhoneTargets` (`mobile2`): the switch's label, both date inputs and both time fields are ≥ 44 px tall.

- [ ] **Step 2: Run them and see them fail**

Run: `cd apps/stand && pnpm exec vitest run --project stories ../../modules/planner/src/features/edit-event`
Expected: the new stories FAIL; the existing ones pass.

- [ ] **Step 3: Add the messages, then build the form and the dialog wiring**; `pnpm run check:i18n` clean.

- [ ] **Step 4: Run the edit-event stories, light and dark** — all pass.

- [ ] **Step 5: Commit** — `feat(planner): all-day, multi-day and overnight events in the event form`

---

### Task 5: The grids draw an event on every day it touches

**Files:**

- Modify: `modules/planner/src/widgets/week-grid/ui/WeekGrid.tsx` (all-day lane ~687, day columns ~727, hour range
  ~245)
- Modify: `modules/planner/src/widgets/month-grid/ui/MonthGrid.tsx:111-115`
- Test: `WeekGrid.stories.tsx`, `MonthGrid.stories.tsx`

**Interfaces:**

- Consumes: `daysOf` (Task 1).

**Behaviour:**

- Week, all-day lane: an all-day occurrence shows on every day `d` with `o.s <= d < o.e`, as the busy blocks of the
  person's calendar already do; each chip drags the whole event by the days it is moved (the chips share the
  occurrence, so the drag code needs no change).
- Week, timed: an occurrence that crosses midnight is drawn on each day it touches, clipped to that day; the first
  part carries the drag and resize handlers, a later part opens the event on click and does not drag. The hour range
  grows to hold every part.
- Month: an occurrence goes into every day `daysOf` gives; a later day's chip shows no time.
- Agenda and year views are unchanged (the first day only).

- [ ] **Step 1: Write the failing stories**
  - `WeekGrid` `AMultiDayEventFillsItsDays`: a busy all-day event 1–3 Dec in the week of 30 Nov → a chip with its
    title in the all-day cells of 1, 2 and 3 Dec (`[data-day]` cells), none on 30 Nov or 4 Dec.
  - `WeekGrid` `AnOvernightEventShowsOnBothDays`: 1 Dec 22:00 → 2 Dec 01:00 → its title in the day columns of 1 and 2
    Dec; the 2 Dec part starts at the top of 00:00.
  - `MonthGrid` `AMultiDayEventFillsItsDays`: the same all-day event → its chip in the cells of 1, 2 and 3 Dec.

- [ ] **Step 2: Run them and see them fail** —
      `cd apps/stand && pnpm exec vitest run --project stories ../../modules/planner/src/widgets/week-grid ../../modules/planner/src/widgets/month-grid`

- [ ] **Step 3: Implement.**

- [ ] **Step 4: Run the grid stories light and dark, then `pnpm run check && pnpm run test`** — all pass.

- [ ] **Step 5: Commit** — `feat(planner): draw multi-day and overnight events on every day they touch`

---

### Task 6: Deploy to :3000 (controller)

The memory procedure (`manage-dev-server-and-installs.md`): scratch worktree at HEAD, carry the live assets, build with
`--skip-nx-cache`, dry run on `127.0.0.1:3217` with a scratch copy of the data, look at the event dialog (new event:
All day on and off, an overnight time) and the week and month grids at 1400 and 390 with writes blocked, then swap,
start, and check the page and every named and carried asset answer 200.
