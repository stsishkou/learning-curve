# Re-balance rules

Reviewed: 2026-12-03 at 7e99cc6. Prefix: RB. Why and how: `docs/rebalancing.md`. Intent and open items:
`.claude/skills/planner-scheduling/features/placement/rebalance.md`.

These rules cover re-balancing one calendar, from the request to the stored change, in the Reschedule dialog and the
MCP tool. Shift, the free slot, New course and catch-up are other placers, and none of these rules binds them.

## Terms

- **moving session**: an open session of the re-balanced calendar that starts on or after the first day and is not a
  review.
- **first day**: the day a re-balance starts from.
- **study window**: hours of one weekday kept for study, on the half-hour grid.
- **study time**: the study windows of the week. They are the plan's own unless the request gives its own for that re-balance.
- **day off**: a holiday of the plan, a day a busy all-day event of the plan covers, or a day the person's calendar
  takes whole.
- **study day**: a date whose weekday has a study window and that is not a day off.
- **free slot**: a half hour inside a study window of a study day that nothing busy takes and that has not started.
- **rhythm**: sessions per study day.
- **deadline**: the date typed in the request, or else the calendar's milestone.

## The request

- **RB-one-calendar** (holds) A re-balance moves only the moving sessions of one calendar, in order of start, and every
  other event of the plan stays where it is.
  Pin: `packages/plan-domain/src/rebalance/request.test.ts` "are the open sessions of the calendar from the first day on, by start"
- **RB-what-stays** (holds) Reviews, done sessions and sessions before the first day never move.
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "a session at 21:00 whose day stays keeps 21:00, and reviews never move"
  Why: a review's spacing follows the module it reviews, not the course's rhythm.
- **RB-rhythms** (holds) A rhythm is 1/3, 1/2, 1, 3/2, 2 or 3 sessions per study day, and any other is refused.
  Pin: `packages/plan-domain/src/rebalance/request.test.ts` "refuses a rhythm that is not offered"
- **RB-deadline-needed** (holds) Aiming at a deadline needs one, typed or the calendar's milestone, after the first day.
  Pin: `packages/plan-domain/src/rebalance/request.test.ts` "refuses the deadline mode when neither the request nor the calendar has a deadline"
  Pin: `packages/plan-domain/src/rebalance/request.test.ts` "refuses a deadline on or before the first day"
- **RB-deadline-kept** (holds) A deadline typed in the dialog becomes the calendar's milestone, stored as its own step
  before the moves.
  Pin: `modules/planner/src/features/reschedule/ui/RescheduleDialog.stories.tsx` "export const FinishBy:"
- **RB-max-sessions** (holds) A request of more than 300 moving sessions is refused with a message.
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "refuses more than 300 sessions"

## Study time

- **RB-windows-gap** (holds) Two study windows of one weekday never overlap or touch.
  Pin: `packages/plan-domain/src/core/changes.test.ts` "a study day may keep several windows, earliest first, with a gap between each two"
  Why: a session across the point where two windows met would fit the free time but lie in neither.
- **RB-windows-order** (holds) Study windows are kept Monday first, then by start.
  Pin: `packages/plan-domain/src/core/changes.test.ts` "a study day may keep several windows, earliest first, with a gap between each two"
- **RB-default-time** (holds) With no study time in the plan or the request, the study days are Monday to Friday. Their
  window is the smallest on the half-hour grid that holds the start and the end of nine in ten open weekday sessions.
  With no open weekday sessions, it is 10:00–18:00.
  Pin: `packages/plan-domain/src/rebalance/request.test.ts` "is the smallest window that holds nine of ten open weekday sessions"
  Pin: `packages/plan-domain/src/rebalance/request.test.ts` "is not stretched by a couple of sessions put late in the evening by hand"
- **RB-request-time** (holds) A request gives its study time in one of three forms:
  - as windows;
  - as days, each keeping the plan's windows for that weekday, or the usual hours;
  - as one set of hours that replaces every study day's windows.
  The plan's own study time does not change.
  Pin: `packages/plan-domain/src/rebalance/request.test.ts` "a named day keeps every window the plan has on it, and one set of hours replaces a day's windows"
  Pin: `packages/plan-domain/src/rebalance/request.test.ts` "keeps to the study time of the plan, on other days or at other hours when the request names them"
- **RB-mcp-hours** (holds) The MCP tool's `hoursFrom` and `hoursTo` set one window on every study day, in place of the
  plan's windows.
  Pin: `apps/mcp/src/tools.ts` "one window a study day, in place of the windows the plan keeps"

## Room

- **RB-study-days-only** (holds) A moving session lands only on a study day.
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "never on another busy event, a holiday, a day away or a weekend"
  Pin: `packages/plan-domain/src/rebalance/room.test.ts` "a weekend day is a study day only when the request names it, whatever days the sessions are on"
  Pin: `packages/plan-domain/src/rebalance/room.test.ts` "a day a busy all-day event of the plan covers is a day off"
  Yields to: RB-own-slot
- **RB-free-slots** (holds) A moving session lands only on free slots: never on another busy event, never on the busy
  time of the person's calendar, never on a slot that has started.
  Pin: `packages/plan-domain/src/rebalance/room.test.ts` "busy time of the busy calendar is not room"
  Pin: `packages/plan-domain/src/rebalance/room.test.ts` "slots that have passed today are not room"
  Yields to: RB-own-slot
- **RB-one-window** (holds) A moving session lies inside one study window, and a lab needs two free hours in a row
  inside one window.
  Pin: `packages/plan-domain/src/rebalance/room.test.ts` "a day of several windows has the free half hours of each, and a lab only inside one of them"
  Pin: `packages/plan-domain/src/rebalance/room.test.ts` "a session in the gap between two windows of its day is outside the study hours; one inside either is not"
  Yields to: RB-own-slot
- **RB-own-slot** (holds) A moving session that stands outside the study hours and is still ahead may keep its slot,
  and that slot is room for it alone.
  Pin: `packages/plan-domain/src/rebalance/room.test.ts` "a session outside the study hours is room for itself only"
  Why: it was put there by hand, on purpose.
- **RB-day-limit** (holds) No day holds more study across calendars than the plan's day limit.
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "under a day limit no day holds more than the limit"
  Pin: `packages/plan-domain/src/rebalance/room.test.ts` "under a day limit a day holds what the limit leaves after the other study of that day"
- **RB-budget** (holds) No week goes over the weekly budget unless the request allows it.
  Pin: `packages/plan-domain/src/rebalance/model.test.ts` "holds the weeks to their room unless going over the budget is allowed"
  Pin: `packages/plan-domain/src/rebalance/room.test.ts` "a week's room is the budget less everything else that counts, never below zero"
- **RB-course-start** (holds) A re-balance never moves a course before its first open session. It changes the course's
  rhythm and its end, not its start.
  Pin: `packages/plan-domain/src/rebalance/room.test.ts` "starts at the course's first open session when that comes after the first day"
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "a course that starts later keeps its start, however far the deadline"
- **RB-year** (holds) The room is the 366 days from the first day. A session that finds none within them is reported
  without room.
  Pin: `packages/plan-domain/src/rebalance/room.test.ts` "the room is the year from the first day, at any rhythm and towards any deadline"

## Rhythm and the order of aims

- **RB-order** (holds) Moving sessions keep their order. Only the end of a course can be left without room.
  Pin: `packages/plan-domain/src/rebalance/model.test.ts` "keeps the order of the sessions through running sums, and the unplaced ones are the tail"
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "keeps the order, the room, the budget and the study hours"
- **RB-rhythm** (holds) At a rhythm, each session lands on the study day the rhythm gives it whenever the room allows.
  No day takes more than the rhythm rounded up.
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "at half a session a day the sessions are two study days apart"
- **RB-no-crunch** (holds) After a stretch without room, the course goes on at its rhythm from where it lands. It never
  makes up for the lost days with a crunch.
  Pin: `packages/plan-domain/src/rebalance/model.test.ts` "one every two study days, starting again from where a session had to wait for room"
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "after a week with no budget left, the course keeps its own rhythm"
- **RB-gentlest** (holds) Towards a deadline, the course follows the slowest even rhythm that still ends before the
  deadline. It keeps to the budget whenever that still ends in time.
  Pin: `packages/plan-domain/src/rebalance/model.test.ts` "towards a deadline it is the slowest rhythm that still ends before it"
  Pin: `packages/plan-domain/src/rebalance/model.test.ts` "towards a deadline the budget holds whenever that still ends in time, even where going over is allowed"
- **RB-aims-deadline** (holds) Towards a deadline, the aims are met in this order:
  1. the fewest sessions left out;
  2. the fewest late;
  3. the least over the budget;
  4. the closest to the rhythm;
  5. the lightest week;
  6. the lightest day;
  7. the most sessions staying on their own day;
  8. the earliest days.
  Pin: `packages/plan-domain/src/rebalance/model.test.ts` "towards a deadline: nothing unplaced, nothing late, the least over the budget, then the rhythm"
- **RB-aims-rhythm** (holds) At a rhythm, the aims are met in this order:
  1. the fewest sessions left out;
  2. the closest to the rhythm;
  3. the least over the budget;
  4. the lightest week;
  5. the lightest day;
  6. the most sessions staying on their own day;
  7. the earliest days.
  Pin: `packages/plan-domain/src/rebalance/model.test.ts` "at a rhythm: nothing unplaced, then the rhythm, and a level without terms is left out"
- **RB-levels** (holds) The aims are solved one level at a time. Each level is bound by the best of the levels before
  it, and no aim is weighed against another.
  Pin: `packages/plan-domain/src/rebalance/lp.test.ts` "solves the levels in turn, each bound by the best of the levels before it"
- **RB-time-limit** (holds) Each level has 2 seconds. A level stopped at its limit keeps the best it found, and the
  result says it is not proven best.
  Pin: `packages/plan-domain/src/rebalance/lp.test.ts` "gives every level two seconds unless told otherwise"
  Pin: `packages/plan-domain/src/rebalance/lp.test.ts` "keeps the best found at the time limit, but not as proven best, with the largest gap"

## Time of day

- **RB-keep-slot** (holds) A session whose day stays keeps its slot when the rest of the day still fits after it.
  Pin: `packages/plan-domain/src/rebalance/placement.test.ts` "keeps a session in its own slot when the rest of the day still fits after it"
- **RB-usual-start** (holds) A session that cannot keep its slot looks for a start in this order:
  1. the calendar's usual start on that weekday, in any window;
  2. the slot after the day's previous session;
  3. the nearest free slot.
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "a day of several windows takes a session at the usual start, the next in a later window"
- **RB-never-squeeze** (holds) What the free time of a day cannot hold in order is reported without room, never
  squeezed in.
  Pin: `packages/plan-domain/src/rebalance/placement.test.ts` "refuses what free time cannot hold in order, never squeezing it in"

## The result

- **RB-stable** (holds) Asking the same again moves nothing, and the same question gives the same answer.
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "asking again moves nothing, and the same answer comes twice"
  Yields to: RB-time-limit
- **RB-one-step** (holds) The moves are stored as one `events.move` with reason `rebalance`, so one Undo takes them
  all back.
  Pin: `packages/plan-domain/src/rebalance/change.test.ts` "moves every session that changes its slot as one step, marked as the re-balance of the calendar"
- **RB-all-or-nothing** (holds) While any session finds no room, nothing is offered to store.
  Pin: `packages/plan-domain/src/rebalance/change.test.ts` "is nothing while a session finds no room"
  Why: the rest would move around that session and leave it on top of whatever took its place.
- **RB-why-moved** (holds) Each moved session says why it moved: past, not a study day, day off, outside hours, slot
  taken, or pace.
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "sessions left on a weekend go to the study days, and each says why it moved"
  Pin: `packages/plan-domain/src/rebalance/room.test.ts` "says what is wrong with the slot a session has"

## Options

- **RB-options** (holds) Options widen the request one way at a time:
  - over the budget;
  - Saturday;
  - the weekend;
  - an hour longer.
  Only options that do better than the result are kept, best first. An option the request already uses is not offered.
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "the options are the ways that end a course kept to Mondays sooner, the soonest first"
  Pin: `packages/plan-domain/src/rebalance/options.test.ts` "a way the request already uses is not offered again"
- **RB-option-windows** (holds) A weekend day an option adds takes the set of windows most study days keep. "An hour
  longer" ends only each day's last window an hour later, never past 24:00.
  Pin: `packages/plan-domain/src/rebalance/options.test.ts` "a weekend day takes the windows most study days keep, and a longer day ends its last window later"
- **RB-options-asked** (holds) Options cost one solve each, so they are worked out only when asked for.
  Pin: `packages/plan-service/src/services/rebalance.test.ts` "the options come only when they are asked for"

## The service and the dialog

- **RB-one-at-a-time** (holds) The server solves one re-balance at a time. A request still waiting when a newer one
  comes is dropped.
  Pin: `packages/plan-service/src/services/rebalance.test.ts` "rebalances run one at a time, and one still waiting when a newer one comes is dropped"
- **RB-newest-answer** (holds) The dialog shows only the answer to its newest question.
  Pin: `modules/planner/src/features/reschedule/ui/RescheduleDialog.stories.tsx` "export const OlderAnswerNeverWins"
- **RB-busy-calendar** (holds) The person's calendar is read for busy time. When it does not answer, its busy time is
  left out. It is never written to.
  Pin: `packages/plan-service/src/services/rebalance.test.ts` "a calendar that does not answer leaves the busy time out, and none is read without an address"

## Open

- **RB-ask-on-day-off** (planned) When a day off lands on open sessions, the person is offered a re-balance from that
  day, beside sliding the sessions and leaving them.
  Open: `docs/superpowers/specs/2026-11-29-time-off-design.md`, stage D
- **RB-several-calendars** (question) A re-balance moves one calendar.
  Options: (a) one calendar for each re-balance, as today; (b) several calendars at once, sharing one room, each with
  its own priority or deadline
- **RB-spread-windows** (question) Two sessions on one day go back to back in one window when that window holds both.
  Options: (a) back to back in one window, as today; (b) one session in each window first
- **RB-split-sittings** (question) A re-balance never changes a session's length: it neither splits, merges nor
  resizes it.
  Options: (a) lengths stay, as today; (b) a session may become linked sittings to fit windows shorter than it
