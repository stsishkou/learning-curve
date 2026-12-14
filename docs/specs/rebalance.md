# Re-balance rules

Reviewed: 2026-12-06 at 812412a. Prefix: RB. Why and how: `docs/rebalancing.md`. Intent and open items:
`.claude/skills/planner-scheduling/features/placement/rebalance.md`.

These rules cover re-balancing one calendar, from the request to the stored change, in the Reschedule dialog and the
MCP tool. Shift, the free slot, New course and catch-up are other placers, and none of these rules binds them. The
study time and the room a re-balance places into are in [rebalance-room.md](rebalance-room.md), with their terms.

## Terms

- **moving session**: an open session of the re-balanced calendar that starts on or after the first day and is not a
  review.
- **first day**: the day a re-balance starts from.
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

- **RB-gain** (holds) The dialog leads with what the re-balance buys against the plan as it stands: the days the
  finish moves by, how the heaviest week changes, and whether anything stops being late.
  Pin: `packages/plan-domain/src/rebalance/gain.test.ts` "a sooner or later finish, a lighter week, a session no longer late or a faulty slot left is a change"
  Pin: `modules/planner/src/features/reschedule/ui/RescheduleDialog.stories.tsx` "export const TheGainLeads:"
  Why: "visually it is unclear what the result and what the difference, and what the benefits user gets" (the owner,
  6 Dec).
- **RB-no-gain** (holds) A re-balance whose sessions would move for the same finish, no lighter week, nothing less
  late and no faulty slot left is said to gain nothing, and Apply is not the dialog's leading button then.
  Pin: `packages/plan-domain/src/rebalance/gain.test.ts` "sessions that would move for the same finish and no lighter week gain nothing"
  Pin: `modules/planner/src/features/reschedule/ui/RescheduleDialog.stories.tsx` "export const NothingGainedIsSaid:"
  Why: at the rhythm the dialog opens with, the owner's plan moved 13 sessions for nothing
  (`docs/reschedule-research.md`, run B).
- **RB-nothing-to-change** (holds) When no session moves and every session has room, the dialog says the plan already
  does what was asked.
  Pin: `packages/plan-domain/src/rebalance/gain.test.ts` "a plan that already does what is asked has nothing to change"
  Pin: `modules/planner/src/features/reschedule/ui/RescheduleDialog.stories.tsx` "export const NothingToChangeIsSaid:"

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
  longer" ends only each day's last window an hour later. It ends at 24:00 at the latest, unless that window already
  runs past midnight, and never runs into the next day's window.
  Pin: `packages/plan-domain/src/rebalance/options.test.ts` "a weekend day takes the windows most study days keep, and a longer day ends its last window later"
  Pin: `packages/plan-domain/src/rebalance/options.test.ts` "an hour longer passes midnight only for a window that already runs past it, and never into the next day"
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
- **RB-ask-on-day-off** (holds) When new days set apart land on open sessions, the form asks, with re-balancing their
  courses from that day first and chosen, then sliding them, then leaving them; the cost of the re-balance shows
  before anything is stored, and the days and the moves are one change.
  Pin: `modules/planner/src/features/plan-settings/ui/DaysOffDialog.stories.tsx` "export const ReBalancesFromThatDayFirst"
  Pin: `modules/planner/src/shared/ui/day-off/rebalance.test.ts` "each course is re-balanced in turn, from that day, at its pace, on the plan with the moves before it"
  Pin: `packages/plan-domain/src/core/changes.test.ts` "the days and the moves a re-balance worked out on them are stored together, as one step"
  Why: the owner, 14 Dec (v2, ruling 8): "the planner asks, with "Re-balance from that day" first, beside sliding and
  leaving them".

## Open

- **RB-several-calendars** (question) A re-balance moves one calendar.
  Options: (a) one calendar for each re-balance, as today; (b) several calendars at once, sharing one room, each with
  its own priority or deadline
- **RB-spread-windows** (question) Two sessions on one day go back to back in one window when that window holds both.
  Options: (a) back to back in one window, as today; (b) one session in each window first
- **RB-split-sittings** (question) A re-balance never changes a session's length: it neither splits, merges nor
  resizes it.
  Options: (a) lengths stay, as today; (b) a session may become linked sittings to fit windows shorter than it
