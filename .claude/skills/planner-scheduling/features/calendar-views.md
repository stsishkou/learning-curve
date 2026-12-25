# Calendar views

Reviewed: 2026-12-24 at 6782ba95. Source of truth:

- **Code:** `modules/planner/src/widgets/week-grid/`, `modules/planner/src/widgets/runway/`, `modules/planner/src/widgets/month-grid/`, `modules/planner/src/widgets/year-grid/`, `modules/planner/src/widgets/timeline-lanes/`, `modules/planner/src/pages/planner/` and `modules/planner/src/pages/timeline/`.
- **Designs:** `docs/superpowers/specs/2026-12-14-v2-look-design.md`, `docs/superpowers/specs/2026-12-14-v2-phone-design.md`, `docs/superpowers/specs/2026-12-14-v2-placement-design.md` (the runway), `docs/superpowers/specs/2026-12-01-follow-the-moved-day-design.md`, `docs/superpowers/specs/2026-11-27-event-expand-design.md`, `docs/superpowers/specs/2026-12-01-whole-course-editing-design.md`, `docs/superpowers/specs/2026-12-09-split-part-in-topic-thread-design.md` `docs/superpowers/specs/2026-12-09-event-multi-select-design.md` and `docs/superpowers/specs/2026-12-15-v2-calendar-list-design.md`.
- **Rules:** `docs/specs/event-selection.md` (SEL), `docs/specs/look.md` (LOOK), `docs/specs/keys.md` (KEY), `docs/specs/runway.md` (RWY), `docs/specs/toolbar.md` (BAR), `docs/specs/next-up.md` (NEXT), `docs/specs/phone.md` (PH, the phone's home) and `docs/specs/calendar-list.md` (CL, the calendars on screen).
- **Research:** `docs/visual-system-research.md`, `docs/multi-select-research.md`, `docs/calendar-timeline-research.md`, `docs/event-expand-research.md`, `docs/overnight-drag-research.md` and `docs/overnight-sessions-research.md`.

## Intent

- **22 Nov:**
  - "Add support of calendar edition: edit content, edit timeslot, drag and drop event, review narrow screen".
  - "Calendar editing lead to the scroll reset, should not happened".
  - "looks like click on slot should start dragging a new event, only then dialog is availble, also opened dialog should be connected".
- **23 Nov:**
  - "Not 24h view can't be strathed during moving event".
  - "All views has to have same feature - expand and fullscreen".
  - On the timeline: "dragging and dropping doesn't work, not clear what would change, how it looks like, and how it will be looks like. Need to add transparency".
- **28 Nov:**
  - "Month view also has to have a connection view".
  - "a special mode that could handle carousel for the 7 days view? the sliding window by some controls, also during dragging an event".
- **30 Nov:** "Moving course on Timeline doesn't change deadline … research which features have to be added for convinience work with full courses".
- **1 Dec:**
  - "When moving day from the current view (Day, Week, Month), provide clear animation to the actual date range … scroll to the appropriate range by moving as a slider … when touch the left/right edges".
  - "calendar controls in expanded/collapsed view are splitted by very many other controls".
  - "24h mode enable full height of calendar, but currently on wide screen height without such option looks empty and weird".
- **3 Dec:** "event that exist across the current and next day … are not draggable anymore, interaction is stop with it". The ruling: such an event is dragged like any other, from either day (it replaces the 1 Dec fix that sent it to its card).
- **3 Dec:** "some learnign session is going to be started at the 23.00 of current day but finished at 01.00 (next day), it should not be an error, system has to let user to follow that approach". The ruling: an event of one day is dragged or moved with the keys over midnight like any other move, and then ends the next day.
- **6 Dec:** "There is also feature on hover to connect splitted events, what about to expose and improve by changing visual part to apply it to the long course that splitted by name (looks weird, need better approach), and connect them visually on all previous." The rulings, asked the same day: the chain is "Topic and course both", a strong link between the parts of a topic and a lighter one through the course; it shows as a "Thread on hover/select", with the blocks clean at rest and a part mark ("2 of 3") on each.
- **6 Dec, on the first thread:** "events are connect from the first point(circle) of the left side of the event, but the real chain could be cleaner if the events has start (left top corner, or left side, or top side of event) and next point provided for connection to the next related event (circle on the right bottom, or right edge or bottom edge) … also should be hidden under some easy to find and switch setting".
- **7 Dec:** "Moving event from week to week is broken, looks like event forget the cursor position and fly away from viewscreen in some cases". So after a turn the event follows the pointer; it is never pinned to a time.
- **9 Dec:** "When selecting All day in a new event setting, popup are jumping on the screen area, expected?" An all-day draft was drawn nowhere, so the dialog lost its element and went to the middle of the window. Of four ways offered, the owner chose "Follow the draft": the draft is drawn in the all-day row and the dialog moves beside it there.
- **9 Dec, on a split part:** "I have a series event1-event2-event3, when hover all 3 events highlighted and connected, if event1-event2-1part-event2-2part-event3 splitted then they are not highlighted together anymore... internal split should still be the part of external group, but connection lines could be improved". The ruling, asked the same day: "labels are good idea 2a/2b". A part split into sittings stays in its topic's thread; this replaces the 6 Dec build, where a sitting's own session was the nearer tie.
- **9 Dec, on selecting events:** "add ability to multiselect events for moving for now, later I would expect to have a delete action, but not for now … learn best approaches for implement great UI/UX for multiselect and moving multiple events as currently there is a feature for moving a single event". Why: "when I have 2 events in a row (for instance), or several events with some breaks between them, I would like to shift them to the weekend, to day before, or move some events forward, but another events from another day backward. So, need to have approach to select multiple simultaniously and working with selected group by one selection/deselection". And: "Recommendations are fine, need to keep somewhere helper for clear understanding how to use".
- **10 Dec:** "During the scroll calendar week view, the all day line hidds under scrolled out area. Looks like it should be pinned on top". So the all-day row stays under the day names while the hours scroll.
- **14 Dec, the v2 rulings on the look** (`docs/visual-system-research.md`, `docs/rebalance-preview-research.md`):
  - D5: course colours are derived per theme, with dark mirrored, so every mark keeps 3:1 on the surface in both themes, «Личное» stays apart and two courses are still told apart.
  - D6: kept, skipped and missed are told apart everywhere they are drawn; done fades instead of a strikethrough; missed is red and gets its own word, «не отмечено»; red is kept for now, late and missed only.
  - D9: a switch turns the single-letter shortcuts off, stored per device (WCAG 2.1.4), and the keys work in any layout.

What these mean for every build:

1. **Direct manipulation.**
   - Drag to move, pull an edge to resize, and drag on empty time to create.
   - Before the drop, a ghost shows where the event will land.
2. **The person never loses their place.**
   - An edit keeps the scroll.
   - The view follows a moved event into its new range: it turns at the edge after a hold, and slides the way the period goes.
3. **Every view gets the same controls:** expand, fullscreen and the keyboard.
   - The controls sit in one bar on the calendar.
   - The app bar is the same on every page.
4. **One change is one Undo.** The undo bar leaves by itself and never covers the grid.
5. **Colour says the course, shape says the outcome, red says act.** A mark keeps its course's derived colour in every state; done and skipped are quiet, missed is the one loud past state.

- **14 Dec, ruling 21:** runway labels are clickable: the covering layers pass clicks through, a stage name opens the stage's first session, another course's deadline switches the line to that course, and «сегодня» moves clear of the start date on a phone. **Ruling 22:** no 7-day carousel; turning at the edge stays the way a drag reaches the next week.
- **15 Dec, on the calendars strip:** "Review UX for calendar lists with its scroll in v2, it looks too odd, and with scrollable labels. Review from UX designer and usage point of view", then "UX is first and user convenient". The sideways strip of label switch and chips showed 1 or 2 of 7 calendars and is gone. Then, on the calls made: "All decisions should follow best recommended option." Told "I recommend applying that to all of them", with red at midnight among the calls named, the owner answered "go ahead": every call of the look, phone, placement and calendar-list designs stands as recommended.

## Now

- **A change shown before it is stored** (6 Dec; 15 Dec): `WeekGrid` takes `proposed` (old slot and cause by uid), `lit` and `onLight`, `dayMarks` and `landing`. It draws a dashed ghost at each old slot that says where the session went and why, a ring on the session, a thicker ring and a dashed line between a lit pair, words under a day's header, and on Apply the old slots fading out (`lc-afterglow`), the rings fading (`lc-landed`) and, from a form, the sessions travelling in (WAAPI over the motion tokens). After the review (15 Dec): a tab on each moved block says where it came from (`data-from`), an added sitting is ringed (`added`), the grid fits beside the panel from 1024 px (`fit`, which the planner now passes with no change shown too), the week opens where the change starts leaving, and the bars above the calendar stay, inert, from Show to the landing. Rules: `docs/specs/change-preview.md` (PV). See [Re-balance](placement/rebalance.md), Now.
- **The calendar list** (15 Dec, CL): one «Календари» button in the toolbar (`CalendarsButton` in `features/filter-calendars`) opens a popover list: a checkbox in each calendar's colour, whole names, «Только» per row, labels as quick picks at the top, «Личное» locked, other calendars as a section (`OtherCalendarRows`), and «Управлять календарями…» at the bottom. Filtered, the button reads «5 из 7» with a ✕ beside it, counting another app's calendars too; «Показать все» shows every calendar of the list and leaves it open; every filter state is kept per browser.
- **Selecting events** (9 Dec): Cmd/Ctrl/Shift-click, Shift+Enter, or a Shift-drag box over empty time picks events in the week, work week, day and month; a selection bar lies over the calendars' button, the week's budget staying beside it (`SelectionBar`), and a drag, Alt+arrows or the bar moves the group, one pick included, as one `events.move`, one undo step. The selection lives in the planner page (`pages/planner/model/use-event-selection.ts`, `use-grid-selection.ts`). Rules: `docs/specs/event-selection.md`.
- **The runway answers clicks** (15 Dec, ruling 21): a stage's name opens its next open session, another course's deadline under the open card makes the line follow it (`plan.countdown`), the layers over the strip take no pointer, and on a phone the dates sit a row under «сегодня» while «Запас» is the hatching alone. Rules: `docs/specs/runway.md`.
- **Week, work week and day grid** (`WeekGrid`):
  - moving, resizing and creating events by drag;
  - turning the week when a dragged event is held at the edge (`model/use-edge-pull.ts`);
  - more hours shown when the screen is tall (`model/fill.ts`);
  - a thread through a chain (`shared/lib/links/chains.ts`, `model/thread.ts`): the parts of a topic, a part split into sittings included (9 Dec), with a hairline to the course's session before and after and the rest of the course at full strength; or the sittings of a session that is no part of a topic; drawn for a selected card, keyboard focus, or a pointer resting 120 ms;
  - each event of a thread entered at a labelled circle on its left edge and left by a dot on its right or bottom edge, a curve from one's exit to the next one's entry (`shared/ui/ThreadMarks.tsx`), so no title of the chain is crossed. The label is the event's place, `1 2 3`; in a topic, a part's sittings are `2a`, `2b` (`Chain.marks`), and a label past two characters stretches the circle into a pill. Two sittings of one session are joined by a dashed link, the rest by a whole one (stories `SplitPartInItsTopic`, `SplitPartHovered`). A link between two cards stacked in one column runs down their coloured edge, so a band of the surface goes under it (`data-thread-casing`, 9 Dec);
  - the threads switched off and on by "Connect the parts" in the Calendar display menu of the day, week and month, key K (`threads=false` in the URL);
  - a part's counter ("2/3") kept whole at the card's corner while the topic is cut;
  - an event that spans days drawn as one part per day, moved by any part and resized by its real start and end;
  - the day names and the all-day row pinned as one sticky block (a subgrid row across the columns) while the hours scroll under it; its height is what a drag's edge pull and the thread's edge markers treat as hidden (10 Dec, story `TheAllDayRowStaysOnTop`);
  - a new event drawn dashed while its form is open: in its hours, or with All day on, once on each of its days in the all-day row, which appears for it (9 Dec). The dialog stays beside it (`[data-draft]`; stories `DraftingAllDay`, `AllDayDraftKeepsItsDialogBeside`).
- **Month grid:**
  - a dragged chip that follows the pointer, and a moved event animated to its new day;
  - a chain joined on hover, as in the week, and the part's counter kept whole on the chip;
  - turning the month at the edge.
- **Year grid:** twelve months from the month on screen, stepped by twelve (`use-planner-view.ts`), so in December it still shows the plan ahead.
- **The toolbar is sorted** (23 Dec, `docs/planner-shape-research.md` §6): what is looked at stands before what is done, `⋮` keeps six rows about the plan, the display menu says how the calendar looks (zoom, second time zone and print too), Перепланировать is a button, and the plan's settings open from the gear of the app's bar on every page. The calendar starts at the same height in every view (story `OneBarOnTheGrid`). Rules: `docs/specs/toolbar.md`.
- **Time outside study stands apart** (23 Dec): «Личное» has its own «Вне учёбы» group in the calendars list, and its hours are a quiet block of its colour with a thin ring and no edge (`EVENT_AWAY`, `isTimeAway`; TA-quiet-block, CL-system-locked). The group leads to what others see of it (SHR).
- **What comes next is in the app's bar** (23 Dec): one chip on every page and the tab's title (`widgets/next-chip`, `apps/web/src/shell/NextUp.tsx`). Rules: `docs/specs/next-up.md`.
- **Сегодня folds the parts of one topic** under its name (23 Dec, LOOK-parts-fold): `runsOf` in `widgets/now-next/ui/NowNext.tsx`.
- **A course has a life** (24 Dec, B11, LIFE): its state is read from its sessions (`courseState`, `packages/plan-domain/src/core/course-life.ts`); only *set aside* is stored (`calendar.aside`, `edits.aside`), and its open sessions then leave the plan until it is picked up and placed again from now by `placeOnward`. `queueOrder` is the one list of the courses that count, so the queue, the forecast, Reschedule, the catch-up order and the countdown's nearest deadline skip a course that is over. The Courses page ends with `CourseLife` (`features/manage-calendars`): the «Пройдено» logbook (`courseLogbook`) and the set-aside courses under a shut disclosure; the calendar list folds the courses that are over. Rules: `docs/specs/course-life.md`.
- **Slide between periods.** The calendar slides the way the period goes (`modules/planner/src/pages/planner/model/slide.ts`).
- **Timeline page.** One lane per course, with:
  - a course dragged whole, together with its deadline and its pause;
  - a start and a finish set in one draft, with a review step before it is kept;
  - a weekly load row under the axis.
- **Event dialog.** It opens beside the event and expands into a focused view (`features/edit-event/model/use-event-expanded.ts`).
- **Course colours derived per theme** (14 Dec, D5): `calendarColor()` sets the stored colour as `--c-pick`; `theme.css` derives `--c` with relative colour syntax in oklab, at most OKLCH lightness 0.60 in light and `max(l, 1.085 − 0.75 l)` in dark, where a hue within 30° of the now line's is turned to the band's edge (15 Dec, LOOK-red-hue). Every mark reads `--c`, the runway, plan map, labels and Progress's charts included. The contrast table is in the design; `packages/ui/src/contrast.ts` holds the same arithmetic for the stories.
- **Outcomes** (14 Dec, D6): `outcomeOf` (`packages/plan-domain/src/core/outcome.ts`) says done, skipped, missed, waiting, now or ahead, and `isMissed` is the one test of missed (LOOK-one-missed: catch-up leaves a waiting session since 15 Dec). The marks: LOOK-done-quiet, LOOK-skipped-quiet, LOOK-missed-loud (`shared/ui/MissedMark.tsx`), LOOK-waiting-neutral and LOOK-lane-skipped. When a session turns missed, at midnight unless a study window crosses it, is LOOK-outcome, a call the owner accepted on 15 Dec.
- **Today in ink** (14 Dec): an ink badge in the week's header, an ink circle in the month, ink in the list, mini month, year, timeline, runway, plan map, burn-up and Progress's current week. An all-day chip in the week wears its calendar's colour. The red tokens pass on their own: `--today-ink` 4.5:1 on every ground it sits on, white on `--today` 4.75:1 in light (LOOK-red-contrast).
- **Letter keys switch** (14 Dec, D9): «Клавиши-буквы» in the app bar's settings and atop **Горячие клавиши** (`useLetterKeys`, `lc-letter-keys` in localStorage); while off no character shortcut runs on any page and their hints leave menus and the search. A typed character no shortcut has falls back to its physical key (AZERTY's 5).
- **The phone's home** (14 Dec, W9 of v2): below `md` the Plan page opens on `NowNext` in its `home` layout, the side panel's copy hidden there (PH-home-first, PH-one-widget, PH-touch); in both layouts today's open sessions have a tick that asks the time, and **Сейчас** has **Начать в фокусе** and **Выполнено** (PH-tick, PH-now-actions).
- **Time away is a layer** (9 Dec, stage 3 of `docs/time-away-calendar-research.md`). `awayDays` (`packages/plan-domain/src/core/away.ts`) lists the days away whatever calendars are shown: the days set apart for every calendar, and the all-day events of «Личное» and busy all-day events of any calendar, each time a repeat comes. A day that keeps study off is tinted a little in «Личное»'s colour (`shared/ui/away-layer.ts`) in every view (TA-layer-days, TA-layer-every-view).
- **The sections go from near to far** (23 Dec, `docs/specs/sections.md`): Today (`/focus`, `DayCard` over `dayRows`, `dayLoad`, `lighterDay`, and `LateOffer` over `lateDay`, the Mac's Shift later on the web), Plan, Courses (`/timeline`, `CushionCard` over `courseCushion`, the course queue, New course and Courses and labels), Progress; Settings (`/settings`, `SettingsPage`) stands behind the gear.

## Rules that hold

- **A course's life, the courses that count and the logbook:** `docs/specs/course-life.md`, LIFE-state to LIFE-logbook-empty.
- **Where each action is found:** `docs/specs/toolbar.md`, BAR-order to BAR-search-finds-all. **What comes next:** `docs/specs/next-up.md`.
- **Selecting and moving several events:** `docs/specs/event-selection.md`, SEL-modifier-toggles to SEL-announced.
- **Course colours, outcomes and red:** `docs/specs/look.md`, LOOK-mark-contrast to LOOK-all-day-colour.
- **Letter keys:** `docs/specs/keys.md`, KEY-switch-off to KEY-any-layout.
- **The runway's clicks and its narrow rows:** `docs/specs/runway.md`, RWY-layers-pass to RWY-stage-cut, RWY-late-below and RWY-spare-line.
- **What a phone opens on:** `docs/specs/phone.md`, PH-home-first to PH-day-done.
- **From 1024 px the planner's week is whole beside the side column,** a change shown or not: its columns narrow rather than the grid scrolling to today and cutting Monday off (`TheWholeWeekAt1024`, 2f92eb77; with a change shown, PV-beside).
- **From 701 px (`md`) the week shares its width too,** its 101 px column minimum holds only on a phone (PH-tablet-fits); the month's day at a phone's width is dots (PH-month-dots), and its chips keep the part counter whole (LOOK-month-counter).
- **An event that spans days stays whole** in the week, in drags and in a series (6cf0cd7), and **moves whole from any of its parts,** with its own length and the grabbed part under the pointer. Pinned by the `AnOvernightEventMovesBy…` and `ALaterDayChipCarriesTheWholeEvent` stories of `WeekGrid`.
- **An edge is offered only where the event really starts or ends,** and is pulled inside its own day (`AnOvernightEventIsResizedByItsOwnEdges`).
- **An event of one day crosses midnight by drag or by the keys** when the grid draws that edge of the day (00:00 or 24:00); with fewer hours drawn, its drag stays inside them. Pinned by the `AnEventIsDraggedOverMidnight` and `AnEventIsMovedOverMidnightWithTheKeyboard` stories of `WeekGrid`.
- **A dragged event stays under the pointer in the period that came,** and turns only on a pull (32f2c1f). The next period is drawn with the hours and the scroll of the one it turned from, so the same height is the same time where it can be; where the next period has earlier hours, the pointer wins over the time (`ATurnedDragFollowsThePointer`, `DragHeldAtTheEdgeTurns`).
- **The click that ends a drag must not close a dialog opened on the drop** (2d6b4cc).

## Open

1. **The rest of the time field** (time-off design, stage G). Since 9 Dec every date and time field is the kit's, on React Aria: typed part by part, with a list by 15 minutes on a 24-hour clock (`docs/date-time-picker-research.md` §7). Left: the end's list does not show each choice's duration, and whether `930` types 9:30 is unchecked. Source: 28 Nov, "Time selectors are weird". Size S.
2. **A menu on day headers** in the week and month: "Day off…", "Sick…", "Label…" (time-off design, stage H). Today a day's mark opens Days off at that day and a free day's header in the week offers it on hover (`onDayOff`); the month's header and the kinds are left. Size S.
3. **The timeline drops re-balance's reasons** (489f4c9b). Size S.
4. **Resize an event's end into the next day's column.** An edge is still pulled inside its own day, so 23:00–24:00 cannot be stretched to 01:00 with the pointer; the card, the Move to field and a drag of the whole event can. Source: 3 Dec, `docs/overnight-sessions-research.md`. Size M.
5. **The month draws no draft.** A new event's dialog stays in the middle of the window there, while the week draws the draft and the dialog sits beside it. Source: 9 Dec. Size S.
6. **The thread stops at the grids.** Topics are a domain group (`topicGroups`), the part mark is never cut and the thread joins a topic in the week and the month (T1–T3, 6 Dec). Left: the thread in a re-balance preview (T4); the list row and the event card do not say "part 2 of 3" of a topic; the month draws no hairline to the course's neighbours and its hover has no rest delay. Source: 6 Dec, `docs/reschedule-research.md` §5. Size S each.
7. **Select mode for touch** (approach B of the design). Nothing picks on a phone yet: a long press only drags a member. A toolbar toggle, then taps pick. Source: 9 Dec, the multi-select design. Size M.
8. **A box in the month.** The week draws one; the month picks by click only. Source: 9 Dec. Size S.
9. **Delete for the group.** The owner's "later", to the trash, as one undo step. An update of N changes is stored as N steps, so it needs a change kind that removes many, as `events.move` moves many; and `Delete` on a member acts on that event alone today (SEL-keys-move-group), so giving the key to the group is a ruling. Approaches: `.claude/skills/calendar-interaction/approaches.md`. Source: 9 Dec. Size M.
10. **Select all** in a period or a calendar. Source: 9 Dec research. Size S.
11. **A failed save empties the selection.** The selection follows the members to their new places; when the save fails they go back, the places it follows are gone and the bar closes. It could fall back to the places before the move. Source: 9 Dec, a WebKit check with every write blocked. Size S.
12. **The derived colour in WebKit.** The desktop window is WebKit; `oklab(from …)` inside `light-dark()` was checked in Chromium by the stand and in the app by screenshots. Size S.
13. **The rest of V1–V11** (`docs/visual-system-research.md`): text in a course colour (`--c-text`, V5's chips) and the density items stay open; the streak flame is done ink, never red (REW-no-shame, 15 Dec). Size M.

## Trajectory

- **Course life, left:** the Calendars dialog does not group courses by state or offer Pick up; a finished course with a deadline ahead keeps its lane on the timeline (`lanes.test.ts`); the logbook's notes link opens all notes, not the course's; a milestone returns at its old day on pick-up. Source: 24 Dec, B11. Size S each.
- **Next:** the day-header menu wired to time off.
- **Then:** the re-balance preview's stage 2 is on the grid (15 Dec, see Now); what is left is [Re-balance](placement/rebalance.md), Open 8: the month's counts (V4) and the timeline's draft on the week grid.

## Lessons

- **Animate a stored change on the plan that came back, not at the server's answer.** In the app the answer comes a render or two before the stored plan, and a render between them can bring the old plan again; the stories' hosts hide this. The landing waits for its blocks in their new slots and the preview for the change to change nothing (ae08348, 95baa2c, 15 Dec). A chain shift puts each moved block on the next one's old slot: what is drawn at an old slot must go under the block or above it on purpose (b916a4e, ba85898).
- **Whatever comes and goes with `canEdit` above the grid moves it.** A shown change sets `canEdit` false, so bars gated on it left at Show and came back after Apply: the grid moved about 190 px on the owner's plan though every story passed. Gate presence on the stored plan's `canEdit` and make the area inert instead (d8c2af0, 15 Dec); measure the grid's top across Show, Apply and the landing on real data.
- **In a Playwright drag of the real app, scroll the event into view and wait for the page to come alive first.** A press on an event outside the scrolled hours, or before hydration, moves nothing and looks like a broken drag (3 Dec).
- **A line in the calendar colour vanishes on a card of the thread:** its left edge is 4 px of that colour and the thread rings it with 2 px more. Moving the stacked link into the gap left of the cards failed, the ring fills that gap; a band of the surface under the link works (9 Dec).
- **Look at a thread in a screenshot, not only in a story's asserts:** the first one passed its stories while its line ran through the first card's title (6 Dec).
- **A fix that pins a dragged event to a time takes it from under the hand.** 32f2c1f froze the time after a turn to stop a jump; the next week then reset its scroll and the event sat off screen (7 Dec). Keep the grid still under the drag instead.
- **Steiger caps the slices:** `shared/lib` holds at most 15 modules (`shared-lib-grouping`), so a new helper goes into a folder such as `links/`; and 20 feature slices, so the selection lives in the planner page, not in a feature.
- **The fixture plan already has topics** (`(1/3)` titles), so a story of a topic thread needs no built plan; a hover story must outwait the 120 ms rest. A story's split session may be a topic part: `certs-010` is `(2/2)`, so since 9 Dec its sittings draw the topic, `2b 2c`; `certs-011` is a lone session. The month shows three chips a day, so the third part of a split day sits behind "+N more" (9 Dec).
- **A done session's resize sends no write:** the page asks whether the time or the plan changed. A blocked-writes check of a resize sees nothing for such an event.
- **A bar sized to one chip moves the grid when the line holds labels.** The selection bar was first sized to the calendar chips, but a labelled calendar's switch is taller: the grid moved 4 px, and only a fixture with labels caught it (`PickingShowsTheBarInPlaceWithLabels`). The bar now lies over the line, which keeps its height. Since 15 Dec labels are picks inside the calendar list, so the line no longer grows with them.
- **A repeat a group move took out of its series has one uid on screen and another on the host** until the save answers: a second move naming the first failed as an unknown event and lost the selection, so the move waits (SEL-waits-for-save, 9 Dec).
- **`(cursor, steps)` of the history cannot tell a redo of the last step from a new change,** so the selection clears on travel by an explicit call from the page (SEL-travel-clears).
- **A preview drawn as new chips in the all-day row grows it** and moves the hours under the pointer; draw a held group over the cards it leaves, never as new chips.
- **A computed colour is not what is painted.** Chromium returns `oklab(...)` for a derived `--c`, and browsers clip an out-of-gamut colour rather than map it; the colour stories paint it on a canvas and read the pixel back, and `contrast.ts` checks both the mapped and the clipped value (14 Dec).
- **Tailwind sorts `border-l-4` after `border-l-2`:** a look that changes the edge width cannot override the base class; the width moved from `EVENT` into each look (14 Dec).
- **A past day's cell in the month is muted,** so a missed chip there needs `text-ink` of its own to keep its title in ink (14 Dec).
- **A line between two cards is measured, not computed.** Lanes, a narrow column and a card across midnight all move a card; the line from a ghost to its session reads both rectangles after layout (`useLitLine`) and is redrawn when the week, the items or the hour height change.
