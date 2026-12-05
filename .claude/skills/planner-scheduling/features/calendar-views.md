# Calendar views

Reviewed: 2026-12-03 at 41343d0. Source of truth:

- **Code:** `modules/planner/src/widgets/week-grid/`, `modules/planner/src/widgets/month-grid/`, `modules/planner/src/widgets/year-grid/`, `modules/planner/src/widgets/timeline-lanes/`, `modules/planner/src/pages/planner/` and `modules/planner/src/pages/timeline/`.
- **Designs:** `docs/superpowers/specs/2026-12-01-follow-the-moved-day-design.md`, `docs/superpowers/specs/2026-11-27-event-expand-design.md` and `docs/superpowers/specs/2026-12-01-whole-course-editing-design.md`.
- **Research:** `docs/calendar-timeline-research.md`, `docs/event-expand-research.md`, `docs/overnight-drag-research.md` and `docs/overnight-sessions-research.md`.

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

## Now

- **Week, work week and day grid** (`WeekGrid`):
  - moving, resizing and creating events by drag;
  - turning the week when a dragged event is held at the edge (`model/use-edge-pull.ts`);
  - more hours shown when the screen is tall (`model/fill.ts`);
  - a thread linking a session's sittings (`model/thread.ts`);
  - an event that spans days drawn as one part per day, moved by any part and resized by its real start and end.
- **Month grid:**
  - a dragged chip that follows the pointer, and a moved event animated to its new day;
  - a session's sittings joined on hover;
  - turning the month at the edge.
- **Year grid:** twelve months from the month on screen, stepped by twelve (`use-planner-view.ts`), so in December it still shows the plan ahead.
- **One toolbar row in every view.** Work week and 24 hours sit in the display menu (`PlannerToolbar`), so the calendar starts at the same height in Day, Week, Month, Year and List (story `OneBarOnTheGrid`).
- **Slide between periods.** The calendar slides the way the period goes (`modules/planner/src/pages/planner/model/slide.ts`).
- **Timeline page.** One lane per course, with:
  - a course dragged whole, together with its deadline and its pause;
  - a start and a finish set in one draft, with a review step before it is kept;
  - a weekly load row under the axis.
- **Event dialog.** It opens beside the event and expands into a focused view (`features/edit-event/model/use-event-expanded.ts`).

## Rules that hold

- **Events that span days stay whole** in the week, in drags and in a series (6cf0cd7).
- **An event that spans days moves whole from any of its parts,** with its own length and the grabbed part under the pointer. Pinned by the `AnOvernightEventMovesBy…` and `ALaterDayChipCarriesTheWholeEvent` stories of `WeekGrid`.
- **An edge is offered only where the event really starts or ends,** and is pulled inside its own day (`AnOvernightEventIsResizedByItsOwnEdges`).
- **An event of one day crosses midnight by drag or by the keys** when the grid draws that edge of the day (00:00 or 24:00); with fewer hours drawn, its drag stays inside them. Pinned by the `AnEventIsDraggedOverMidnight` and `AnEventIsMovedOverMidnightWithTheKeyboard` stories of `WeekGrid`.
- **A drag keeps its time and day right across a turn,** and turns only on a pull (32f2c1f).
- **The click that ends a drag must not close a dialog opened on the drop** (2d6b4cc).

## Open

1. **A time field** (time-off design, stage G).
   - It replaces the browser's time inputs in the event form: `21` reads as 21:00 and `930` as 9:30.
   - Its list steps by 15 minutes, and the end's list shows each choice's duration.
   - Source: 28 Nov, "Time selectors are weird". Size M.
2. **A menu on day headers** in the week and month: "Day off…", "Sick…", "Label…" (time-off design, stage H). Size S once stage A exists.
3. **Clickable labels on the runway** (9fd01147: offered, not yet answered).
   - Let the covering layers pass clicks through.
   - A stage name opens the stage's first session.
   - Another course's deadline switches the line to that course.
   - Move "сегодня" clear of the start date on a phone.
   - Size S.
4. **The timeline drops re-balance's reasons** (489f4c9b). Size S.
5. **A 7-day carousel,** a window slid by controls (28 Nov). Turning at the edge covers the drag case. Ask the owner whether a free slider is still wanted.
6. **Resize an event's end into the next day's column.** An edge is still pulled inside its own day, so 23:00–24:00 cannot be stretched to 01:00 with the pointer; the card, the Move to field and a drag of the whole event can. Source: 3 Dec, `docs/overnight-sessions-research.md`. Size M.
7. **The thread joins nothing in the live plan, and the parts of a topic read alike.** The thread links the sittings of one session, and the plan has none; 122 of its 128 sessions are parts of 36 topics told apart only by a counter the week block cuts off (measured 6 Dec, `docs/reschedule-research.md` §3). Build, in order: the parts of a topic as a domain group (T1), a part mark that is never cut (T3), the thread on a topic with a hairline to the course's neighbouring topics (T2), then the thread in a re-balance preview (T4). Source: 6 Dec. Size S, S, M, S.

## Trajectory

- **Next:** the time field, then the day-header menu wired to time off.
- **Then:** show a re-balance's moves as ghosts on the grid before Apply, which the owner asked for on 23 Nov ("how it looks like, and how it will be"). `docs/rebalance-preview-research.md` (V1–V7) is the place to start.

## Lessons

- **Check drags in the real app.** A story alone missed the drag-end click that closed the repeat prompt (489f4c9b).
- **In a Playwright drag of the real app, scroll the event into view and wait for the page to come alive first.** A press on an event outside the scrolled hours, or before hydration, moves nothing and looks like a broken drag (3 Dec).
- **A done session's resize sends no write:** the page asks whether the time or the plan changed. A blocked-writes check of a resize sees nothing for such an event.
