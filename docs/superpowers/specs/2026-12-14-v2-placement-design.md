# v2 placement: the nearest free slot, an offer after Take ahead, a runway that answers clicks

Status: designed 2026-12-14 for workstream W6 of `2026-12-14-v2-design.md`. Builds rulings 17, 19 and 21; records 18
and 22. Branch `feat/v2-placement`.

## Intent

The rulings, as the owner made them on 2026-12-14 ("as recommended"):

| # | Ruling |
|---|---|
| 17 | One-click "next free slot" takes the nearest slot within the day limit, even when the week goes over budget, and says so. |
| 18 | The free-slot button stays later-only; Take ahead pulls earlier. |
| 19 | Take ahead offers a re-balance of the rest of that course; never automatic. |
| 21 | Runway labels are clickable: covering layers pass clicks, a stage name opens its first session, another course's deadline switches the line to it, «сегодня» moves clear of the start date on a phone. |
| 22 | No 7-day carousel: turning at the edge covers it. |

Behind them, in the owner's words: "find available slots work is not perfect, it is somehow move event to several
week futher" (29 Nov); "dive in, also research on why not all labels are clickable" (session 9fd01147, 29 Nov).

## Goals

- A session missed on Monday, moved from the Today card or the week review, lands on the nearest free slot within
  the day limit, this week if there is room, and the card says «+1 ч сверх недели» when that slot takes the week over
  its budget.
- No placer that offers free slots puts a session on a day already at the day limit.
- After a session is taken ahead, the planner offers, once, to re-balance the rest of its course; the offer opens the
  re-balance preview with its price, and Apply is one undo step.
- On the runway every name the person reads as a link is one: a stage name opens its first session, another
  deadline makes the line follow that course, and nothing drawn over them eats the click. On a phone «сегодня» and
  the start date never overlap.
- TimelinePage › Two Courses In Order passes on every day of the year.

## Non-goals

- Course order in the free slot (part 1/3 after part 2/3, placers Open 1): a separate item of the shared room.
- Take ahead in the web planner: it stays a Mac press (MAC-take-ahead).
- A pointer from the Mac app to the offer (see Calls).
- A 7-day carousel (ruling 22).

## Anti-goals

- A re-balance that runs by itself after Take ahead (ruling 19: "never automatic").
- A one-click move that asks first: the button is "one click"; the undo bar and the line take it back.
- Breaking a session into sittings in the free slot: only re-balance splits (RB-split-sittings).

## Constraints

- `freeSlots` and `nextFreeSlot` keep their signatures: the event card and `session.continue` (sittings) call them.
- A one-click move stays one `event.patch`, one undo step.
- The offer after Take ahead uses the existing Reschedule dialog and its `ReschedulePreset` (as W1's day-off offer
  does); no new change kind, no new server function.
- The runway's switch of course is the stored `plan.countdown` change the countdown dialog already sends.
- The Mac app, the desktop window and their link schemes are not changed (WIN-link reads only `event`).

## Approaches

### Ruling 17: where the day limit goes

| | (A) In `freeSlots`, for every offer | (B) Only in the one-click path |
|---|---|---|
| The card's offers | skip a day at the limit too | may still offer a day past the limit |
| Fit with "re-balance is the reference" | yes: one room rule for every free slot | no: two answers to "is this day full?" |
| Cost | the card may offer a later day than today | none to the card |

**Pick: (A).** The day limit is a rule of the room (`concepts/time-and-room.md`), and free slot Open 1 asks for it;
ruling 17 names the limit for the one-click path, and nothing says the card should break it.

### Ruling 17: what the one-click move takes

`freeSlots` already finds two answers: `sooner` (the first free slot, over the budget) and `inside` (the first slot
that keeps the week within it). One click takes **the nearest of the two**: `sooner` when there is one, else `inside`.
A new `nearestFreeSlot` returns it with `over`, the hours it takes its week past `weekBudget`, 0 inside.

### Ruling 19: where the offer is made

| | (A) A notice above the calendar, from the history | (B) A line in the Mac app | (C) Both |
|---|---|---|---|
| Who takes ahead | the Mac app (the only client that sends `pull`) | | |
| Where the person sees it | the next time the planner is open, today | at once, beside the press | both |
| What it needs | the history step at the cursor is a `session.pull` of today | Swift, three languages, a link into the dialog the desktop window cannot open (WIN-link) | all of it |

**Pick: (A).** The preview with its price and Apply live in the planner; a notice there joins the other offers
(missed sessions, last week's review) and needs no new link or client. The step at the cursor carries the uid and the
time, so any client's take ahead shows it, and it goes away by itself once another change is made, the step is
undone, or the day ends.

### Ruling 21: «сегодня» on a phone

| | (A) Own row: on a phone the dates go one row down | (B) Hide the start date while they would meet | (C) Push «сегодня» sideways |
|---|---|---|---|
| Overlap | never | never, but measured in px | never, but off its line |
| Start date | always shown | gone for the first third of a course on a phone | shown |

**Pick: (A).** The today mark ends on its word under the strip, as on the desktop; the start and deadline dates sit
in the row below, so they cannot meet at any width. On the desktop nothing changes.

## The design

### Ruling 17: the nearest free slot, said where the person acts

The Today card (`NowNext`) and the week review (`WeekReviewDialog`, Missed) keep their menu item «Перенести в
ближайшее свободное время». `SessionActions.move` answers the slot it took, or null:
`{ s, e, over } | null`. The line under the list says where the session went, and the hours over when there are any.

```
Сегодня
● Ch 3: Fine-tuning (1/4)          не отмечено   ⋯
  ├ Отметить выполненной
  ├ Пропустить
  └ Перенести в ближайшее свободное время

после нажатия, неделя уже 12 из 12 ч:
Перенесено на чт, 17 дек, 11:00 · +1 ч сверх недели

после нажатия, неделя в пределах бюджета:
Перенесено на чт, 17 дек, 11:00

места нет четыре недели (как сейчас, красным):
В ближайшие четыре недели свободного времени нет.
```

- The moved line is muted text; «+1 ч сверх недели» is in ink, semibold, not red: it is a cost to know, not a fault
  (LOOK: red says act). The undo bar above the calendar takes it back, as for any change.
- Hours are `fmtHours` («+1,5 ч»). The line is `role="status"`; a new move replaces it; a move of another row clears it.
- The one-click path says «нет» in a message of its own (`move_next_none`), without «в пределах бюджета», since it no
  longer keeps to the budget. `free_slot_none` keeps those words: the card shows it beside the sooner slot over the
  budget, and the next sitting looks inside the budget only.

In the event card nothing is new but the day limit: «Раньше, сверх бюджета: …» and «В пределах бюджета: …» both skip
a day at the limit.

### Ruling 19: the offer after Take ahead

Shown when all hold: the plan can be changed and re-balanced here; the latest `session.pull` before the history's
cursor was stored today (Minsk) and no re-balance of its course follows it; a re-balance of that course from today has
sessions to take; it was not dismissed on this page. Steps elsewhere, or on the session taken ahead (finished, done,
noted), leave it standing. It sits with the other notices above the calendar (`NoticeFold`).

```
┌──────────────────────────────────────────────────────────────────────────────────────┐
│ Взято вперёд: «Ch 3: Fine-tuning (1/4)». Перераспределить остаток «Hugging Face: LLM  │
│ Course», 12 занятий?                              Перераспределить…   ✕              │
└──────────────────────────────────────────────────────────────────────────────────────┘
```

- «Перераспределить…» opens Перепланировать in Re-balance mode on that course from today, with its deadline as the
  finish while it is ahead (`rebalanceFrom`, the path of the runway's «Перепланировать» and W1's day-off offer). The
  dialog shows the preview and its price (moves, the finish before and after, the heaviest week); Apply stores one
  `events.move`, one undo step, and the notice goes, since a re-balance of its course now follows the pull.
- ✕ hides it for that step. Undo of the pull also takes it away.
- Phone (375 px): the text takes the first line(s), the button and ✕ the last, as the other notices.
- Folded with the others under «N уведомлений» when there are several (`NoticeFold`), with its title «Взято вперёд:
  «…»».

### Ruling 21: the runway answers clicks

Open card, desktop:

```
 18      HF LLM  Шкала …
дней    ┌Ch 1–2 ▸──────────┐┌Ch 3–6 ▸─────────────┐┌Резерв
до дедл.│██████████████████││▒▒▒▒▒▒▒▒▒▒▒●▒▒▒▒▒◆▒▒▒▒││░░░░░░
        пн, 23 нояб.        │ сегодня                       Дедлайн пт, 25 дек.
──────────────────────────────────────────────────────────────────────────────
Другие дедлайны  ● Gemini Certs  ср, 13 янв · через 29 дн    ● HF Agents …
```

- **Stage names** («Ch 1–2») are buttons: a click opens the stage's next session, its first open one by start or its
  first when all are done, as a checkpoint mark opens its event. Its name is the stage's name; tip and description:
  «Следующее занятие этапа: Ch 2: Models (1/2), чт, 26 нояб.». «Резерв» is
  not a stage and stays text.
- **Other deadlines** are buttons where the plan can be changed: a click makes the line follow that course
  (`plan.countdown`, one undo step, as the countdown dialog stores it). Its name is what it shows; tip and description: «Показать путь к дедлайну
  «Gemini Certs»». Read-only, they stay text.
- **Layers pass clicks:** the stage-name layers, the today mark and the dates row take no pointer
  (`pointer-events: none`); only the buttons in them do.

Open card, phone (375 px):

```
 18 дней до дедлайна
 ● HF LLM · пт, 25 дек.   [Настроить]
 Ch 1–2          Ch 3–6
 ████████████▒▒▒▒●▒▒▒▒▒◆▒▒░░░░
             │
          сегодня
 пн, 23 нояб.                Дедлайн пт, 25 дек.
```

- The today mark ends one row under the strip with «сегодня»; the start and deadline dates are one row below it, so
  the two never meet. The start date is no longer hidden there in the first days.
- Keyboard: a stage's name comes before its marks in the tab order, as it reads; Enter and Space act.

### The story Two Courses In Order

The stories move the fixture by whole weeks to the week the stand opens in. They moved the events that show the
plan's days set apart («Личное», `away-<id>`) too, while `meta.days` stayed: every preview then put them back,
4 «changed» events the page (which shows the plan as stored) never counted. The fixture is moved without those events,
so the story compares the dialog's count with the diff of exactly the expected changes on any day.

## Rules

Into a new `docs/specs/placement.md` (prefix PL), `planned` first, then `holds` with pins:

- **PL-slot-windows**, **PL-slot-midnight**, **PL-slot-own-week**, **PL-slot-hour**: the free slot's rules that hold
  today, moved from the free-slot leaf.
- **PL-slot-day-limit:** a free slot never takes a study day past the day limit; a session moved inside its own study
  day adds nothing to it.
- **PL-next-nearest** (ruling 17): one click takes the nearest free slot, over the budget or not.
- **PL-next-says-over** (ruling 17): the line where it was pressed says the hours over the week's budget.
- **PL-card-two-offers:** the event card offers the sooner slot over the budget and the first inside it.
- **PL-later-only** (ruling 18): a session still ahead is offered later times only; Take ahead is how it comes earlier.
- **PL-pull-offer** (ruling 19): after a take ahead the planner offers to re-balance the rest of the course, never
  re-balancing by itself; Apply is one step.

Into a new `docs/specs/runway.md` (prefix RWY): **RWY-layers-pass**, **RWY-stage-opens**, **RWY-deadline-follows**,
**RWY-today-clear**.

## Left to the builder

- The Tailwind of the notice and the phone rows, inside the kit's tokens.
- Where `nearestFreeSlot` lives (next to `freeSlots`).

## Calls made while building, accepted by the owner on 15 Dec

The owner, 15 Dec, on every call the v2 workstreams made. Told "I recommend applying that to all of them", that
being the calendar list's ruling "All decisions should follow best recommended option.", and named the four calls
that touch them most, the owner answered: "go ahead". So each call below stands as recommended: a ruling, not a
question.

| Call | Cost if wrong |
|---|---|
| The day limit applies to every free-slot offer, the event card's and a continued sitting's too, not only one click. | The card may offer a later day than before when today is at the limit; a one-line flag to exempt the card. |
| One click takes `sooner` whenever it exists, however far over the budget it takes the week. | A week can go several hours over by repeated one-click moves; each says so, and the budget line of the week shows it. |
| The line after a move names the slot even within the budget. | One more line in the card; it goes on the next move. |
| «+1 ч сверх недели» is ink, not red. | Over budget reads as information, not a fault; one class to make it red. |
| The offer after Take ahead is a notice in the planner, not on the Mac. | A take ahead on the Mac shows the offer only when the planner is next open that day; a Mac line would need Swift and a WIN-link change. Recorded as placers Open. |
| The offer stands for the latest take ahead of today until it is undone or its course is re-balanced; later steps elsewhere or on that session do not end it (the reviewer's ruling, 15 Dec). | An offer can stand all day after the person has moved on; ✕ lets it go. |
| ✕ on the offer lasts for the page, not across reloads. | It comes back after a reload the same day while the pull is still the last step. |
| A stage's name opens its first open session, or its first when all are done (the reviewer's ruling, 15 Dec). | A stage half done opens where the person is, not where it began. |
| A click on another deadline stores `plan.countdown` (an undo step), not a view-only switch. | The choice stays after a reload and the Focus page's countdown follows it too; Undo or the countdown dialog sets it back. |
| On a phone the dates go one row down instead of hiding the start date. | The open card is 12 px taller on a phone (92 → 104 px). |
| The offer's code lives in `features/reschedule`, not a slice of its own: the planner's features layer is at Steiger's limit of 20 slices. | None to the person; a later split moves four files. |
| A stage name and another deadline keep their visible text as their accessible name and say where they lead as a description (`aria-description`), as a picked event does. | A screen reader that ignores descriptions hears only the stage's name; axe refused a label that hides the visible text. |
| The one-click «нет» is a message of its own; the card's and the next sitting's keep «в пределах бюджета». | Two near-identical strings to keep in three languages. |
| A session longer than the day limit: the one click takes the nearest day with no other study and says «Занятие длиннее дневного лимита (2 ч): +1 ч сверх дня»; the card says why but offers no such day (the reviewer's ruling, 15 Dec). | The card leaves the over-limit day to the one click; offering it there too is one more labelled line. |
| A session under way at the time of a re-balance stays, whoever started it (RB-under-way-stays). | A session missed half-way through its slot keeps that slot until it ends; the next re-balance moves it. |
| The guide needs nothing: no deployable, store, port or protocol is added, and no chapter quotes the free slot's one click or the runway's labels. | A later chapter on placement tells these rulings from the specs, not from an untold line. |
