# v2 W1: time away and days off

Status: designed 2026-12-14 for workstream W1 of `2026-12-14-v2-design.md`, on `feat/v2-time-away`. It builds rulings 1,
4, 5 and 8 of that index and records rulings 2, 3, 6, 7 and 9. Sources: `2026-12-09-time-away-calendar-design.md`,
`docs/specs/time-away.md`, `docs/specs/rebalance.md` (RB-ask-on-day-off), `2026-11-29-time-off-design.md` stage D and
`docs/time-away-calendar-research.md` §6.2.

## Intent

The owner, 14 Dec 2026, on every open question with a recommended mark: "I would like to have a separate branch v2
with all mentioned features as recommended." The rulings this workstream carries, as the index words them:

1. "Time away goes to Google, Outlook and the feed as busy; a label goes as free. The planner's switches ("Counts as a
   day off", "Study may happen here") never change what another calendar sees."
2. "«Личное» keeps going to the connected calendars; a connection that should not get it unticks it." (no code)
3. "Time-away categories stay Russian and are never renamed." (no code)
4. "31 Dec is a named label «Канун Нового года», not a day off: a working day in Belarus, one hour shorter."
5. "8 Mar 2027 is a holiday («Международный женский день»): an official day off, a Monday."
6. "A holiday lowers the week's budget, as today." (no code)
7. "A busy whole day blocks study and keeps the budget, as today." (no code)
8. "Sessions on a new day off: the planner asks, with "Re-balance from that day" first, beside sliding and leaving
   them (RB-ask-on-day-off)."
9. "No "part of a day" kind of time off: a timed busy event already blocks those hours." (no code)

Ruling 1 reverses call 3 of the 9 Dec design ("an item that allows study goes out as `free`") and settles its
anti-goal "Switches that change what other calendars see".

## Goals

1. **What leaves is the shared layer only.** An entry of time away (holiday, day off, sick leave, vacation) goes to the
   feed, Google and Outlook busy, and a label free, whatever its two switches say. Inside the planner nothing changes:
   the switches still decide what blocks study and what lowers the budget.
2. **The content's days follow the calendar of Belarus.** 31 Dec 2026 is a label «Канун Нового года»: study may happen,
   the week's budget stays. 8 Mar 2027 is a holiday «Международный женский день»: no study, a fifth off the week's
   budget.
3. **A new day off over open sessions asks, re-balance first.** Wherever a new day off, sick leave, vacation or busy
   whole day that blocks study is set by the person in a form, the form says how many open sessions sit there and
   offers, in this order and with the first chosen:
   - **Re-balance from that day**, its cost worked out before anything is stored;
   - **Slide them past these days**, with its result;
   - **Leave them**.
   Whatever is chosen is stored with the days as one change, so one Undo takes both back.
4. **The record says it.** RB-ask-on-day-off holds with pins; the rulings that need no code are written where a reader
   of the area looks first (the time-off leaf and the specs), and the leaf's questions for the owner are answered.

## Non-goals

- Changing the re-balance itself (W3 changes its program and its dialog in parallel): this work only calls the
  existing re-balance (`rebalance` of the host, `POST` server function `rebalancePlan`).
- A "part of a day" kind (ruling 9).
- Public holidays from a source, ticked by the person (research recommendation 5).
- Asking when a busy whole day already stored is dragged, resized or given other days in its form, when a whole busy
  day of the connected calendar is kept as time away, when days are imported from a file, or when "Still sick: add
  today" is pressed (see Calls). These stay as they are; the leaf lists them under Open.
- A one-step re-balance from a chat or MCP: `rebalance_calendar` works on the stored plan, so a chat stores the days
  first and re-balances after, as two steps.

## Anti-goals

- Moving a session without asking, or storing the days before the person has seen what the re-balance costs.
- A modal over the form: the ask and its cost sit in the form where the days are chosen (the index's rule 3).
- A second store for what goes out: the event of an entry keeps one `availability`, the shared layer's.
- Any switch, in Settings or on an item, changing busy or free outside the planner.

## Constraints

- Every edit is a `PlanChange` handled by `applyChange`; `schema.ts`, `guide.ts` and `parseChange` change together.
- One change is one undo step: the history records one step per change (`plan-service` `apply`), so the follow-up
  rides on the change that sets the days, as `slide` already does.
- Layer rules: the ask is shared by two features (`plan-settings`, `edit-event`), so it lives in the planner module's
  `shared` layer; it reaches the solver only through the `rebalance` ability the app passes in.
- The server solves one re-balance at a time and drops a request still waiting when a newer one comes
  (RB-one-at-a-time), so several courses are asked one after another, never at once.
- Strict TypeScript, ru/en/es strings, stories with `play` tests, axe in both themes, 375 px without sideways scroll.

## Approaches

### Ruling 1: where busy or free is decided

- **A. The event of an entry carries the shared layer.** `entryEvent` sets `availability` by kind (a label free, any
  other busy) instead of by the study switch. Every reader outside (`writtenOf`, `buildICS`) already reads it, and the
  planner's blocking reads the entry and its switches (`meta.holidays`, `eventSwitches`), never this field. It also
  makes the code say what TA-entry-event already says ("busy unless it is a label").
- **B. A separate outward value at export.** `writtenOf` and `buildICS` would ask a new `outwardFree(event)`; the plan's
  event would still say `free` for a vacation open to study, so `get_plan`, a chat and the feed would disagree.

**Pick A.** One field, one meaning (the research's §6.2 "two layers": busy/free is what other calendars see; the
switches are the planner's). The cost: the agenda list shows such a vacation as busy (not muted), which is what it is.

### Rulings 4 and 5: how content declares a label

- **A. A `labels` map beside `holidays`** in `ScheduleConfig` (day → name), read into `meta.days` as entries of kind
  `note` with the same `contentDayId`; `holidays` stays the list of days without study.
- **B. One list of typed days** replacing `holidays` and `holidayNames`.

**Pick A.** Smallest change; `holidays` keeps meaning "days with no study sessions" for the generator and
`meta.holidays`. The label keeps its id `holiday-2026-12-31` so the event already synced is updated in place and an
edit that took the day back still applies (TA-entry-names).

### Ruling 8: how a re-balance and the days become one step, priced first

- **A. Open Reschedule on the plan with the days, store both on Apply.** Reuses the whole dialog, but it re-balances
  one course, W3 is rewriting it for several, and it is a modal over the form.
- **B. Store the days, then open Reschedule** (today's late-slide offer). Two undo steps, and the days are kept before
  the cost is seen.
- **C. Work the re-balance out in the form, against the plan with the days, and send it with the days.** The form calls
  the host's `rebalance` once per affected course, in turn, each on the plan with the days and the moves of the courses
  before it; it shows the cost (sessions moved, each course's finish before and after, late sessions, the list of
  moves with their reasons, the same `PlanDiffList` Reschedule shows); `day.save` and `event.add` take the moves as
  `moves`, beside `slide`.

**Pick C.** One step, priced before it is kept, where the person acts, and only the existing re-balance API is called.
The request per course is the gentlest repair: the course's rhythm now, from the first day that lands on a session,
with its deadline; when that leaves sessions late that were not late before, the same course is asked again towards
its deadline, and the answer with fewer late sessions is taken (two solves at most per course).

## The design

### Ruling 1: busy out, whatever the switches

- `entryEvent` (`core/away-events.ts`): `availability: entry.kind === 'note' ? 'free' : 'busy'`.
- Unchanged: `blockedDays` reads `meta.holidays` (built from the switches) and leaves an entry's event out; the
  budget reads `budgetDaysOff`; a busy all-day event of «Личное» keeps its own `availability` (the person's standard
  field) and its switches beside it, so it already went out busy.
- The switches still go out privately (`X-LC-*`, Google private properties, the Outlook property): TA-export-private
  is unchanged.
- **Sync effect:** `writtenHash` covers `free`, so an entry whose "Study may happen here" is on (and a label switched to
  block study) is written once more on the next sync, now busy (or free). The owner's data has no such entry today;
  31 Dec changes kind anyway (below), so it is written once more as a free label.
- Rule: a new **TA-export-busy** (holds) "An entry of time away goes out busy and a label free, whatever its switches
  say"; TA-export-category keeps the category alone; TA-entry-event loses nothing (it already says busy unless a label).

### Rulings 4 and 5: the content's days

`ScheduleConfig` gains `labels?: Record<string, string>`:

```ts
holidays: ['2026-12-25', '2027-01-01', '2027-01-07', '2027-03-08'],
holidayNames: { …, '2027-03-08': 'Международный женский день' },
labels: { '2026-12-31': 'Канун Нового года' },
```

`meta.days` holds the holidays and the labels in day order, each with `contentDayId(day)`; `meta.holidays` stays the
holidays. What the owner's `pnpm run plan` changes (measured on a copy of their data, see the plan's last task):

- 31 Dec: no longer blocks study; the week of 28 Dec holds 9.5 h instead of 7 h; its event goes out free as «Метка».
- 8 Mar 2027: blocks study; its week holds 9.5 h; the generator skips it, so the two sessions of Practical Python on it
  and the one after move one study day on, and the plan ends a day later.

### Ruling 8: the ask

#### What counts

The sessions a new day off lands on are the open single sessions on a day the plan with the change keeps study off
and the plan as it is does not (`sessionsNewlyBlocked(plan, after)` in `core/slide.ts`). So changing only an entry's
name asks nothing, and a day already set apart is not asked about twice. A label, or an item where study may happen,
blocks nothing and never asks. "That day" is the first of those sessions' days.

#### The change

- `day.save` gains `moves?: SessionMove[]`: "the sessions a re-balance from those days placed elsewhere, worked out on
  the plan with the days; moved in the same step". Not with `slide`.
- `event.add` gains `slide?: true` and `moves?`, with the same meaning for a busy whole day: the days it blocks.
- Both apply the entry or the event first, then the moves as `events.move` would, or the slide as `events.slide` from
  the first day. The schema, the guide and `parseChange` say so together.

#### The re-balance it prices

For each course with a session under the new days (in the order of the Calendars list; a course whose only sessions
there are reviews is left out, as a re-balance never moves a review):

1. ask its rhythm now (`nearestRhythm(currentRhythm)`), from that day, with its deadline, the plan's study time, the
   budget hard, and "into my hours" when the plan keeps study hours, as Reschedule opens;
2. if that leaves more sessions late than stand late now and the deadline is ahead, ask again towards the deadline;
   keep the one with fewer late;
3. go on with the next course on the plan with these moves.

A course that cannot place every session makes the option unavailable, with the count. An error from the host makes
it unavailable, with the reason. Asked again on every change of the days, with the newest answer only (as
`useRebalance`), after the same 300 ms pause.

#### Days off form (and Vacation, Day off, Sick leave from an event's form, which open it)

```
Новые дни
[Праздник] [Выходной•] [Больничный] [Отпуск] [Метка]
С [13.01.2027]          По [            ]
…
┌──────────────────────────────────────────────────────────┐
│ Открытых занятий в эти дни: 3. Что с ними сделать?        │
│ (•) Перераспределить с этого дня                          │
│     Курсы продолжат в своём темпе с 13 янв., а не         │
│     успевающие к дедлайну — быстрее. Бюджет и учебные     │
│     часы соблюдаются.                                     │
│     Переносит занятий: 41. HF LLM: конец 16 февр. вместо  │
│     15 февр. HF Agents: конец 26 февр. вместо 25 февр.    │
│     ▸ Что переедет                                        │
│ ( ) Сдвинуть за эти дни                                   │
│     Переносит занятий: 25, каждое на следующий учебный    │
│     день своего курса. Последнее закончится 30 дек.       │
│     вместо 24 дек.                                        │
│ ( ) Оставить на месте                                     │
│     У каждого появится предупреждение. Позже их можно     │
│     перенести через «Перепланировать».                    │
└──────────────────────────────────────────────────────────┘
                                              [Добавить]
```

States of the first choice, each in its hint, read out by a polite live region:

- working: «Считаю: HF Agents (2 из 3)…»; Add waits while it is the choice;
- late: «HF LLM: занятий после дедлайна 1 мар.: 2.» in the warning colour;
- no room: «Для занятий не нашлось места: 3. Выберите другой вариант.» and the choice is disabled; Slide is chosen;
- error: «Не удалось посчитать: {reason}» and the choice is disabled; Slide is chosen;
- without a solver (a read-only host, the stand without one): the choice is not shown; Slide is chosen, as before.

"Что переедет" is a `<details>` with the `PlanDiffList` of the moves and each move's reason, as Reschedule lists them.
The old offer "Перераспределить «{course}» с этого дня…" that stored the days and opened Reschedule is gone: the first
choice replaces it.

#### Event form: a busy whole day typed by hand, or the Busy preset

```
Новое событие
Название   [Занято                      ]
Календарь  [Личное ▾]
[x] Весь день   [Отпуск…] [Выходной…] [Больничный…] [Занято•]
Начало [13.01.2027]   Конец [13.01.2027]
[x] Считать занятым временем
    В эти дни учёбы нет; недельный бюджет не меняется
┌──────────────────────────────────────────────────────────┐
│ Открытых занятий в эти дни: 3. Что с ними сделать?        │
│ (•) Перераспределить с этого дня   … as above …           │
│ ( ) Сдвинуть за эти дни            …                      │
│ ( ) Оставить на месте              …                      │
└──────────────────────────────────────────────────────────┘
Описание […]
                                         [Отмена] [Сохранить]
```

The ask sits right under "Считать занятым временем", the switch that makes the day block; unticking it removes the
ask. Save waits while the re-balance is worked out and chosen. It sends `event.add` with `moves` or `slide`.

#### Where it is not asked, and why

- "Still sick: add today" keeps its one press that slides today's sessions: the person asked for exactly that, and the
  bar is a notice, not a form (call).
- A busy whole day kept from the connected calendar, days imported from a file, and a busy whole day dragged or given
  other days: Open in the time-off leaf.

## Rule changes (spec first, status `planned`, then `holds` with pins)

- `docs/specs/rebalance.md`: RB-ask-on-day-off moves from Open to "The service and the dialog", reworded: "When a new
  day off lands on open sessions, the form asks, with re-balancing from that day first and chosen, then sliding, then
  leaving; the cost of the re-balance shows before anything is stored, and the days and the moves are one change."
- `docs/specs/time-away.md`: TA-export-busy (new); TA-export-category without "busy or free"; TA-ask-event (new): a busy
  whole day added in the event form over open sessions asks as Days off does; TA-entry-names pinned to the new content
  test; TA-switch-defaults gains the 14 Dec words on a holiday's budget and a busy day's (rulings 6 and 7) as `Why`.
- Rulings 2, 3 and 9 are written into the time-off leaf's Intent (14 Dec) and, where a rule exists, as its `Why`:
  TA-export-category (3), the sync-export leaf (2), the time-off leaf's Open item on a part of a day is closed (9).

## Left to the builder

The names of the helpers and messages, the exact wording of hints within the sketches' meaning, and how the cost line
breaks on a phone.

## Calls made while building, accepted by the owner on 15 Dec

The owner, 15 Dec, on every call the v2 workstreams made. Told "I recommend applying that to all of them", that
being the calendar list's ruling "All decisions should follow best recommended option.", and named the four calls
that touch them most, the owner answered: "go ahead". So each call below stands as recommended: a ruling, not a
question.

Each with what it costs if it is wrong.

1. **Busy or free follows the kind, set on the entry's event** (ruling 1, approach A). An event of time away the person
   made by hand keeps its own busy or free. If wrong: an entry would need its own "show as" field, one more switch.
2. **One re-push.** An entry whose busy or free changes is written once more to a connected calendar, since the written
   hash covers it. On the owner's data only 31 Dec (busy to free). If wrong: nothing breaks; one extra write.
3. **31 Dec keeps the id `holiday-2026-12-31`** though it is now a label, so an edit that took the day back still does.
   If wrong: a stale edit could hide the label; the owner re-adds it from Days off.
4. **The owner's next `pnpm run plan`** frees 31 Dec (week of 28 Dec back to 9.5 h of budget), lowers the week of 8 Mar
   to 9.5 h, moves pypy-028, -029 and -030 from 8–9 Mar to 9–10 Mar, and ends the plan on 10 Mar instead of 9 Mar
   (149 events to 150). The week of 4 Jan stays 10 h, half an hour over. If wrong: two lines in `schedule.ts`.
5. **"Newly blocked" is what asks:** sessions on days the change keeps study off and the plan did not. Renaming an entry
   or widening one over empty days asks nothing; sessions left on a day set apart earlier are not asked about again.
   If wrong: a re-save would ask about sessions the person already chose to leave.
6. **The re-balance it prices:** each course with a session there, in the Calendars order, one after another on the
   plan with the moves before it (the host solves one at a time), from the first such day, at its pace now, and again
   towards its deadline only when the pace leaves more late than now; budget hard, the plan's study time, "into my
   hours" when the plan keeps hours. Courses whose only sessions there are reviews are left out. If wrong: the owner
   picks Reschedule afterwards for a course, as before; the LP is untouched.
7. **A course without room makes the whole re-balance unavailable** (with the count) and slide is chosen; an error
   does the same with its reason. If wrong: a partial re-balance would need a per-course choice in the form.
8. **Without a solver the ask still shows slide and leave, slide chosen**, as Days off did before; in the event form
   this is new (a busy whole day without a solver now offers the slide). If wrong: one condition in `useDayOffAsk`.
9. **The old "Re-balance <course> from that day…" that stored the days and opened Reschedule is gone**, replaced by the
   priced first choice. If wrong: the option comes back as a link under the cost.
10. **Chat and MCP stay two steps** (`day.save`, then `rebalance_calendar` per course): the guide offers re-balancing
    first and the protocol accepts `moves`, but the MCP server has no tool that prices a re-balance on a plan not
    stored. If wrong: a tool that takes a draft plan, in another workstream.
11. **Superseded by 16 to 22 after the review:** the places first left unasked now ask.
12. **The ask lives in `shared/ui/day-off`** (the form, its hook and the per-course pass), and the `Rebalance` type moved
    there from `features/reschedule`, which re-exports it: two features use it, and `shared/lib` is at Steiger's
    limit of 15 modules. If wrong: a move of four files.
13. **History names the follow-up:** "Days marked …; the courses re-balanced from that day", "Added …; the sessions on
    those days slid past", "Added …; the courses re-balanced from that day", in ru, en and es.
14. **A new rule, TA-ask-new-days**, holds the "newly blocked" call (5) with its pins; the guide needed nothing (no new
    protocol, story id, decision or command a chapter quotes).
15. **The shared list of changes keeps to its column** (`PlanDiffList`): a long title truncates and a slot wraps under
    it instead of widening the dialog. Reschedule and the chat's preview get the same on a phone. If wrong: three
    class names.

After the review of the branch (14 Dec), ruling 8 read as "every place that sets days apart asks":

16. **One ask dialog for changes made without a form** (`DayOffAskDialog`): a drop on the grid, a repeat moved, the
    «Можно учиться» switch, a kind's default in Settings and «Ещё болею» open it; Cancel keeps nothing, so a dragged
    day goes back. It opens after the click that ends a drag, as the repeat prompt does. If wrong: the ask could sit in
    a toast under the grid instead; one component.
17. **The protocol grew instead of a batch change:** `event.patch`, `event.detach`, `event.following` and `plan.away`
    take `slide` or `moves` when they newly keep study off a day, with the slide from the first such day; a change that
    keeps none is refused them. One change stays one step without a new kind of change. If wrong: a `changes.batch`
    kind and a history step over several changes, a larger change.
18. **A group move never asks** (`events.move` uses `moves` for the group itself). Rare for whole days; the sessions
    under such a day can still be re-balanced from Reschedule. If wrong: a `follow` field on `events.move`.
19. **A day kept from the connected calendar opens its form only over open sessions**; over none it is kept at once,
    as before, to keep the one-press path. If wrong: one condition in `keepAway`.
20. **Import puts the choice on the last change that can carry it**, and sends a slide as its moves, worked out from the
    first day, because a slide on the last change alone would start at its own day. History then names that step
    "re-balanced". If wrong: a slide on every day's change, several steps.
21. **«Ещё болею» over no open session stores the day at once, without `slide`** (there is nothing to slide). If wrong:
    `slide: true` back on the bare change.
22. **The count names the choices and is the status, once**; the radio's description is its short hint, and the list
    of moves sits outside it. **Plurals** for the moves, the late and the no-room lines in ru, en and es.
23. **Moves are checked in the domain:** each is an open single session, moved once, onto a day its course studies on;
    `slide: false` beside `moves` is refused as the schema refuses it.

After merging W3's re-balance of several courses (14 Dec):

24. **The ask still re-balances one course at a time**, each on the plan with the moves before it, not one request with
    `also`. Each course keeps its pace and goes towards its deadline only when the pace leaves more sessions late,
    a choice one joint solve makes up front for every course; and a joint request counts the 300 moving sessions over
    all its courses (RB-max-sessions), so a day off early in a long plan could lose the offer that one course at a
    time keeps. `ReschedulePreset.also` stays unused here, ready for a link from the ask into Reschedule. If wrong:
    the later courses get only the room the earlier ones leave, and a day off asks up to two solves per course; the
    switch is `rebalanceAround` and its test.
