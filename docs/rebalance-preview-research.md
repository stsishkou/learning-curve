# Re-balance you can see, and keys and touch for the current session

Fetched 2026-12-05, 05:35–06:45 UTC (08:35–09:45 Europe/Minsk), at `e0ac9ba`. This answers points **X6** and **X12**
of `docs/experience-review.md`.

It builds on `docs/timeline-preview-research.md` and does not repeat it. That doc ranked "keep now on screen while
showing after", ghost bars, a staged draft and a change list for the timeline, and the Timeline page now has them. This
doc carries them to the week and month grids. It also answers re-balance Open items 5 ("Show the room") and 10 ("The
preview is a list, not the calendar") in `.claude/skills/planner-scheduling/features/placement/rebalance.md`.

The code was read. The live plan was read once with `GET http://localhost:3000/api/plan`. No other request was sent,
and no re-balance was run.

Legend: **(d)** = read on the linked first-party page; **(s)** = from a search engine's excerpt, or a page that could
not be opened; **(k)** = my knowledge, not re-verified; **(d, earlier)** = read for `docs/timeline-preview-research.md`,
link there. Treat (s) and (k) as leads.

## 1. Short answer

1. **The market moves things silently, or it stages them out of sight.** Motion re-schedules on its own and explains
   afterwards with task states such as "Could not fit". Sunsama moves other tasks, then names them in a message with
   Undo. Reclaim 2.0 and Morgen stage a plan before it is applied. Reclaim does it on a whole preview calendar that you
   switch with the live one, plus a dialog of Added, Moved and Cancelled. Morgen makes the proposed blocks pulsate. No
   page read draws a computed change of many items as old slot → new slot on a calendar grid. None gives a reason per
   item, or the week's room, before you accept. That is the gap. (§2.1)
2. **learning-curve already holds every piece of that data.** `previewUpdate` gives each moving session before and
   after. The report gives a cause per session, the binding rules, and the finish before and after. `roomOf` is pure and
   gives each week's room. `weekLoads` gives hours before and after. The Timeline already draws a draft with a dashed
   "before" line, ringed moved sessions, a day delta and **Часов в неделю** with **было** marks. The week and month
   grids draw none of it. The **Перепланировать** dialog is a native modal that covers the grid and makes it inert, and
   its list shows 8 rows and then **ещё 19**. (§2.6)
3. **For the grids:** dock the preview beside the grid instead of over it. Draw each moving session twice in the
   visible week: a dashed ghost at its old slot, and the block with a ring at its new one. Draw a path only for the
   session under the pointer or the focus. Add a strip of the weeks the change touches, with moves per week, hours
   against the room, and the rule that binds. Link the change list to the grid, grouped by week. On **Применить**, show
   the result at once and let the old slots glow out, as Phosphor does. Animate only the visible week, in one or two
   stages of about a second each, and keep a "changed" mark until the next change. (§2.2–2.5)
4. **The single-letter keys fail WCAG 2.1.4 (Level A), and they do not fire in a Russian layout.** Nothing turns them
   off or remaps them. `useShortcuts` matches `event.key`, which is `в` when the D key is pressed in ЙЦУКЕН. Gmail,
   Google Calendar and GitHub each have an off switch. Keys that act only on a focused session are exempt from 2.1.4,
   so the daily actions should live there: **Выполнено**, **Пропустить**, **Начать в фокусе**, **Перенести в ближайшее
   свободное время**, **Открыть курс**. Space and Enter must keep opening the card. (§3.2–3.3)
5. **On touch, swipe the list rows, not the grid blocks.** On a phone the week grid already scrolls sideways and
   lifts a block after a 350 ms press, and a swipe would fight both. Put swipes on the **Сегодня** rows and the List
   rows. The ⋯ menu stays as the single-pointer alternative that WCAG 2.5.1 asks for, and every swipe gets Undo. A
   G-then-letter jump is cheap but adds little with four pages. A palette on every page is worth more. (§3.4–3.5)

## 2. X6: re-balance you can see on the calendar

### 2.1 What the market shows before and after a computed change

| Product | Before you accept | How a change looks | Reasons given | After |
|---|---|---|---|---|
| Motion | No preview is documented: "Tasks reschedule automatically if new meetings or conflicts arise" (d) | A Ghost state, for tentative tasks of an inactive stage: a clock icon, a dotted border and a lighter look. It marks a placeholder, not an old slot. Past Due has a red exclamation mark. Can't Fit is pinned at the top of the calendar (d) | "If deadlines, durations, or priorities cannot be met with available time, the task is flagged as unschedulable (State = Could not fit)" (d). Hover the ETA icon to see what causes the issue (d, earlier) | Past-due tasks wait behind a yellow **!!** icon, with Do ASAP, Extend deadline and Ignore warning, because "Until cleared, overdue tasks will block your schedule and throw off prioritization" (d) |
| Reclaim 2.0 | Preview Mode is "a staging area for your calendar". Its switch "swaps the view between your live calendar and the preview calendar". "all enabled Agents, including Habits, Buffers, Focus, and Defend Meeting Overload, re-run against the preview calendar" (d) | "a **Previewing changes** bar appears above the Planner". **Review & apply changes** "Opens a dialog showing every staged change, such as Added, Moved, or Cancelled", and "You can discard individual changes you do not want" (d). How a moved event looks against its old slot: not documented | A change log on a Smart Meeting shows "why it got rescheduled or skipped due to a conflict" (s) | Apply "sends all remaining changes at once" (d) |
| Sunsama | No preview of an auto-reschedule. With no room, an **Overcommitted?** window offers Schedule anyway, Schedule another day, Defer and Cancel (d) | Not documented | None | "A message tells you which tasks moved, with an Undo button." Cmd+Z: "Your own change stays, and only the changes to other tasks are reverted." To skip it once, "hold Shift while you drop, move or resize a working session" (d) |
| Sunsama planning agent | It "drafts your plan for the day from your tools and priorities, then lets you review, adjust, or undo it" (d) | A Review Plan screen (d) | — | Undo (d) |
| Morgen AI Planner | "you will be brought into a preview mode" (d) | Proposed tasks "will pulsate, making them easy to distinguish from those already scheduled in your calendar" (d). Blocks can be resized, ignored or dragged in place (d) | Plans are "designed based on your available capacity, importance levels and upcoming due dates" (d) | **Schedule all**: "All tasks will be scheduled in your calendars and you will exit planning mode". Esc: "the plan will be disregarded" (d) |
| Akiflow | It "proposes a complete schedule that fits your real calendar"; "Nothing happens without your permission" (d) | Not documented | "AI provides context. The priority decision is yours." (d) | For undone tasks: "Akiflow will suggest you the next slots of the same series or with the same project already planned in your calendar"; "simply confirm to reschedule it" (d) |
| Clockwise | Proposals could be previewed and approved so that nothing changed "until you've confirmed you're ready to make updates" (s) | — | Options "with relevant tradeoffs" in Slack (s) | The product "will no longer be available starting on March 27, 2026" (d) |
| Google Calendar | **Find a time** compares up to 50 guests: "Find an open time on your calendar and your guests' calendars" (d). Gemini's **Suggested times** sit in a panel: "To collapse or expand the suggestions, on the left, click Suggested times" (d) | One event at a time. Times can be edited on the grid (d) | None beyond availability (d) | After declines, a banner offers "Reschedule to [date and time]" or **More times** (d) |
| Outlook | Scheduling Assistant and AutoPick: "select AutoPick and choose the appropriate criteria" (d). On the web: "Click anywhere on the grid to select a new time for the event" (d) | Busy time "shown in dark blue"; tentative "a light blue hashed block"; outside working hours "shown in light gray" (d) | A count of "how many conflicts there are" (d) | — |
| Jira Plans | **Preview results** "to see suggested changes". "Hover on a field to compare the current values against the suggested changes." Then **Accept changes** (d) | Field values, not a calendar | "constructs a plan by balancing work item details based on your plan settings" (d). Rules on another page: "work items ranked higher are scheduled first"; capacity goes "on a first-come, first-serve basis" (d) | Save; "will not overwrite any data for work items in an active sprint" (d) |

Sources: [Motion][mo-how], [Motion states][mo-states], [Motion agenda][mo-agenda], [Reclaim FAQ][rc-faq] (dated 7 Oct
2026), [Reclaim overview][rc-overview] (19 Oct 2026), [Reclaim change log (s)][rc-log], [Sunsama][ss-auto],
[Sunsama planning][ss-plan], [Morgen][mg-plan] (20 Feb 2026), [Akiflow][ak-copilot], [Akiflow slots][ak-slots],
[Clockwise (s)][cw-ai], [Clockwise shutdown][cw-end], [Find a time][gc-find], [Suggested times][gc-gemini],
[Outlook][ol-sa], [Outlook on the web][ol-web], [Jira auto-schedule][jira-auto], [Jira rules][jira-how].

What they share:

- **Staging exists where an AI or a solver proposes.** Reclaim, Morgen, Akiflow and Jira stage. Schedulers that run all
  the time (Motion, Sunsama's auto-reschedule, Reclaim's agents) explain afterwards, if at all. Reclaim's overview says
  its chat stages too: "When a request involves changes to your calendar, Reclaim will stage those updates in Preview
  Mode" (d, [overview][rc-overview]).
- **A proposal is marked as a state of the item, not as a move.** Morgen pulsates, Motion's Ghost is dotted and light.
  Nothing read draws where an item came from.
- **Reasons are generic, or per item after the fact.** Morgen and Jira name their factors in general. Reclaim's change
  log (s) and Motion's ETA hover (d, earlier) explain one item after it moved.
- **Capacity lives in team tools, not in a calendar preview.** ClickUp shows each person's weekly capacity in red,
  yellow or green (s, [ClickUp][cu-workload]). Jira's sprint capacity window names "x unestimated work items" (d,
  [Jira capacity][jira-cap]). Sunsama's planning says "Review the predicted workload timeline to avoid
  overcommitting" (d, [Sunsama basics][ss-basics]). No calendar product read shows a week's hours against a limit
  inside a proposed change.
- **Sunsama's choices are the nearest thing to priced options,** but they carry no consequence. "Schedule another day:
  finds the next day with room, up to a month ahead" (d) says what it does, not what it costs.

### 2.2 Patterns, and how each carries to the week and month grids

| Pattern | Who does it | Week and Day grid | Month grid | Verdict |
|---|---|---|---|---|
| **Ghost at the old slot, result in place** | Atlassian: the original stays "dim to 40% opacity" (d, earlier). Motion's dotted Ghost (d). Morgen's pulsing proposals (d). This app's Timeline: a dashed "before" line and ringed moved sessions (`LaneRow.tsx`) | Old slot: a dashed outline in the course colour, no fill, no text but the time. New slot: the block as it will be, with the focus ring the Timeline uses for moved sessions | An arriving chip gets the ring. A day that loses sessions gets "−1" beside its date (§2.3) | **Default** |
| **A path from old to new** | Phosphor's afterglow "illustrates how the knob moved" (d, [Phosphor][phosphor]). This app's `SittingThread` already draws a dashed thread through a session's sittings, with markers for the ones off screen | Only for the session under the pointer or the focus. When the other end is in another week, an edge marker says where: "→ пн 12 янв" | Not needed: a day cell is the unit | **On hover and focus only** |
| **Before/after switch** | Reclaim's Preview Mode switch (d) | **Было / Стало** in the preview panel. Use Apply's motion between the two states | The same | **Second view.** It shows how the week will feel, but loses which block went where |
| **Split view** | Google's Day view can draw each calendar "in its own dedicated column rather than have them overlap" (d, [Find a time][gc-find]). Outlook lays attendees out in rows (k) | Two weeks side by side halve each column. Columns stop at 101 px (`MIN_COLUMN`), so a 14-column split scrolls sideways even at 1440 px | Two months at half size | **Reject** for the grids. The Timeline is already the whole-course view |
| **A change list linked to the grid** | Reclaim's review dialog, one row per change (d). Jira's Review changes and Project for the web's task history (d, earlier) | Grouped by week. Pointing at a row lights its ghost and block; choosing it steps the grid to that week and focuses the block | Grouped by day | **Yes.** It replaces the 8-row cap |
| **A staged draft with Apply and Discard** | Reclaim, Morgen, Jira (d). This app's Timeline: **Черновик**, **Просмотреть**, **Отбросить**, **Применить** (`DraftBar.tsx`) | A panel docked beside the grid | The same | **Yes.** The dialog becomes a panel while it previews |

**The modal is the blocker.** `Modal` is "A native `<dialog>` opened with `showModal()`: the page behind it is inert"
(`packages/ui/src/modal.tsx`). The **Перепланировать** dialog opens `size="wide"`, so the grid is covered and cannot
be read. While it previews, it has to be a non-modal panel. On a wide screen that is the Plan page's side column, where
**Сейчас** lives. On a phone it is a bottom sheet holding the summary, the week strip and **Применить**, with the grid
above it.

### 2.3 Scaling to 27 moved sessions over six weeks

**The real sizes.** From `GET /api/plan`, counting open study and lab sessions from today:

| Course | Open sessions | Weeks they span |
|---|---|---|
| Certified Partner Specialist: Gemini Agent Development | 27 | 4 (5–23 Dec) |
| Hugging Face: AI Agents Course | 26 | 6 (4 Jan – 9 Feb) |
| Hugging Face: LLM Course | 35 | 8 (4 Jan – 22 Feb) |
| Practical Python | 30 | 10 (4 Jan – 9 Mar) |

A re-balance of the Agents course moves up to about 4–5 sessions a week. Drawn as ghost and block, that is 8–10 marks
in one week, which a week grid holds. Twenty-seven sessions at once does not fit one picture. The eye tracks about four
moving things: "It is commonly reported that observers can track approximately four targets" (d, [Howe et al.
2010][mot], citing Pylyshyn and Storm 1988).

So each surface carries one level:

1. **The visible week carries the detail.** Ghosts and blocks for that week only.
2. **A strip of weeks carries the overview.** One chip per week the change touches: "−2 +3", the week's hours before
   → after against 12 h, and the rule that binds (§2.5). A chip steps the grid to its week. A stepper,
   **‹ Неделя 2 из 6 ›**, walks only the weeks with changes.
3. **The month carries the shape.** Month shows three chips a day and then **ещё N** (`MonthGrid.tsx`, `SHOWN = 3`),
   so it gets counts, not ghosts: a ring on arriving chips, "−1" on days that lose sessions, and each week row ending
   in its hours before → after.
4. **The list carries every row.** All 27, grouped by week, in a scrolling group. Today `PlanDiffList` shows 8 and then
   **ещё 19** (`SHOWN = 8`), so 19 moves are never shown.
5. **The Timeline carries the course.** A link, **Показать на шкале**, opens the same change as a Timeline draft,
   which already draws it.
6. **Paths, one at a time.** Heer and Robertson's first rule for following a change is "Minimize occlusion" (d,
   [Heer][heer]). Twenty-seven arrows would cross.

### 2.4 Apply: how it should move

**Show the outcome at once, then explain it.** Phosphor's rule: "Phosphor objects show the outcome of their transition
instantly; at the same time they explain their change in retrospect." Its two user studies "report significant
performance benefits for phosphor objects" (d, [Phosphor][phosphor], UIST 2006). Here that means each old slot keeps a
fading ghost after **Применить**. Each moved block also keeps a small "changed" mark until the next change, the way
Microsoft Project's change highlighting "will persist until you make another change or save" (d, earlier).

**Do not wait for the server.** `preview.after` is already in memory when **Применить** is pressed, so the new layout
is known before the save returns. Render it at once, animate, and roll back with a message if the save fails. The
dialog's `onApply` already rejects with a reason when the changes cannot be stored.

**FLIP or View Transitions.**

- FLIP is "First, Last, Invert, Play". Invert means applying "`transform`s and `opacity` changes to reverse, or invert,
  them", and the technique is a "perfect fit" for "Animations that can be remapped to `transform` and `opacity`
  changes". Its budget: "There is a window of 100ms after someone interacts with your site where you're able to do
  work without them noticing." Measuring "forces a sync layout, so be careful" (d, [Paul Lewis][flip]).
- A same-document view transition snapshots the elements that carry a `view-transition-name`. "The snapshot of the old
  UI state is a static image", the new one is live, and the default is a cross-fade (d, [MDN][mdn-vt]). Names must be
  unique: "If two rendered elements have the same `view-transition-name` at the same time, the `ViewTransition.ready`
  `Promise` will reject and the transition will be skipped." `match-element` names elements automatically for
  same-document transitions (d, [MDN][mdn-vtn]). `view-transition-class` "deduplicates animation styles" (d,
  [Chrome][cr-vt]), so one rule styles every moved block. Both are "Baseline 2025" (d, [MDN][mdn-vtc]).
- While the update callback runs, "the page is frozen, so delays here should be kept to a minimum", and network work
  "should be done before calling `.startViewTransition()`" (d, [Chrome][cr-vt]). That fits the optimistic render
  above.
- React's `<ViewTransition>` activates only for updates in a Transition, `<Suspense>` or `useDeferredValue`. For list
  reorders it advises keyed items, not shared names, because a pair "would not trigger if one side was outside the
  viewport". The page does not say whether it is stable; its sandboxes pin `19.3.0-canary` (d, [React][react-vt]). The
  repo is on React 19.3.1. It already runs view transitions through TanStack Router's `viewTransition`, with the types
  `lc-slide`, `lc-forward`, `lc-back` and `lc-axis-y` on one named group, `lc-calendar` (`apps/web/src/routes/index.tsx`,
  `packages/ui/src/theme.css`).

**Which.** A moved block changes day column, so it is a new element in a new parent. A view transition handles that
without measuring; FLIP would need a map by uid. So use a view transition with a name per moved block in the visible
week. Two risks:

- A session past midnight is drawn in both day columns. Two parts with one name skip the whole transition, so name
  each part by uid and day.
- The calendar's own `lc-calendar` slide must not run in the same transition.

Blocks that leave the visible week fade into their ghost and an edge marker such as "→ 3 на следующей неделе". Blocks
that arrive from another week rise in with the existing `lc-rise`.

**Timing and order.** From Heer and Robertson's experiments (d, [Heer][heer], IEEE InfoVis 2007):

- Their rules include "Group similar transitions", "Minimize occlusion", "Maximize predictability" (slow-in,
  slow-out), "Use simple transitions" and "Use staging for complex transitions".
- On timing: "we endorse the use of staged animation for scatter plots, but recommend timing each stage around a full
  second, rather than around a half-second each". Robertson et al. "recommend transition times around 1 second".
- On stages: "simple staging proved beneficial, though the advantages are not overwhelming". The results "discourage
  the use of complex multi-stage transitions, favoring simple staging over aggressive 'do one thing at a time'
  staging".
- On order: in their sort animation, "staggering, issuing small delays in movement onset to subsequent elements",
  made "small but noticeable decreases in the amount of overlap".

So, at most two stages. First the blocks travel to their new slots in course order, slightly staggered. Then the old
slots' afterglow fades. Moving in course order reads as "the course slid", which is true: a re-balance keeps the
sessions' order (RB-order). A course moves as one group in one colour, which is the "Group similar transitions" rule.

**Reduced motion.** WCAG 2.3.3 (AAA): "Motion animation triggered by interaction can be disabled, unless the animation
is essential". `prefers-reduced-motion` (C39) is a sufficient technique (d, [W3C][wcag-233]). Chrome adds that reduced
motion "doesn't mean the user wants *no motion*"; choose "a more subtle animation, but one that still expresses the
relationship between elements" (d, [Chrome][cr-vt]). `theme.css` already turns every view transition off under
`reduce`. The reduced form is no travel: the ghosts appear and fade by opacity, and the changed marks stay.

**The Undo bar names the result.** `UndoBar` already floats for 8 s with a label, **Отменить** and **История**. Its
label for a re-balance should carry the price, for example "Перераспределено: 27 занятий · окончание 21 дек (было
24 дек)", plus **Показать** to bring the ghosts back. Undo should run the same animation in reverse, which is X5's
"FLIP for undo".

### 2.5 Reasons that read, and the room

The solver already answers "why" at three levels. Today all three are text in the dialog.

| Level | What the app has | Where it shows today | Where it should show |
|---|---|---|---|
| Per session | `report.causes`: past, not a study day, day off, outside hours, slot taken, or pace (RB-why-moved) | A note under each of the first 8 rows: **время занято**, **стояло в выходной**, **чтобы держать темп** | On the ghost, where the session left from. Pace is the common case: say it once in the summary, and put only the other causes on ghosts |
| Per week or day | `report.reasons`: `full-weeks` runs, `days-off`, `day-limit`, `late`, `no-lab-block`, `limit`, `not-proven` | A bullet list under the summary | Full weeks on their chip in the week strip. The day limit on its day header. Days off with the grid's existing hatched `DAY_OFF` style |
| Per option | `options`: **Больше 12 ч в неделю**, Saturday, the weekend, an hour longer, each with its own report | **Что даст больше**, or behind **Как закончить раньше?** | Inline with the rule it lifts, for example "Недели 11 янв – 1 фев заполнены · Больше 12 ч в неделю → конец 18 дек [Использовать]" |

**Show the room** (Open item 5: "For each week, show the hours needed against the hours available, and which rule
binds"). For each week of the change, the strip shows four numbers:

- the hours of other courses, `fixed_w`;
- this course's hours before → after;
- what is left of the budget, `left_w = max(0, budget − fixed_w)`;
- the free hours inside the study windows, the sum of `cap_d` over the week's days.

The room is the smaller of the last two, and the day limit marks its days. The rule that binds is whichever of these
is smaller: **бюджет**, **часы учёбы**, **предел дня**, or **выходные** when days off take the week.

`roomOf` is pure and exported from `@lc/plan-domain/rebalance`, so a client could compute it. But the solver's room
also counts the person's busy calendar, so return `room.weeks` and the window hours with the report instead. One
source keeps the strip and the solver agreeing.

**The live plan shows why this matters.** The weeks of 11 Jan to 1 Feb already hold 12 h of 12: HF LLM 5 h, HF Agents
5 h and Practical Python 2 h each week. A re-balance of any of the three meets `full-weeks` there. The strip would
show it before the solver is asked. The Timeline's **Часов в неделю** row (`TimelineLoad.tsx`) already draws the hours
part, with **было** ticks and a dashed budget line. The room is the missing half.

### 2.6 What learning-curve has already

- **The data.** `previewUpdate(plan, changes)` returns `after`, `diff` (added, removed, changed with before and after),
  `overBudget` and `warnings` (`packages/plan-domain/src/protocol/update.ts`). `rebalanceChange` turns a result into
  one `events.move` step (RB-one-step). The report carries `finish`, `finishBefore`, `peakWeek`, `overWeeks`, `moved`,
  `late`, `unplaced`, `reasons` and `causes`.
- **The dialog.** `RescheduleDialog.tsx` shows the priced summary ("Окончание: … (было …) · … занятий переносятся ·
  … после дедлайна"), the reasons, the options and then `PlanDiffList`. It is a modal.
- **The Timeline draft.** `LaneRow.tsx` draws the course as it was as a dashed line, rings moved sessions in the focus
  colour, and shows a day delta. `TimelineLoad.tsx` draws hours a week against the budget, with a **было** tick.
  `DraftBar.tsx` has **Черновик · Курсов: … · занятий: …**, **Просмотреть**, **Отбросить** and **Применить**;
  `AppliedBar` has **Применено изменений: …** and **Отменить**.
- **The week grid's own vocabulary.** A dashed slot with a focus tint for an event not yet stored (`data-draft`). A
  lifted copy with a focus ring while dragging (`data-carried`). The thread with edge markers (`SittingThread.tsx`).
  The hatched day off (`DAY_OFF`).
- **Undo.** Every stored change is one step of `PlanHistory`. `UndoBar` names the last step.

#### Conclusion

**What.** Ranked:

1. Dock the preview beside the grid, and link a complete change list to it, grouped by week (V3 and the panel part of
   V1).
2. Ghost and block on the Week, Work week and Day grids, with a path for the focused session only (V1).
3. A strip of the weeks the change touches, with the room and the rule that binds (V2).
4. Reasons where they bind: causes on ghosts, rules on weeks and days, the lifting option next to the finish (V7).
5. **Применить** that shows the result at once, then a staged view transition of about a second in the visible week,
   afterglow ghosts and changed marks (V5).
6. Counts in Month (V4), and a **Было / Стало** switch (V6).

**Why.** Every product read either explains after the fact (Motion, Sunsama, Reclaim's agents and change log) or
stages a proposal without showing where things came from or why (Reclaim, Morgen, Akiflow, Jira). learning-curve's
solver already returns, for every session, where it was, where it goes and why. It also prices the result and the
alternatives. Showing that on the grid before **Применить** is something no product read offers: "here is how your
weeks bend, here is why, here is what more room would buy". A split view is rejected because the columns would fall
below their minimum width. A plain before/after switch is kept as a second view, because it loses which block went
where.

**How.** See V1–V7 under Concepts. The first step is S: make the dialog non-modal while it previews, and drop the
8-row cap.

## 3. X12: keys and touch for the current session

### 3.1 The daily actions

A study day has one to three sessions (the owner's 1–3 courses a day, `growing-plan-research.md` §6). Around each
session the learner:

1. starts it in Focus: **Начать в фокусе**;
2. opens the course: **Открыть курс**;
3. marks it done: **Выполнено** (or finishes it in Focus, which logs the time);
4. sometimes skips it: **Пропустить**;
5. sometimes pushes it: **Перенести в ближайшее свободное время**.

Where they are today:

- **Сейчас / Дальше** has **Начать в фокусе**. Each **Сегодня** row has a timer button and a ⋯ menu with
  **Выполнено**, **Пропустить** and **Перенести в ближайшее свободное время** (`NowNext.tsx`). The event card has
  done, skip, Focus and **Открыть курс** (`EventDialog.tsx`). Focus has **Открыть курс**.
- **Done asks a question.** `done(uid)` opens the log dialog for the time the session took (`PlannerPage.tsx`,
  `setLogDone`). Skip is a single patch. Both are one undo step.
- **No key acts on a session.** A focused block takes Alt+arrows to move, Alt+Shift+↑↓ to resize, and Delete
  (`WeekGrid.tsx`, `keyDown`). The Plan page binds D, W, M, Y, L, T, N, H, C, F, X, 5, +, −, ?, E and Shift+F, plus
  ⌘K and / for the palette. Timeline, Focus and Progress bind only E and Shift+F.
- **Pages.** The palette on the Plan page lists **Шкала курсов**, **Фокус** and **Прогресс**
  (`apps/web/src/routes/index.tsx`). The other three pages have no palette.

### 3.2 What other apps bind them to

| Action | Google Calendar | Gmail | Todoist | Linear | Superhuman | Things 3 (Mac) | GitHub | learning-curve |
|---|---|---|---|---|---|---|---|---|
| Done | — | `e` archive | `E` "Complete focused task" | — | `E` Mark Done (s) | ⌘K "Complete selected item" | — | none |
| Postpone | — | `b` snooze | `T` set date | — | `H` Remind Me (s) | ⌘T Today, ⌘E This Evening, ⌘O Someday | — | Alt+arrows on focus |
| Open | `e` details | `o` or Enter | Enter | — | — | Return | — | Enter or Space on a block |
| Undo | `z` | `z` | — | — | — | — | — | ⌘Z |
| Pages | `g` is "Specific date" | `g` then `i`, `g` then `l` | `G` then `T`, `U`, `I` | `G` then `I`, `G` then `M` | G-chords (s) | ⌘1 … ⌘6 | `G` then `C`, `I`, `P`, `A`, `W`, `N` | palette on Plan only |
| Search, palette | `/` | — | ⌘K "Open Quick Find" | ⌘K | ⌘K (s) | Type Travel | — | ⌘K, `/` on Plan |
| List of keys | `?` | `?` | `?` | `?` | — | — | — | `?` |
| Off or remap | "Enable keyboard shortcuts" checkbox | "Keyboard shortcuts on", and "Custom keyboard shortcuts": "One key can refer to only one action" | Not documented | Not documented | — | "custom keyboard shortcuts for any command visible in Things' menus", in macOS System Settings | "Character keys" checkbox | **none** |

Sources: [Google Calendar][gc-keys], [Gmail][gm-keys], [Todoist][td-keys], [Linear][ln-nav], [Superhuman (s)][sh-keys],
[Things][th-keys], [GitHub][gh-keys], [GitHub settings][gh-a11y]. All (d) except Superhuman, whose help centre
refused the fetch.

What this says:

- **`E` for done is the web convention:** Todoist, Superhuman, and Gmail's archive, which works as "done". Here `E`
  is **Развернуть** on all four pages.
- **Web apps with single letters give an off switch:** Gmail, Google Calendar, GitHub. Things avoids the question by
  using ⌘.
- **G-chords appear where there are many places to go:** Gmail labels, GitHub tabs, Todoist views, Linear. Google
  Calendar, which the owner names as the model, uses `g` for a date.
- **Apple:** "Define custom keyboard shortcuts for only the most frequently used app-specific commands", and "don't
  repurpose standard keyboard shortcuts for custom actions" (d, [HIG Keyboards][hig-keys]).

### 3.3 WCAG 2.1.4, 2.5.1 and 2.5.7

**2.1.4 Character Key Shortcuts (Level A)** (d, [W3C][wcag-214]). "If a keyboard shortcut is implemented in content
using only letter (including upper- and lower-case letters)…", then one must hold:

- **Turn off:** "A mechanism is available to turn the shortcut off";
- **Remap:** "A mechanism is available to remap the shortcut to include one or more non-printable keyboard keys (e.g.,
  Ctrl, Alt)";
- **Active only on focus:** "The keyboard shortcut for a user interface component is only active when that component
  has focus."

The Understanding document adds three points:

- It covers sequences: it applies "to situations where a shortcut is based on a _sequence_ of character keys".
- It covers Shift: "What matters is that a shortcut relies on a printable character", with Shift+/ for `?` as its
  example.
- It does not cover keys that work only inside a focused component: "This success criterion doesn't affect components
  such as listboxes and drop-down menus."

The sufficient technique is G217, a way "to remap or turn off character key shortcuts".

**The app today fails 2.1.4.** D, W, M, Y, L, T, N, H, C, F, X, 5, +, −, ?, E and Shift+F are page-level, and none
can be turned off or remapped. `useShortcuts` ignores them while the person types or a dialog is open
(`packages/ui/src/shortcuts.ts`), but that is not one of the three options. The fix is G217's: a setting, as GitHub's
**Character keys** does it: "You can disable character key shortcuts, while still allowing shortcuts that use modifier
keys" (d, [GitHub][gh-keys]). ⌘K, ⌘Z, Alt+arrows and the keys on a focused session keep working.

**Keys on a focused session are exempt,** so the daily actions can be single letters without a setting. Two limits:

- **Space and Enter stay "open".** A block is a `<button>`, and for a button "Space: Activates the button" and "Enter:
  Activates the button" (d, [APG][apg-button]). The experience review's first guess, Space for done, would break that.
- **Scoped keys override page keys only while a session has focus.** The block's `onKeyDown` stops the event, as
  Alt+arrows already do.

**The keys do not fire in a Russian layout.** `useShortcuts` builds the key from `e.key.toLowerCase()`. In ЙЦУКЕН the
D key gives `в`, so `d` never matches (code read, not tested in a browser). MDN: `code` "represents a physical key on
the keyboard (as opposed to the character generated by pressing the key)", a value "that isn't altered by keyboard
layout" (d, [MDN][mdn-code]). The fix: match `key` first, and fall back to `code` (`KeyD`) when `key` is not a Latin
letter. Keep `key` for `?`, `+` and `-`. The shortcut sheet still shows the Latin letter, which Russian keycaps carry
(k).

**2.5.1 Pointer Gestures (Level A).** "All functionality that uses multipoint or path-based gestures for operation can
be operated with a single pointer". A swipe counts: the document names "swiping/"flicking"" as a path-based gesture.
Its carousel example keeps forward and back buttons beside the swipe (d, [W3C][wcag-251]).

**2.5.7 Dragging Movements (Level AA).** "All functionality that uses a dragging movement for operation can be achieved
by a single pointer without dragging". "Achieving keyboard equivalence for a dragging operation does not automatically
meet this success criterion". The alternative "can't exclusively rely on a path-based gesture, such as swiping or
'flicking'". Its examples include a menu that moves a selected item and arrow buttons (d, [W3C][wcag-257]). The week
grid's drag has single-pointer alternatives already: the event card's move and nudge controls (`EventMoveTo.tsx`,
`EventNudge.tsx`) and **Перенести в ближайшее свободное время**.

### 3.4 Touch

What the platforms and apps do:

- **Apple.** A swipe's common action: "Reveal actions and controls; dismiss views; scroll". "Use shortcut gestures to
  supplement standard gestures, not replace them." "Give people more than one way to interact with your app." (d,
  [HIG Gestures][hig-gestures])
- **Things for iPhone.** "Swipe right to bring up **When** and decide when you'll start a to-do." "To select a to-do,
  swipe it to the left." The page describes no swipe that completes a to-do; a checklist item is completed with "Tap
  the circle in front to complete it" (d, [Things][th-touch]).
- **Todoist.** Swipe left and right are set by the person: Complete, Schedule, Delete, Reminders, or Select (Android
  only) (d, [Todoist][td-swipe]).
- **Gmail for Android.** "change the right- or left- swipe to: archive, delete, mark as read/unread, move to a label,
  or snooze messages" (d, [Gmail][gm-swipe]).
- **Android, Compose.** The `SwipeToDismissBox` sample marks an item done on a start-to-end swipe and removes it on
  end-to-start. A background colour and icon show the pending action, and the colour grows with the swipe (d,
  [Android][and-swipe]).
- **Chrome's web guidance.** Build with CSS scroll snap, `mandatory`, not with `touchmove` or `pointermove` handlers,
  because "Main-thread gesture interception blocks compositor-driven scrolling" (d, [reveal][cr-reveal]). "Swiping
  can't be done with a keyboard, a single tap or a screen reader, so each swipe action needs another way to run it."
  "Visible button elements are an accessible alternative way to activate the same functionality". Announce through a
  `role="status"` element that already exists. "consider showing an undo toast after the swipe completes; the gesture
  is fast and easy to trigger by accident" (d, [remove][cr-remove]). Swipe-to-reveal opens "without automatically
  activating any action" (d, [reveal][cr-reveal]).

**Not on the grid.** On a phone the week grid's columns stop at 101 px, so it scrolls sideways (`snap-x`). A finger
scrolls the grid, and picks a block up only after resting on it for 350 ms (`LONG_PRESS`, `WeekGrid.tsx`). A
horizontal swipe on a block would fight both.

**On the rows.** The **Сегодня** list in `NowNext` and the List view's rows are where a swipe fits:

- A full swipe right: **Выполнено**.
- A swipe left reveals **Пропустить**, **Перенести** and **Фокус**, without committing anything.
- The ⋯ menu stays. It is the single-pointer alternative 2.5.1 asks for, and it already exists.
- Every commit gets the Undo bar, which exists, and a status announcement.

Done asks for the time today. On a swipe there are two choices: ask, or mark it done without a time and let the
existing bar collect it later, **Выполненных занятий без времени: N. Темп их не учитывает.**

### 3.5 Is a G-then-letter jump worth it with four pages?

- **Who uses it.** Gmail (`g` then `i`), GitHub (`G` then `C`, `I`, `P`…), Todoist (`G` then `T`, `U`, `I`), Linear
  ("press `G` then `I` to open Inbox, or `G` then `M` to open My Issues") (d). All have many destinations. Google
  Calendar uses `g` for "Specific date" (d).
- **What it saves.** There are four pages (**План**, **Шкала курсов**, **Фокус**, **Прогресс**), each one click away in
  the app bar. The Plan page's palette already reaches the other three.
- **What it costs.** A sequence counts under 2.1.4 (d), so it needs the same off switch.

**Verdict.** It is worth a little, after two other things. First the palette on every page, because Timeline, Focus
and Progress have none. Then `G` then `P`, `T`, `F` or `R`, under the off switch. Whether `G` should instead mean "go
to date", as in Google Calendar, is the owner's call.

#### Conclusion

**What.** A key map in three scopes, a setting, and swipes on rows.

| Key | Scope | Action | Precedent | Collides with |
|---|---|---|---|---|
| Enter, Space | focused session | open the card (native) | APG button; Gmail `o`; Todoist Enter; Things Return | — |
| `E` | focused session | **Выполнено** | Todoist, Superhuman (s), Gmail's archive | **Развернуть** (page-level `E`), which stays when nothing has focus |
| `S` | focused session | **Пропустить** | — | — |
| `P` | focused session; page-level, on **Сейчас** / **Дальше** | **Начать в фокусе** | — | — |
| `R` | focused session | **Перенести в ближайшее свободное время** | Todoist `T`, Superhuman `H`, Gmail `b` | `T` and `H` are taken here |
| `O` | focused session | **Открыть курс** | Gmail `o` opens | — |
| `G` then `P` / `T` / `F` / `R` | page | **План** / **Шкала курсов** / **Фокус** / **Прогресс** | Gmail, GitHub, Todoist, Linear | Google Calendar's `g` |
| all page-level letters | setting | on or off | GitHub, Gmail, Google Calendar | — |

**Why.** Focus-scoped keys need no setting under 2.1.4, and they follow the task-app convention where it does not
collide. The setting closes the Level A gap for the keys that exist. Matching by `code` makes the keys work in the
layout the owner types in.

**How.** See K1–K4 under Concepts.

## Concepts for learning-curve

Each concept names its surface, what backs it, what it replaces, its risk, its size, the edge it gives over the market,
and the decision only the owner can make. V is for X6, K for X12.

### V1. Ghost and block on the week grid

While a move or a re-balance is previewed, the Week, Work week and Day grids draw each moving session twice. A dashed,
unfilled ghost in the course colour sits at its old slot. The block sits at its new slot with the focus ring. Sessions
that stay keep their look. Pointing at or focusing a ghost or a block draws the path between them, using
`SittingThread`'s thread and edge markers ("→ пн 12 янв").

The dialog stops being modal while it previews. On a wide screen it docks into the side column. On a phone it is a
bottom sheet with the summary, the week strip and **Применить**.

| | |
|---|---|
| **Surface** | Plan: Week, Work week, Day. The **Перепланировать** dialog becomes a docked panel while it previews |
| **Backing** | `previewUpdate(...).diff.changed`; Reclaim's preview calendar and change dialog (d); Atlassian's dimmed original (d, earlier); Morgen's pulsing proposals (d); Phosphor (d); `SittingThread` |
| **Replaces** | A modal over an inert grid; the text list as the only view of where sessions land |
| **Risk** | Moving from a modal to a panel changes focus handling. The grid must not take drags meant for the plan while a draft is shown. Sessions past midnight are drawn in two columns |
| **Size** | M |
| **Competitive edge** | No calendar product read draws a computed change of many sessions as old → new on the grid before you accept. Reclaim swaps whole calendars; Morgen pulsates proposals |
| **Decision** | While previewing, may the person drag a proposed block to adjust it, as Morgen allows, or is the preview read-only until **Применить**? |

### V2. The weeks of the change, with their room

A strip of the weeks the change touches, one chip per week:

- moves out and in: "−2 +3";
- the week's hours before → after, against 12 h;
- the rule that binds, as an icon and a word: **бюджет**, **часы учёбы**, **предел дня**, **выходные**.

**‹ Неделя 2 из 6 ›** walks the weeks with changes, and a chip steps the grid to its week. Without a preview, the same
strip is "show the room": each week's room for the course is the smaller of the budget left and the free hours in the
study windows, with the day limit marked on its days.

| | |
|---|---|
| **Surface** | The preview panel on Plan. On its own: under the Week toolbar, or in the Timeline's course panel |
| **Backing** | `weekLoads` (before and after); `roomOf` (`left_w`, `fixed_w`, `cap_d`, `limited`); the reasons `full-weeks`, `day-limit` and `days-off`; `TimelineLoad`. Sunsama's "predicted workload timeline" (d), ClickUp's weekly capacity (s), Jira's capacity window (d) |
| **Replaces** | "самая загруженная неделя — N ч" and the reasons list as the only account of load |
| **Risk** | The room on screen must match the solver's, which counts the busy calendar: return it with the report rather than compute it twice |
| **Size** | M |
| **Competitive edge** | Load shows in team workload tools or after the fact; no calendar puts each week's room beside a proposed change. It answers the owner's 1 Dec ask: "add transparency how user could orginize his time to achieve the goals" |
| **Decision** | Should the room show all the time on the Week view, or only in a preview and in the course panel? |

### V3. The change list, linked and complete

`PlanDiffList`, grouped by week, with every row in a scrolling group and no 8-row cap. Each row carries its cause when
the cause is not pace. Pointing at a row lights its ghost and block. Choosing it steps the grid to that week and
focuses the block. The Timeline's **Просмотреть** uses the same list.

| | |
|---|---|
| **Surface** | The preview panel; the Timeline's review dialog |
| **Backing** | Reclaim's per-change review (d); Jira's Review changes and Project for the web's history (d, earlier) |
| **Replaces** | **ещё 19** after 8 rows |
| **Risk** | 27–35 rows need a scroll region inside the panel, and a keyboard order that follows the weeks |
| **Size** | S |
| **Competitive edge** | A reason on each row before accepting. Reclaim explains one event at a time, afterwards (s) |
| **Decision** | Reclaim lets you discard single changes. For a re-balance that would break RB-all-or-nothing and the order of sessions. Recommended: no per-row discard for a re-balance, only for a Move. Agree? |

### V4. Month: counts per day

In Month, an arriving session's chip gets the focus ring. A day that loses sessions shows "−1" in the course colour
beside its date. Each week row ends with its hours before → after. Pointing at a ringed chip rings the day it came
from.

| | |
|---|---|
| **Surface** | Month |
| **Backing** | `MonthGrid` (`SHOWN = 3`, then **ещё N**); `MonthThread` |
| **Replaces** | Nothing: Month shows no preview today |
| **Risk** | Three chips a day; the counts must not hide **ещё N** |
| **Size** | S (after V1) |
| **Competitive edge** | As V1, for the longer view |
| **Decision** | — |

### V5. Apply you can follow

On **Применить**:

1. Render `preview.after` at once.
2. In the visible week, moved blocks travel to their new slots by view transition, in course order, slightly
   staggered, in about a second, with slow-in and slow-out.
3. Old slots keep a ghost that fades.
4. Moved blocks keep a small "changed" mark until the next change.
5. Blocks that leave the week fade into an edge marker.
6. The Undo bar says "Перераспределено: 27 занятий · окончание 21 дек (было 24 дек)", with **Отменить** and
   **Показать**.

With reduced motion there is no travel: the ghosts appear and fade by opacity, and the marks stay. Undo runs the same
motion in reverse.

| | |
|---|---|
| **Surface** | Plan grids; the Timeline lanes can use the same tokens |
| **Backing** | FLIP (d); View Transitions, `match-element`, `view-transition-class` (d); Chrome's frozen-page note (d); Phosphor (d); Heer and Robertson on staging, about 1 s a stage, and staggering (d); about four tracked objects (d); WCAG 2.3.3 with C39 (d); the existing view-transition types in `theme.css` |
| **Replaces** | Redrawing everything at once, so the eye cannot see what moved (X5) |
| **Risk** | A duplicate `view-transition-name` (a session past midnight) skips the whole transition. A save that fails after the optimistic render must roll back visibly. The `lc-calendar` slide must not run in the same transition |
| **Size** | S–M |
| **Competitive edge** | Sunsama names what moved in a message. Motion and Reclaim move things with no trace on the grid. Here the eye sees the plan bend |
| **Decision** | How long should "changed" marks stay: until the next change (as Microsoft Project), until the end of the day, or until the week has been looked at? |

### V6. Было / Стало

A two-state switch in the preview panel flips the grid between the plan as it is and as it would be, with V5's motion
between them. A key held while the panel has focus does the same. It answers "how will my week feel", while V1 answers
"what moved".

| | |
|---|---|
| **Surface** | The preview panel |
| **Backing** | Reclaim's Preview Mode switch (d) |
| **Replaces** | — |
| **Risk** | Without ghosts, which block went where is lost: keep V1 as the default view |
| **Size** | S (after V1 and V5) |
| **Competitive edge** | Reclaim has only this view; here it is the second one |
| **Decision** | — |

### V7. Reasons where they bind

- Non-pace causes on the ghosts: **стояло в выходной**, **время занято**, **стояло вне часов учёбы**.
- The binding rule on the week chip (V2), and on the day header for a day limit or a day off.
- The finish line says why it is not sooner, and offers the priced option that would lift the rule: "Окончание: пн,
  21 дек · недели 11 янв – 1 фев заполнены · Больше 12 ч в неделю → конец 18 дек [Использовать]".

| | |
|---|---|
| **Surface** | The preview panel and the grid |
| **Backing** | `report.causes`, `report.reasons`, `options`; Motion's states and ETA hover (d); Reclaim's change log (s); Morgen's and Jira's general factors (d) |
| **Replaces** | Reasons as a bullet list under the summary |
| **Risk** | Clutter. Show causes only for non-pace moves, and at most one rule a week |
| **Size** | S (after V1 and V2) |
| **Competitive edge** | Reasons per item and per week, before accepting, each paired with what would change them. No product read does this |
| **Decision** | — |

### K1. Character keys: an off switch, and any layout

Settings gets **Клавиши-буквы**, on by default. Off disables every page-level key without a modifier: D, W, M, Y, L,
T, N, H, C, F, X, 5, +, −, ?, E, Shift+F, and any G-chord. ⌘K, ⌘Z, Alt+arrows and the keys on a focused session keep
working. `useShortcuts` falls back to `event.code` when `event.key` is not a Latin letter, so D works in ЙЦУКЕН.
**Горячие клавиши** shows whether the letters are on.

| | |
|---|---|
| **Surface** | Settings; `packages/ui/src/shortcuts.ts`; `ShortcutsDialog` |
| **Backing** | WCAG 2.1.4 and G217 (d); GitHub's "Character keys", Gmail's "Keyboard shortcuts on", Google Calendar's "Enable keyboard shortcuts" (d); MDN `code` (d) |
| **Replaces** | Keys that cannot be turned off, and that stay silent in a Russian layout |
| **Risk** | A `code` fallback maps physical keys: keep `key` for `?`, `+` and `-` |
| **Size** | S |
| **Competitive edge** | None. It is hygiene: Level A, and keys that work in the owner's layout |
| **Decision** | Keep the switch per device, or in the plan's settings? |

### K2. Keys on the session

When a session has focus (a week block, a month chip, a List row, a **Сегодня** row, the **Сейчас** card):

- `E` **Выполнено**;
- `S` **Пропустить**;
- `P` **Начать в фокусе**;
- `R` **Перенести в ближайшее свободное время**;
- `O` **Открыть курс**.

Enter and Space keep opening the card. A page-level `P`, under K1's switch, starts the session shown in **Сейчас** or
**Дальше**. The keys appear beside each item of the session's ⋯ menu and in **Горячие клавиши**.

| | |
|---|---|
| **Surface** | `WeekGrid` `keyDown`, `MonthGrid`, `AgendaList`, `NowNext`, `ShortcutsDialog` |
| **Backing** | Todoist `E` and `T`, Gmail `e`, `o`, `b`, Things ⌘K and ⌘T, Superhuman `E` and `H` (s); WCAG 2.1.4's focus scope (d); the APG button keys (d) |
| **Replaces** | Nothing: no key acts on a session today |
| **Risk** | `E` still expands the page when nothing has focus. Done opens a question about the time |
| **Size** | S |
| **Competitive edge** | Calendars (Google, Outlook) have no "done"; task apps have no calendar. This sits on both |
| **Decision** | `E` for done on a focused session, as the market does, with **Развернуть** kept when nothing has focus? Or move **Развернуть** to Shift+E? And should a key or a swipe ask for the time, or mark the session done and leave the time to the unlogged bar? |

### K3. A palette on every page, then G-chords

⌘K on Timeline, Focus and Progress, with the page jumps and K2's actions for the current session. Then `G` then `P`,
`T`, `F` or `R`, under K1's switch.

| | |
|---|---|
| **Surface** | Timeline, Focus, Progress; the shell |
| **Backing** | Linear, GitHub, Todoist, Gmail (d); Google Calendar's `g` for a date (d) |
| **Replaces** | Tab to the app bar as the only key path between pages |
| **Risk** | A sequence needs a short wait for the second key, and the off switch (2.1.4) |
| **Size** | S |
| **Competitive edge** | None: parity |
| **Decision** | `G` for pages, or `G` for "go to date" as in Google Calendar? |

### K4. Swipes on rows

On the **Сегодня** rows and the List rows, a full swipe right marks a session **Выполнено**. A swipe left reveals
**Пропустить**, **Перенести** and **Фокус** without committing. Build it on CSS scroll snap. The ⋯ menu stays, and every
commit shows the Undo bar and is announced. There is no swipe on grid blocks.

| | |
|---|---|
| **Surface** | `NowNext` (**Сегодня**), `AgendaList` |
| **Backing** | Apple HIG (d); Things, Todoist and Gmail swipes (d); the Compose sample (d); Chrome's swipe guides (d); WCAG 2.5.1 (d) |
| **Replaces** | The ⋯ menu as the only touch path |
| **Risk** | A swipe competes with vertical scroll. On a phone, **Сегодня** sits low on the page today (X11) |
| **Size** | S–M |
| **Competitive edge** | Parity with task apps, on a calendar |
| **Decision** | Is the phone a real surface for the plan (`experience-review.md` §7, question 3)? If not, K4 waits for that answer |

### Ranked table

Ranked by `.claude/skills/planner-scheduling/trajectory.md`: the owner's asks first, oldest first; then what can corrupt
data; then what blocks a stated goal; then polish. Inside a rank, the smaller item that unblocks a bigger one goes
first. K1 goes first because it fixes keys that exist and may not work for the owner, at size S.

| Rank | Concept | Surface | Size | Depends on | Why here | Decision |
|---|---|---|---|---|---|---|
| 1 | K1 Off switch, any layout | Settings, all pages | S | — | A Level A gap and possibly silent keys, in what exists | Per device or in the plan |
| 2 | V3 Linked, complete change list | Preview panel | S | — | Unblocks V1; ends the 8-row cap | Per-row discard |
| 3 | V1 Ghost and block on the grid | Week, Day | M | V3 (panel) | The owner's ask quoted in `timeline-preview-research.md`: "it is not clear what would change, how it looks now, and how it will look"; Open item 10 | Editable preview |
| 4 | V2 Weeks with their room | Preview panel, Week, course panel | M | — | The owner's 1 Dec ask for transparency; Open item 5 | Always shown or on demand |
| 5 | V7 Reasons where they bind | Preview panel, grid | S | V1, V2 | Makes the solver legible | — |
| 6 | V5 Apply you can follow | Plan grids, Timeline | S–M | V1; X5's motion tokens | Re-balance is the heart of the app | How long marks stay |
| 7 | K2 Keys on the session | Grids, lists, **Сейчас** | S | K1 | Daily actions | `E`, and asking for the time |
| 8 | V4 Month counts | Month | S | V1 | Long view | — |
| 9 | V6 **Было / Стало** | Preview panel | S | V1, V5 | Second view | — |
| 10 | K3 Palette everywhere, G-chords | Timeline, Focus, Progress | S | K1 | Parity | `G` for pages or for a date |
| 11 | K4 Swipes on rows | **Сегодня**, List | S–M | X11 answer | Only if the phone is used | Phone or not |

V1, V2, V5 and V7 together are the differentiator. Together they are an M–L stage, the experience review's stage 4.

## Method and limits

### Method

- **The repository.** I read `docs/experience-review.md`, `docs/timeline-preview-research.md`,
  `docs/growing-plan-research.md` (format), `docs/rebalancing.md`, `docs/specs/rebalance.md`, the re-balance leaf of the
  `planner-scheduling` skill and its `trajectory.md`.
- **The code.** Read by hand:
  - `RescheduleDialog.tsx`, `PlanDiffList.tsx`;
  - `WeekGrid.tsx` (draft, carried, `keyDown`, touch), `SittingThread.tsx`, `MonthGrid.tsx`;
  - `LaneRow.tsx`, `TimelineLoad.tsx`, `TimelinePage.tsx`, `DraftBar.tsx`, `DraftReview.tsx`,
    `use-timeline-draft.ts`;
  - `protocol/update.ts`, `rebalance/report.ts`, `rebalance/room.ts`, `rebalance/types.ts`;
  - `packages/ui/src/shortcuts.ts`, `modal.tsx`, `theme.css` (view transitions);
  - `build-actions.tsx`, `ShortcutsDialog.tsx`, `NowNext.tsx`, `UndoBar.tsx`, `session-actions.ts`;
  - `apps/web/src/routes/index.tsx`, and the Russian messages in `packages/i18n/messages/ru.json`.
- **The live plan.** One `GET /api/plan`, counted with a short Python script in the scratchpad: open sessions per
  course, their weeks, and study hours per week. No re-balance was asked: its POST was not allowed, so the moves per
  week in §2.3 are open sessions, not solver output.
- **Web pages** were read with WebFetch on 2026-12-05. The Heer and Robertson PDF did not decode as text, so it was read
  as page images. Apple's HIG pages render in the browser only; they were read through the JSON the page itself loads
  (`/tutorials/data/design/human-interface-guidelines/<page>.json`). Chrome's guides were read in their `.md.txt` form.

### Exact queries (WebSearch)

1. `Reclaim.ai help Preview Mode planner review apply changes`
2. `Motion help auto-scheduling reschedule tasks calendar "Could not fit" what moved`
3. `Morgen AI Planner docs review proposed plan accept`
4. `Akiflow help auto-schedule tasks time slots calendar`
5. `Sunsama help auto-schedule tasks calendar timebox`
6. `usemotion.com help "Resolve issues" past due tasks rescheduled`
7. `support.google.com calendar "Find a time" "suggested times" guests schedules`
8. `support.microsoft.com Outlook Scheduling Assistant find a time new Outlook`
9. `support.atlassian.com plans how does the auto-scheduler work capacity sprint bar over capacity`
10. `Clockwise help "Schedule Assist" proposals preview calendar`
11. `Reclaim help habits rescheduled "at risk" notification smart meetings moved calendar color`
12. `help.reclaim.ai smart meeting "change log" why moved skipped`
13. `linear.app docs keyboard shortcuts "G then" navigation command menu`
14. `Superhuman help keyboard shortcuts Mark done E remind H go to inbox G I`
15. `culturedcode.com support Things keyboard shortcuts Mac complete to-do`
16. `todoist help keyboard shortcuts complete task e go to today g t`
17. `culturedcode Things iPhone gestures swipe right left to-do support`
18. `todoist help swipe actions mobile customize swipe left right complete schedule`
19. `material design 3 gestures swipe "swipe to dismiss" list item guidance accessibility alternative`
20. `Sunsama help daily planning planned time workday overcommitted warning total planned hours`
21. `ClickUp help Workload view capacity per week over capacity red`
22. `Heer Robertson 2007 "Animated Transitions in Statistical Data Graphics" pdf staging`
23. `Baudisch Phosphor "Explaining Transitions in the User Interface Using Afterglow Effects" UIST 2006 pdf`
24. `Pylyshyn Storm 1988 tracking multiple independent targets "parallel tracking mechanism" Spatial Vision abstract`
25. `support.google.com Gmail app swipe actions change settings archive delete mark as read snooze`

### What could not be accessed, or came only from a snippet

- **Superhuman:** its help centre answered 403, and its blog redirects there. Its `E`, `H`, ⌘K and G-chords are (s).
  The Help Center API was not tried after the first refusal.
- **ClickUp Workload:** 403. The red, yellow and green weekly capacity is (s).
- **Material Design 3:** the gestures and lists pages render in the browser only and returned no text. Android's
  Compose page and Chrome's guides were used instead.
- **Apple HIG, Lists and tables:** its JSON has no guidance on swipe actions. Only Gestures and Keyboards were usable.
- **Reclaim:** "Smart Meetings & Habits 2.0: what's new" is 404. The change log's "why it got rescheduled or skipped"
  is (s). The help pages read do not say how a moved event looks in Preview Mode.
- **Motion:** the "Resolve Issues box" article on the old help host redirects to the help index. The new help pages
  were used instead.
- **Clockwise:** shut down on 27 March 2026 (d). Its proposal preview is (s), from its own marketing page as excerpted.
- **Phosphor:** the HAL copy is behind a bot wall. The abstract was read on Microsoft Research's page.
- **Morgen:** its 8-day planning horizon appears only in a snippet of a German guide (s), and is not used above.
- **Google Calendar:** the shortcuts page says how to turn shortcuts on, not off; that unticking turns them off is (k).
  "Find a time" does not describe its layout. Outlook's pages do not describe how the proposed time is drawn.
- **Linear:** the guide read lists only two G-chords. The full list is in the app, not on the page.
- **Jira:** "Monitor capacity and sprints in your plan", which may describe capacity bars, was not read.

### Limits

- Nothing was tried in a browser. The Russian-layout finding comes from reading `useShortcuts` and MDN; confirm it with
  one key press in ЙЦУКЕН before fixing.
- The cost of a view transition with 10–20 named blocks is my estimate (k), not measured. Measure it on the real week
  before choosing it over FLIP.
- The stagger value and the hold key for **Было / Стало** are design choices, not findings.
- The scale numbers count open sessions per week from the live plan. A re-balance moves only the sessions whose slot
  changes, so real counts are at most these.

## Sources

Auto-schedulers and calendars: [Motion, behind the scenes][mo-how] · [Motion, task states][mo-states] ·
[Motion, AI Agenda][mo-agenda] · [Reclaim 2.0 FAQ][rc-faq] · [Reclaim 2.0 overview][rc-overview] ·
[Reclaim, Smart Meetings][rc-smart] · [Reclaim, automatic scheduling (1.0)][rc-auto] · [Reclaim change log (s)][rc-log] ·
[Sunsama, auto-scheduling][ss-auto] · [Sunsama, daily planning][ss-plan] · [Sunsama, planning basics][ss-basics] ·
[Morgen, AI Planner][mg-plan] · [Akiflow, AI calendar][ak-copilot] · [Akiflow, Time Slots][ak-slots] ·
[Clockwise (s)][cw-ai] · [Clockwise shutdown][cw-end] · [Google, Find a time][gc-find] ·
[Google, Suggested times][gc-gemini] · [Outlook, Scheduling Assistant][ol-sa] · [Outlook on the web][ol-web] ·
[Jira, auto-schedule][jira-auto] · [Jira, how the auto-scheduler works][jira-how] · [Jira, capacity][jira-cap] ·
[ClickUp, Workload (s)][cu-workload].
Motion and perception: [Paul Lewis, FLIP][flip] · [MDN, View Transition API][mdn-vt] ·
[MDN, view-transition-name][mdn-vtn] · [MDN, view-transition-class][mdn-vtc] · [Chrome, same-document][cr-vt] ·
[React, ViewTransition][react-vt] · [Heer and Robertson 2007][heer] · [Phosphor, UIST 2006][phosphor] ·
[Howe et al. 2010][mot] · [WCAG 2.3.3][wcag-233].
Keys and touch: [Google Calendar shortcuts][gc-keys] · [Gmail shortcuts][gm-keys] · [Gmail swipe][gm-swipe] ·
[Todoist shortcuts][td-keys] · [Todoist swipe][td-swipe] · [Linear][ln-nav] · [Superhuman (s)][sh-keys] ·
[Things shortcuts][th-keys] · [Things touch][th-touch] · [GitHub shortcuts][gh-keys] · [GitHub settings][gh-a11y] ·
[WCAG 2.1.4][wcag-214] · [WCAG 2.5.1][wcag-251] · [WCAG 2.5.7][wcag-257] · [APG button][apg-button] ·
[MDN KeyboardEvent.code][mdn-code] · [HIG Gestures][hig-gestures] · [HIG Keyboards][hig-keys] ·
[Android swipe to dismiss][and-swipe] · [Chrome swipe to reveal][cr-reveal] · [Chrome swipe to remove][cr-remove].

[mo-how]: https://www.usemotion.com/help/time-management/auto-scheduling/reference-auto-scheduling/how-auto-scheduling-works-behind-the-scenes
[mo-states]: https://www.usemotion.com/help/project-management/task/reference-tasks/task-states-and-task-types
[mo-agenda]: https://usemotion.com/help/time-management/ai-agenda/ai-agenda-how-to-guide
[rc-faq]: https://help.reclaim.ai/en/articles/15280604-reclaim-2-0-faq
[rc-overview]: https://help.reclaim.ai/en/articles/14846468-reclaim-ai-2-0-overview
[rc-smart]: https://help.reclaim.ai/en/articles/12304545-how-to-use-smart-meetings
[rc-auto]: https://help.reclaim.ai/en/articles/6207587-how-reclaim-manages-your-schedule-automatically
[rc-log]: https://help.reclaim.ai/en/articles/6330965
[ss-auto]: https://help.sunsama.com/docs/usage-guides/timeboxing/timeboxing-auto-scheduling
[ss-plan]: https://help.sunsama.com/docs/usage-guides/daily-planning
[ss-basics]: https://help.sunsama.com/docs/daily-planning-the-basics
[mg-plan]: https://www.morgen.so/guides/plan-your-day-using-the-ai-planner
[ak-copilot]: https://akiflow.com/ai-calendar-copilot
[ak-slots]: https://akiflow.featurebase.app/en/help/articles/3089241-time-slots
[cw-ai]: https://getclockwise.com/ai
[cw-end]: https://getclockwise.com/blog/how-we-built-prism
[gc-find]: https://support.google.com/calendar/answer/6294878?hl=en
[gc-gemini]: https://support.google.com/calendar/answer/16690875
[ol-sa]: https://support.microsoft.com/office/use-the-scheduling-assistant-and-room-finder-for-meetings-in-outlook-2e00ac07-cef1-47c8-9b99-77372434d3fa
[ol-web]: https://support.microsoft.com/en-us/outlook/using-the-scheduling-assistant-in-outlook-on-the-web
[jira-auto]: https://support.atlassian.com/jira-software-cloud/docs/auto-schedule-issues-on-your-advanced-roadmaps-timeline/
[jira-how]: https://support.atlassian.com/jira-software-cloud/docs/how-does-the-auto-scheduler-in-advanced-roadmaps-work
[jira-cap]: https://support.atlassian.com/jira-software-cloud/docs/assign-capacity-from-your-timeline
[cu-workload]: https://help.clickup.com/hc/en-us/articles/30799838221335-Measure-availability-or-capacity-in-Workload-view
[flip]: https://aerotwist.com/blog/flip-your-animations/
[mdn-vt]: https://developer.mozilla.org/en-US/docs/Web/API/View_Transition_API/Using
[mdn-vtn]: https://developer.mozilla.org/en-US/docs/Web/CSS/view-transition-name
[mdn-vtc]: https://developer.mozilla.org/en-US/docs/Web/CSS/view-transition-class
[cr-vt]: https://developer.chrome.com/docs/web-platform/view-transitions/same-document
[react-vt]: https://react.dev/reference/react/ViewTransition
[heer]: https://homes.cs.washington.edu/~jheer/files/2007-AnimatedTrans-InfoVis.pdf
[phosphor]: https://www.microsoft.com/en-us/research/publication/phosphor-explaining-transitions-in-the-user-interface-using-afterglow-effects/
[mot]: https://pmc.ncbi.nlm.nih.gov/articles/PMC2951291
[wcag-233]: https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html
[gc-keys]: https://support.google.com/calendar/answer/37034?hl=en
[gm-keys]: https://support.google.com/mail/answer/6594?hl=en
[gm-swipe]: https://support.google.com/mail/answer/2819492?hl=en
[td-keys]: https://todoist.com/help/articles/use-keyboard-shortcuts-in-todoist-Wyovn2
[td-swipe]: https://www.todoist.com/help/articles/how-to-change-your-swipe-actions-D5DQOQz6
[ln-nav]: https://linear.app/enablement/guide/navigating-linear
[sh-keys]: https://help.superhuman.com/hc/en-us/articles/46005833597709-Achieve-Inbox-Zero
[th-keys]: https://culturedcode.com/things/support/articles/2785159/
[th-touch]: https://culturedcode.com/things/support/articles/2803582/
[gh-keys]: https://docs.github.com/en/get-started/accessibility/keyboard-shortcuts
[gh-a11y]: https://docs.github.com/en/account-and-profile/how-tos/account-settings/managing-accessibility-settings
[wcag-214]: https://www.w3.org/WAI/WCAG22/Understanding/character-key-shortcuts.html
[wcag-251]: https://www.w3.org/WAI/WCAG22/Understanding/pointer-gestures.html
[wcag-257]: https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html
[apg-button]: https://www.w3.org/WAI/ARIA/apg/patterns/button/
[mdn-code]: https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent/code
[hig-gestures]: https://developer.apple.com/design/human-interface-guidelines/gestures
[hig-keys]: https://developer.apple.com/design/human-interface-guidelines/keyboards
[and-swipe]: https://developer.android.com/develop/ui/compose/touch-input/user-interactions/swipe-to-dismiss
[cr-reveal]: https://developer.chrome.com/docs/modern-web-guidance/guides/ui-behaviors/swipe-to-reveal
[cr-remove]: https://developer.chrome.com/docs/modern-web-guidance/guides/ui-behaviors/swipe-to-remove
