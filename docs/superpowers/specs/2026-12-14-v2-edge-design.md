# v2 edge: a priced re-plan you can see on the calendar

Status: designed 2026-12-15 for workstream W11 of `2026-12-14-v2-design.md`. Builds ruling D4 as Stage 2 items 1–5 of
`docs/competitive-direction.md` §5: rb V3, V1, V2, V7, then vis V7 and rb V5 / vis V10. Branch `feat/v2-edge`.

## Intent

The owner's ruling, 2026-12-14, "as recommended":

| | Ruling |
|---|---|
| D4 | Lead with the edge (honest dates, priced re-plans) ahead of polish. |

And, for v2 as a whole: "the brave and great feature you have, then more effort give it".

Behind it, in the owner's words:

- 23 Nov, on the timeline: "not clear what would change, how it looks like, and how it will be looks like. Need to add
  transparency".
- 1 Dec: "add transparency how user could orginize his time to achieve the goals".
- 6 Dec, on re-balance: "visually it is unclear what the result and what the difference, and what the benefits user
  gets".

`docs/competitive-direction.md` §1.3 names the gap: "The priced re-plan opens as a modal over the grid and lists 8 of
27 moves", so the first job is "making the edge visible where the learner looks". `docs/rebalance-preview-research.md`
ranks the concepts (V3 → V1 → V2 → V7 → V5) and found that no product read draws a computed change of many sessions as
old slot → new slot on the grid, with a reason per item and each week's room, before it is accepted.

## Goals

1. A re-plan is looked at on the calendar before it is kept: from **Перепланировать** (Сдвинуть and
   Перераспределить), from the day-off ask (the **Выходные** form and the ask after a drop), and the timeline's draft
   keeps its lanes and gains the same complete list.
2. The preview stands **beside** the grid, never over it: the side column on a wide screen, a sheet under the grid on
   a phone. **Изменить** goes back to the form with every field as it was.
3. **V3:** the change list is complete (no "ещё 19"), grouped by week, and linked both ways: choosing a row turns the
   calendar to that week and lights the block; pointing at a block or its ghost lights its row.
4. **V1:** each moved session in the week on screen is drawn twice, a dashed ghost at its old slot and the block with a
   ring at its new one; the lit pair is joined by a line.
5. **V2:** the weeks the change touches, each with its moves out and in, its hours before → after against that week's
   budget, and the room left.
6. **V7:** reasons where they bind: a cause on the ghost when it is not pace, the binding rule on the week, the day
   limit, a day off and the deadline on the day's header, the finish and what is late at the top.
7. **V5 / vis V10 on vis V7:** motion tokens in `theme.css`; on **Применить** the old slots fade out and the new ones
   land, in the visible week only; reduced motion keeps only opacity.

## Non-goals

- Counts in Month (V4) and a **Было / Стало** switch (V6): Month and List show the plan as it would be, as today.
- Editing a proposed block: the preview is read-only until **Применить**, as today (V1's decision, recommended).
- Discarding a single row of a re-balance: it would break RB-all-or-nothing and RB-order (V3's decision, recommended).
- Handing the timeline's draft over to the week grid: the timeline already draws its draft on its own grid (Open).
- A **Показать** on the Undo bar that brings the ghosts back after Apply (Open).

## Anti-goals

- A modal over the grid while a change is shown.
- Anything stored before **Применить**; any change to what Apply stores (RB-one-step, RB-all-or-nothing).
- Animation outside the visible week, or travel under `prefers-reduced-motion: reduce`.
- Red for a binding rule. Red stays for now, late and missed (LOOK-red-roles): a week past its budget and a session past
  its deadline are late, a full week is not.

## Constraints

- Every RB rule holds. The preview shows the changes the form would store, and only when the form could store them
  (its **Применить** is open); a re-balance with a session left without room is never shown (RB-all-or-nothing).
- `RebalanceReport` gains one optional field, `weeks`; nothing else in the request, the answer or the protocol changes.
  The MCP tool returns it as part of the report it already returns.
- Layers: the list, the weeks and the price model live in `modules/planner/src/shared/ui/change-preview/` (a feature
  and a page both use them); the docked panel is a widget; the page owns what is shown.
- One `events.move` (or `day.save` with `moves`) is still one undo step.

## Approaches: where the preview stands

| | (A) The dialog stays, made non-modal and moved beside the grid | (B) A panel in the side column, a sheet on a phone | (C) A bar over the calendar (today's `ProposalBar`) |
|---|---|---|---|
| Grid visible | Half of it: a wide dialog is 720 px | All of it, beside the panel | All of it |
| Room for the list and the weeks | Yes, but the form takes most of it | Yes: the side column is the full height | No: one line |
| Phone | A dialog covers a phone screen | A sheet of about a third of the screen, the grid above | One line, no list |
| Where the person acts | The form and the result mixed | The result only; the form one press away | The result only, unexplained |
| "Nothing hides the edge" | Breaks it on a phone | Keeps it | Keeps it, but hides the reasons |

**Pick (B).** The research's own conclusion: "dock the preview beside the grid instead of over it … On a wide screen
that is the Plan page's side column, where **Сейчас** lives. On a phone it is a bottom sheet holding the summary, the
week strip and **Применить**, with the grid above it." The form stays a dialog: asking is a focused task, looking is
not. The two meet by one press each way (**Показать в календаре** / **Изменить**), and the form keeps its state while
the panel shows (it stays mounted, closed).

## The design

### Words

- **shown change**: changes a form would store, drawn on the calendar and not stored.
- **price**: what the form worked out about it: each course's finish before and after, its moves, what is late, the
  reasons and the causes; absent for a move or a timeline draft.
- **ghost**: the dashed outline at a moved session's old slot. **block**: the session at its new slot, ringed.
- **lit**: the one session whose ghost, block and row are emphasised together, by pointer, focus or choice.
- **week of the change**: a week an event of the change leaves or lands in, or a full week between the first and the
  last of them.
- **room**: what a week can still take after the change: the budget left, or the free hours in the study windows when
  the solver says fewer, whichever is smaller.
- **binding**: what made a week's room run out: **бюджет**, **часы учёбы**, **предел дня** or **выходные**.

### Wide screen (from 1024 px): the panel in the side column

The side column shows the panel instead of **Сейчас** and **Аналитика** while a change is shown, also when Expand had
hidden them. The panel scrolls inside; its buttons stay at its foot.

```
┌───────────────────────────────── Неделя 8–14 дек ─────┐ ┌ Предпросмотр ─────────────────────────┐
│      пн 8     вт 9      ср 10        чт 11     пт 12   │ │ Ничего не сохранено. Пунктир — где    │
│             [предел 3 ч]          [дедлайн HF LLM]     │ │ занятие было, кольцо — где будет.     │
│ 11:00 ┌╌╌╌╌╌╌╌┐                                        │ │                                        │
│       ╎Agents ╎──────────╮                              │ │ ● HF LLM    конец 3 мар (было 17 февр) │
│       ╎→ ср 10╎          ╰─▶┏━━━━━━━━┓                  │ │             12 занятий переносятся     │
│       ╎стояло ╎             ┃Agents: ┃                  │ │ ● HF Agents конец 26 февр (было 25)    │
│       ╎в вых. ╎             ┃tools   ┃                  │ │ Остальные переносы — чтобы держать     │
│       └╌╌╌╌╌╌╌┘             ┗━━━━━━━━┛                  │ │ темп.                                  │
│                                                        │ │                                        │
│                                                        │ │ Недели изменения                       │
│                                                        │ │ ▸ 8–14 дек    −2 +3   10 → 12 из 12 ч  │
│                                                        │ │   ▓▓▓▓▓▓▓▓▓▓▓▓│ бюджет                 │
│                                                        │ │   15–21 дек   −0 +4    9 → 11 из 12 ч  │
│                                                        │ │   ▓▓▓▓▓▓▓▓▓░░ свободно 1 ч            │
│                                                        │ │   11 янв – 1 фев  мест нет · бюджет    │
│                                                        │ │                                        │
│                                                        │ │ Что сдвинется: 27                      │
│                                                        │ │ 8–14 дек                               │
│                                                        │ │ ┃● Agents: tools (2/3)                 │
│                                                        │ │ ┃  пн 8 11:00 → ср 10 11:00            │
│                                                        │ │ ┃  стояло в выходной                   │
│                                                        │ │  ● LLM: tokenizers                     │
│                                                        │ │    вт 9 20:00 → чт 11 11:00            │
│                                                        │ │ 15–21 дек                              │
│                                                        │ │  …                                     │
│                                                        │ │ [Изменить] [Отбросить] [Применить]     │
└────────────────────────────────────────────────────────┘ └────────────────────────────────────────┘
```

- **The price** leads: one line per course (several courses each get one), the finish before and after, the moves,
  and what is late in red (`data-red="late"`). A move has no price: its line is «Сдвигается занятий: 9».
- **«Остальные переносы — чтобы держать темп.»** is said once when any move's cause is pace, so pace is not repeated
  on 27 rows.
- **Недели изменения**: one row per week of the change, in date order. The row is a button: it turns the calendar to
  that week. The week on screen is marked (`aria-current="date"`, a focus-coloured edge). A row reads: the week, `−out
  +in`, the hours before → after against the week's budget, and a meter whose tick marks *before*. Under it: the
  binding when the room is used up, otherwise «свободно N ч». Hours past the budget are red; a binding is ink.
- **Что сдвинется: N**: every row, grouped under its week's heading, in order of the new slot. A row is a button: the
  dot, the title, «пн 8 11:00 → ср 10 11:00», and under it the cause when it is not pace. A removed event is listed
  under the week it leaves, an added one under the week it lands in, with − and + signs.
- **Изменить** reopens the form the change came from as it was left. **Отбросить** drops the change and closes the
  form. **Применить** stores it, as the form's own Apply would.

### Linked both ways

- **Row → grid:** pointing at or focusing a row lights its pair on the grid. Choosing it (click, Enter, Space) turns
  the calendar to the week of the new slot (the day in the Day view), scrolls the block into view and keeps it lit until
  another row is chosen or the pointer lights another.
- **Grid → row:** pointing at or focusing a block or its ghost lights its row and scrolls the list to it, without
  taking the focus from the grid.
- **Lit:** the block gets a thicker ring and a shadow, the ghost a solid focus edge and a faint fill, and a dashed
  line joins the ghost to the block when both are in the week on screen. The row gets a focus-coloured edge.
- **A pair in two weeks:** the ghost says where its session goes (`→ ср 10 дек 11:00`); the row says both slots.

### Reasons where they bind (V7)

- **On a ghost:** under `→ ср 10 11:00`, the cause when it is not pace: «стояло в выходной», «время занято», «стояло
  вне часов учёбы», «не учебный день», «время прошло».
- **On a week row:** the binding, at most one: **бюджет** when the budget left is the smaller room, else **предел дня**
  when a day of that week met the day limit, else **выходные** when days off fell in it, else **часы учёбы**. Full
  weeks between the first and last week of the change that took no session are listed as «мест нет · бюджет».
- **On a day's header,** in the week on screen: «предел 3 ч» on a day the day limit bound, «выходной» on a day off the
  re-balance stepped over, «дедлайн · HF LLM» on a priced course's deadline. Ink and muted, never red.
- **At the top:** a deadline missed is said in red with the count, as the dialog says it.

### Phone (below 1024 px): the sheet

```
┌───────────────────────── 375 ─┐
│ ‹  Неделя 8–14 дек   ›   ⋯     │
│ пн8  вт9  ср10 …  (scrolls)    │
│ ┌╌╌╌╌╌┐                         │
│ ╎→ср10╎      ┏━━━━━┓            │
│ └╌╌╌╌╌┘      ┃tools┃            │
│              ┗━━━━━┛            │
│                                 │
├─────────────────────────────────┤  ← the sheet, fixed at the bottom
│ Предпросмотр · не сохранено     │
│ HF LLM: конец 3 мар (было 17 ф.)│
│ ‹ 8–14 дек · −2 +3 · 10→12/12 ч›│
│ Что сдвинется: 27          ▾    │
│ [Изменить][Отбросить][Применить]│
└─────────────────────────────────┘
```

- Folded, the sheet holds the price (first course, then «и ещё N»), a stepper over the weeks of the change (‹ › walk
  them and turn the calendar), the list's toggle and the three buttons, about 220 px.
- Unfolded, the list opens inside the sheet up to 60 % of the screen and scrolls inside; choosing a row folds it and
  turns the calendar.
- The page keeps a spacer of the sheet's height at its end, so the last hours are never under it. Nothing scrolls
  sideways but the grid's own day columns.

### Apply you can follow (vis V7, then rb V5 / vis V10)

```
t = 0        Применить pressed: buttons wait; ghosts and rings stay.
t = save     stored. The panel closes. In the week on screen:
             ghosts glow out    ┌╌╌╌┐ → ┌┄┄┄┐ → (gone)        1200 ms, ease-leave
             blocks land        ┏━━━┓ → ┏───┓ → plain block    ring fades, 1200 ms
from the dialog's own Apply (no preview first):
             blocks travel      old slot ──▶ new slot           400 ms each, ease-move,
                                                                staggered by 40 ms in course order,
                                                                at most 400 ms of stagger
reduced motion: no travel; ghosts and rings fade by opacity only.
failed:      nothing moves; the panel stays with «Не сохранено: …».
```

- **Motion tokens** in `theme.css` (vis V7, as §4.5 sketches them): `--lc-dur-tap`, `-layer`, `-enter`, `-step`,
  `-travel`, `-mark`, `-glow`; `--lc-ease-move`, `-arrive`, `-leave`. The reduced-motion block sets travel to 0 and
  steps to a cross-fade. `lc-rise` and `.lc-layer` read them.
- **The landing** is drawn by the grid from the old slots of the stored change; only the week on screen is drawn, so
  only it animates. A block that came from another week rises in (`lc-rise`); a ghost whose block went to another week
  fades out with its `→` text.
- **The Undo bar** names the step as today; one Undo takes the whole re-plan back.

### States

| State | Panel / sheet | Grid |
|---|---|---|
| Nothing shown | absent; the side column shows **Сейчас** | as today |
| Shown | price, weeks, list, three buttons | after-plan, ghosts, rings, header marks; no drag, no create |
| Lit | its row edged | its pair lit, joined |
| Storing | **Применить** waits, «Сохраняю…» | unchanged |
| Failed | «Не сохранено: {reason}» in red, buttons open | unchanged |
| Landed | gone | ghosts glow out, rings fade, 1.2 s |

### Keyboard and screen readers

- On **Показать в календаре** the panel's heading takes the focus (`tabIndex=-1`) and the panel is a `region` named
  «Предпросмотр». Tab walks the week rows, then the list rows in week order, then the buttons.
- A list row is a `button` whose name is the title and both slots; its cause is its description.
- Esc in the panel does nothing: the three buttons say what they do, and a stray Esc must not drop a priced change.
- The grid's ghosts are `aria-hidden`; a block keeps its own name and gains «перенесено из пн 8 дек 11:00».

## Rules

A new spec, `docs/specs/change-preview.md`, prefix PV, `planned` first, then `holds` with pins:

- **PV-beside**: while a change is shown, the preview stands in the side column from 1024 px and in a sheet at the
  bottom below it, and no part of it covers the grid; the calendar takes no edit.
- **PV-back-keeps**: **Изменить** reopens the form the change came from with every field as it was left.
- **PV-shows-storable**: a form offers **Показать в календаре** only while its own **Применить** is open, and the
  panel's **Применить** stores the same changes.
- **PV-complete**: the list holds every event the change adds, removes or moves, grouped by week, with no cap.
- **PV-row-to-grid**: choosing a row turns the calendar to the week of the row's new slot and lights its block and
  ghost; pointing at or focusing a row lights them.
- **PV-grid-to-row**: pointing at or focusing a moved block or its ghost lights its row and scrolls the list to it.
- **PV-ghost-cause**: a ghost names where its session goes and, when the cause is not pace, why it left; pace is said
  once in the price.
- **PV-weeks**: one row per week of the change: moves out and in, hours before → after against the week's budget, and
  the room left.
- **PV-binding**: a week whose room the change used up names one binding: бюджет, предел дня, выходные or часы учёбы,
  in that order; a full week the change skipped is listed with бюджет.
- **PV-day-marks**: in the week on screen, a day's header names the day limit, a day off or a deadline that binds the
  shown change.
- **PV-apply-follow**: after **Применить**, the ghosts of the week on screen fade out and its moved blocks land with a
  ring that fades; nothing outside that week animates.
- **PV-travel**: a change applied from its form without being shown moves its blocks in the week on screen from their
  old slots to their new ones, staggered in course order; with reduced motion nothing travels.
- **LOOK-motion-tokens** (in `look.md`): durations and easings come from the motion tokens, and reduced motion changes
  the tokens.
- **RB-preview-on-grid** (in `rebalance.md`, The service and the dialog): a re-balance can be shown on the calendar
  before it is stored, with its price, its weeks and its reasons.

## Calls made while building, accepted by the owner on 15 Dec

The owner, 15 Dec, on every call the v2 workstreams made. Told "I recommend applying that to all of them", that
being the calendar list's ruling "All decisions should follow best recommended option.", and named the four calls
that touch them most, the owner answered: "go ahead". So each call below stands as recommended: a ruling, not a
question.

| # | Call | Cost if wrong |
|---|---|---|
| 1 | The preview is a panel in the side column and a sheet on a phone (B), not a dialog beside the grid. | The form and the result are one press apart instead of side by side; changing a rhythm and watching the grid bend takes **Изменить** → change → **Показать**. |
| 2 | The form stays a modal dialog; it is parked (mounted, closed) while its change is shown. | A person who wants to tweak while looking pays one press each way. A non-modal form is a larger change of the dialog. |
| 3 | The preview is read-only: no drag of a proposed block (V1's decision). | A small adjustment needs Apply, then a drag; one more undo step. |
| 4 | No per-row discard for a re-balance (V3's decision). | A person who dislikes one move must change the request. |
| 5 | The list groups by the week of the new slot; a removed event by its old. | A reader looking for "what left this week" reads the ghosts, not the list. |
| 6 | Pace is said once in the price, other causes on rows and ghosts. | A row without a cause reads as "nothing wrong with the slot". |
| 7 | The binding order is бюджет, предел дня, выходные, часы учёбы, one per week. | A week bound by two rules names the first; the reasons line under the price still names all. |
| 8 | Room per week comes from the solver (`report.weeks`); for a move or a timeline draft only the budget is known. | Without a solver, «свободно» counts only the budget, not the free hours in the windows. |
| 9 | The day-off ask's weeks merge each course's room, the later course's winning. | A week a first course filled and a later one did not may name no binding. |
| 10 | The day limit, days off and deadline marks on a day's header are ink, not red. | A bound day is less loud than a late one; that is the intent of LOOK-red-roles. |
| 11 | The landing ring fades after 1.2 s; no "changed" mark stays (V5's question). | A person who looks away misses which blocks moved; Undo's label still names the step. |
| 12 | Apply from the panel does not travel (the blocks are already where they land); Apply from a form that was not shown does. | Two Applies look slightly different; both end the same. |
| 13 | The timeline keeps its lanes as its preview and gains the complete list and the weeks in its review dialog, not linked to the lanes. | On the timeline a row does not light its session; that link is Open. |
| 14 | The event form's busy-day ask does not offer **Показать в календаре**; the Days off form and the ask after a drop do. | A busy day typed in the event form is priced in text only, as before. |
| 15 | The sheet folds to about 220 px on a phone; the list opens inside it up to 60 % of the screen. | A short phone sees fewer hours of the grid while the list is open. |

## Left to the builder

- The exact Tailwind of the panel, the rows and the meter, inside the kit's tokens.
- Whether the line between a lit ghost and block is drawn in SVG over the grid or with the thread's marks.
- The probe that reads the motion tokens for the Web Animations API.
