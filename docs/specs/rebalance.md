# Re-balance rules

Reviewed: 2026-12-23 at b048883f. Prefix: RB. Why and how: `docs/rebalancing.md`. Intent and open items:
`.claude/skills/planner-scheduling/features/placement/rebalance.md`.

These rules cover re-balancing one course or several, from the request to the stored change, in the Reschedule
dialog and the MCP tool. Shift, the free slot, New course and catch-up are other placers, and none of these rules binds them. The
study time and the room a re-balance places into are in [rebalance-room.md](rebalance-room.md), with their terms.

## Terms

- **course**: a calendar a re-balance names. A request names one, or several in order of priority.
- **priority**: the order of the courses in the request; the first is the highest.
- **moving session**: an open session of a course that starts on or after the first day and is not a review.
- **first day**: the day a re-balance starts from.
- **rhythm**: sessions per study day.
- **deadline**: the date typed in the request for a course, or else its calendar's milestone.

## The request

- **RB-named-courses** (holds) A re-balance moves only the moving sessions of the courses it names, each course in
  order of start, and every other event of the plan stays where it is.
  Pin: `packages/plan-domain/src/rebalance/request.test.ts` "are the open sessions of the calendar from the first day on, by start"
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "two courses share one room: no two sessions meet, each keeps its order, no week passes the budget"
- **RB-several-calendars** (holds) Several courses re-balanced together share one room: the free slots, the day room,
  the day limit, one lab a day and the weekly budget. Each keeps its own target, deadline, days off and order, and
  the order holds inside a course, never between two, on a day as over the days.
  Pin: `packages/plan-domain/src/rebalance/request.test.ts` "takes the courses after the first in order of priority, each with its own target and deadline"
  Pin: `packages/plan-domain/src/rebalance/placement.test.ts` "sessions of two courses keep the order of each course, not of the courses"
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "a course named second keeps the slots it has in a window the first course does not use"
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "a course on pause takes none of those days; the other course studies on them"
  Pin: `packages/plan-domain/src/rebalance/model.test.ts` "the order holds inside each course and never between two"
  Pin: `apps/mcp/src/server.test.ts` "rebalance_calendar with further courses answers one update naming them all, and a report per course"
  Why: "re-balance moves several courses at once in one shared room, each with its own priority and deadline" (the
  owner, 14 Dec, "as recommended").
- **RB-word** (holds) Wherever a person acts, re-balancing is called **Перепланировать** ("Reschedule", "Reprogramar"):
  the Reschedule dialog's mode reads «Сдвинуть | Перепланировать», the pull offer, the day-off ask and the history say
  the same verb.
  Pin: `packages/i18n/src/words.test.ts` "one word per idea: missed, waiting, skipped, not done and reschedule read the same everywhere"
- **RB-what-stays** (holds) Reviews, done sessions and sessions before the first day never move.
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "a session at 21:00 whose day stays keeps 21:00, and reviews never move"
  Why: a review's spacing follows the module it reviews, not the course's rhythm.
- **RB-stays-stored** (holds) A re-balance that would move or split a session marked done or skipped after it was
  worked out is refused when it is stored, whoever stores it.
  Pin: `packages/plan-domain/src/core/changes.test.ts` "a re-balance never moves or splits a session done or skipped since it was worked out"
  Why: a session is marked done from the Mac or the Focus page while a preview stands; storing that preview must not
  move it (review of the preview, 15 Dec).
- **RB-stays-off-days** (holds) A re-balance that would move or split a session onto a study day its course keeps
  off in the plan as it is stored, a day set apart by an earlier change of the same update included, is refused,
  whoever stores it; a move asked by name stays a warning.
  Pin: `packages/plan-domain/src/core/changes.test.ts` "a move or a sitting onto a day set apart earlier in the same update is refused"
  Pin: `packages/plan-domain/src/core/changes.test.ts` "after midnight inside the evening's window it is the evening's study, for a re-balance and a day off alike"
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "seed %i keeps the order, the room, the budget and the study hours"
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "a day off after a night window takes no session, the hour after midnight of the evening before it does"
  Why: a day off and a re-balance's sitting on it in one update were stored with a warning, while the moves riding
  on a day off were refused (TA-ask-moves; final review of v2, 15 Dec).
- **RB-under-way-stays** (holds) A session under way, started and not yet ended, never moves, and its slot stays
  taken; the rest of its day is still room. A session taken ahead is one.
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "a session taken ahead and under way stays where it is: a re-balance from today moves only the rest"
  Why: the review of W6, 15 Dec: a re-balance offered after a take ahead moved the session being studied.
- **RB-frozen-part** (holds) A request may freeze the near part: today's study day, or the days up to the Sunday of
  this week. Of each course the sessions at its head that are still ahead, inside that part and in a sound slot stay
  where they are, and no other session of the course lands on a day before the last of them.
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "a frozen week keeps the sessions at the head of the course, and the rest land after them"
  Why: "yes to both rulings" (the owner, 22 Dec, ruling 7 of `docs/rebalance-creative-approaches-research.md`): what
  is about to be studied should not shift under the person.
- **RB-frozen-in-order** (holds) The frozen part of a course ends at its first session that is missed or stands in a
  slot at fault: the sessions after it move like the rest, and the report counts them as `loose`, the held ones as
  `kept`.
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "a frozen week keeps the sessions at the head of the course, and the rest land after them"
  Why: the order of a course is kept (RB-named-courses), so a session cannot stay behind one that has to move.
- **RB-frozen-default** (holds) The dialog opens with this week frozen, shows how many sessions that kept and how many
  it could not, and remembers another choice (nothing, today) in the browser. A tool freezes nothing unless asked.
  Pin: `modules/planner/src/features/reschedule/ui/RescheduleDialog.stories.tsx` "export const ThisWeekStays:"
  Why: the owner's ruling 7, 22 Dec: "this week" by default, remembered.
- **RB-frozen-held** (holds) When a frozen part keeps sessions and the answer moves none, the dialog says that
  nothing moves while they are left as they are, and one press asks again with nothing frozen, for this re-balance
  only. An opening that asks for it (days just opened, TA-opened-offer) starts with nothing frozen.
  Pin: `modules/planner/src/features/reschedule/ui/RescheduleDialog.stories.tsx` "export const NothingMovesWhileThisWeekStays:"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const OfferAfterADayIsOpened"
  Why: the owner, 22 Dec: "`Finish by` is disabled". A course whose open sessions were all in this week and the next
  moved nothing with this week frozen, so Apply was off and the dialog said the plan already did this.
- **RB-paces** (holds) An answer for one course carries a table of the six rhythms: for each, the day the course
  would end, the heaviest week and the sessions after the deadline, worked out without a solve from the days the
  sessions aim at. The dialog shows it under the rhythms, and a row picks its rhythm.
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "the table of rhythms says where each would end, and a solve at that rhythm ends there"
  Pin: `modules/planner/src/features/reschedule/ui/RescheduleDialog.stories.tsx` "export const WhereEachRhythmEnds:"
  Why: a rhythm is chosen blind otherwise; the table shows where one more session a day stops buying anything.
- **RB-slide** (holds) The repair `slide` takes no search: each course keeps the days its sessions still ahead stand
  on, its open sessions take those days in order, and the sessions left over go after the last day. A day or a week
  that cannot take the session that comes to it passes it to the next day that can.
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "a slide gives each open session the day of the next one of its course, and is offered beside a search"
  Why: "yes to both rulings" (the owner, 22 Dec, ruling 8): after a missed session the calendar keeps its slots and
  the topics move along them, the same way every time.
- **RB-slide-offered** (holds) A slide is never done unasked: a searched answer lists it in `repairs` with its report
  while a session of the request is not marked and the slide places them all, and the dialog offers it under `How`.
  Pin: `modules/planner/src/features/reschedule/ui/RescheduleDialog.stories.tsx` "export const SlideTheTopics:"
  Why: the owner's ruling 8, 22 Dec: offered as a named repair, never automatic.
- **RB-shapes** (holds) Beside the answer asked for the dialog shows up to two named ones as cards, by the same numbers
  (the end, the course's fullest day, the moves, what is late), each only when every session has room in it and it
  differs from the others: **As soon as possible**, every session on the first day it fits, inside the budget, the day
  limit and the frozen part; and **Fewest moves**, where every course with a date meets it and then as few sessions as
  can be leave their day. The answer asked for is the one taken until a card is pressed.
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "the soonest end fills each day in order, several courses in turn, and is offered beside a search (RB-shapes, RB-soonest-share)"
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "the fewest moves meets the date and moves only what is at fault or past it (RB-shapes)"
  Pin: `modules/planner/src/features/reschedule/ui/RescheduleDialog.stories.tsx` "export const ThreePlansToChooseFrom:"
  Why: rulings 1 and 6 of the re-balance research, taken as recommended when the owner had stage R4 finished (25 Dec).
- **RB-soonest-share** (holds) In a soonest answer of several courses each course gets room in proportion to the hours
  it has left; the priority of the courses only breaks a tie.
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "the soonest end fills each day in order, several courses in turn, and is offered beside a search (RB-shapes, RB-soonest-share)"
  Why: ruling 3, taken as recommended (25 Dec): in strict order the last course waits for weeks.
- **RB-rhythms** (holds) A rhythm is 1/3, 1/2, 1, 3/2, 2 or 3 sessions per study day, and any other is refused.
  Pin: `packages/plan-domain/src/rebalance/request.test.ts` "refuses a rhythm that is not offered"
- **RB-deadline-needed** (holds) Aiming at a deadline needs one, typed or the calendar's milestone, after the first day.
  Pin: `packages/plan-domain/src/rebalance/request.test.ts` "refuses the deadline mode when neither the request nor the calendar has a deadline"
  Pin: `packages/plan-domain/src/rebalance/request.test.ts` "refuses a deadline on or before the first day"
- **RB-deadline-kept** (holds) A deadline typed in the dialog becomes the calendar's milestone, stored as its own step
  before the moves.
  Pin: `modules/planner/src/features/reschedule/ui/RescheduleDialog.stories.tsx` "export const FinishBy:"
- **RB-max-sessions** (holds) A request of more than 300 moving sessions, over all its courses, is refused with a
  message.
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "refuses more than 300 sessions"

## Rhythm and the order of aims

- **RB-order** (holds) A course's moving sessions keep their order. Only the end of a course can be left without room.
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
- **RB-even-when-late** (holds) Towards a deadline no placement can meet, the course aims at its earliest placement
  with each week's sessions spread evenly over that week's days. Every week keeps its sessions, and the last week
  stays as it is, so the course ends on the same day.
  Pin: `packages/plan-domain/src/rebalance/model.test.ts` "towards a deadline nothing can meet, it is the earliest placement, each week but the last spread over its days"
  Why: the earliest placement fills each week from Monday, three sessions on a day beside empty days (owner, 22 Dec:
  "events doesn't have uniform distribution").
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
- **RB-aims-several** (holds) With several courses, the aims are met in this order, each one course by course in
  order of priority:
  1. the fewest sessions left out;
  2. each course's own aim: the fewest late towards a deadline, the closest to the rhythm at a rhythm;
  3. the least over the budget;
  4. towards a deadline, the closest to the gentlest rhythm;
  5. the lightest week;
  6. the lightest day;
  7. the most sessions staying on their own day;
  8. the earliest days.
  With one course this is RB-aims-deadline or RB-aims-rhythm.
  Pin: `packages/plan-domain/src/rebalance/model.test.ts` "the aims go level by level, each course by course in order of priority"
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "the course first in priority meets its deadline; named second, it gives way"
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "towards their deadlines, the course below is in time before the one above keeps its even pace"
- **RB-room-by-priority** (holds) Each course's rhythm is laid out in the room the courses above it leave.
  Pin: `packages/plan-domain/src/rebalance/model.test.ts` "each course's rhythm is laid out in the room the courses above it leave"
- **RB-levels** (holds) The aims are solved one level at a time. Each level is bound by the best of the levels before
  it, and no aim is weighed against another.
  Pin: `packages/plan-domain/src/rebalance/lp.test.ts` "solves the levels in turn, each bound by the best of the levels before it"
- **RB-floor-skipped** (holds) A level whose terms cannot go below 0 and whose best so far is already 0 is held at 0
  without a solve.
  Pin: `packages/plan-domain/src/rebalance/lp.test.ts` "holds a level already at its floor without a solve, bound all the same"
- **RB-work-limit** (holds) Each level searches at most 1,000 nodes. A level stopped at that count keeps the best it
  found, and the result says it is not proven best.
  Pin: `packages/plan-domain/src/rebalance/lp.test.ts` "keeps the best found at the count of nodes, but not as proven best, with the largest gap"
  Pin: `packages/plan-data/src/highs/solver.test.ts` "a search cut at a count of nodes says so, and gives the same answer twice"
  Why: a count cuts the search at the same step on every run; a clock does not (owner, 22 Dec: "not clear and stable").
- **RB-clock-guard** (holds) Each level has 10 seconds. A level the clock stops is dropped and no level after it is
  solved: the answer is that of the levels before it, or the start when it was the first, and the result says it is
  not proven best.
  Pin: `packages/plan-domain/src/rebalance/lp.test.ts` "drops a level the clock stopped and solves none after it: the answer is that of the levels before"
  Pin: `packages/plan-domain/src/rebalance/lp.test.ts` "gives every level a count of nodes, and ten seconds as a guard, unless told otherwise"
  Why: where the clock cuts depends on the machine, so what it cut is not the answer to the question.

## Time of day

- **RB-keep-slot** (holds) A session whose day stays keeps its slot when the rest of the day still fits after it.
  Pin: `packages/plan-domain/src/rebalance/placement.test.ts` "keeps a session in its own slot when the rest of the day still fits after it"
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "a session kept outside the study hours stays, though the day has several windows (RB-keep-slot)"
  Yields to: RB-spread-windows
- **RB-usual-start** (holds) A session that cannot keep its slot looks for a start in this order:
  1. the calendar's usual start on that weekday, in any window;
  2. the slot after the day's previous session;
  3. the nearest free slot.
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "a day of several windows takes a session at the usual start, the next in a later window"
  Yields to: RB-spread-windows
- **RB-spread-windows** (holds) A day's sessions take one study window each before any window takes two: among the
  starts a session may take, the one that leaves the day's sessions in the most windows wins. A window holds a session
  when a session of any course lies in it. A session that would keep its slot moves only to spread the day's own
  sessions: a window held by a session that stays never pushes it out, so one session alone on its day stays.
  Pin: `packages/plan-domain/src/rebalance/placement.test.ts` "two sessions of a day take a window each before one takes two"
  Pin: `packages/plan-domain/src/rebalance/placement.test.ts` "a window that holds a session of another course counts as taken"
  Pin: `packages/plan-domain/src/rebalance/placement.test.ts` "one session whose day stays keeps its slot beside a window another course holds"
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "one session whose day stays keeps its slot beside a window another course holds"
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "two sessions a day over three windows take a window each, and asking again moves nothing"
  Why: "a day's sessions go one per study window first" (the owner, 14 Dec, "as recommended").
- **RB-split-sittings** (holds) A re-balance splits a session into sittings only when the whole answer leaves it
  out or late and it is longer than every free run of its course's study days before the deadline. Each sitting is
  that longest run, the last the rest; a lab, a repeat or a session kept in its own slot outside the hours is never
  split. The answer with sittings stands only when it leaves fewer sessions out, or as many and fewer late.
  Pin: `packages/plan-domain/src/rebalance/split.test.ts` "a session late or left out and longer than every free run becomes sittings of that run, the rest last"
  Pin: `packages/plan-domain/src/rebalance/split.test.ts` "never a session in time, a lab, a repeat, one kept outside the hours, or one a free run still holds"
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "a two-hour session no window before the deadline holds goes in two sittings of an hour, in its place"
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "never a lab, and never a session a whole slot before the deadline still holds"
  Why: "re-balance may split a session into linked sittings, only as a last resort when no whole slot fits before
  the deadline" (the owner, 14 Dec, "as recommended").
- **RB-split-length** (holds) Sittings fall on the half-hour grid and none is shorter than half an hour, as with
  splitting in halves: a shorter rest takes half an hour from the sitting before it, and a session whose run is only
  half an hour long stays whole rather than leave a sitting under half an hour.
  Pin: `packages/plan-domain/src/rebalance/split.test.ts` "no sitting is shorter than half an hour: the sitting before the last gives it the half hour it lacks"
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "a session of an hour and a quarter goes in sittings of half an hour and three quarters, none shorter"
  Why: a quarter-hour sitting is not a sitting (review, 14 Dec); `splitInHalves` keeps the same half hour.
- **RB-split-pace** (holds) The sittings of a session take its place in the course's order and count as one
  session in the rhythm, the ones a re-balance makes and the ones already in the plan alike.
  Pin: `packages/plan-domain/src/rebalance/model.test.ts` "the sittings of a split session count as one session: the next sitting aims at the day of the one before"
  Pin: `packages/plan-domain/src/rebalance/split.test.ts` "a sitting in the plan counts with the session just before it in its course, when it is part of that one"
- **RB-split-said** (holds) The report names each split session, its length, the longest run that forced the split
  and the number of sittings; the sittings are stored in the same step as the moves.
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "a two-hour session no window before the deadline holds goes in two sittings of an hour, in its place"
  Pin: `packages/plan-domain/src/core/changes.test.ts` "a re-balance's sittings are the same step: the first part keeps the uid, the others link to it"
  Pin: `modules/planner/src/features/reschedule/ui/RescheduleDialog.stories.tsx` "export const SplitSaid:"
- **RB-never-squeeze** (holds) What the free time of a day cannot hold in order is reported without room, never
  squeezed in.
  Pin: `packages/plan-domain/src/rebalance/placement.test.ts` "refuses what free time cannot hold in order, never squeezing it in"

## The result

- **RB-stable** (holds) Asking the same again moves nothing, and the same question gives the same answer.
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "asking again moves nothing, and the same answer comes twice"
  Yields to: RB-clock-guard
- **RB-one-step** (holds) The moves and sittings of every course are stored as one `events.move` with reason
  `rebalance`, so one Undo takes them all back; an answer that only splits stores one with no moves, and the update
  schema takes it as the parser does.
  Pin: `packages/plan-domain/src/rebalance/change.test.ts` "moves every session that changes its slot as one step, marked as the re-balance of the calendar"
  Pin: `packages/plan-domain/src/rebalance/change.test.ts` "with several courses, every course moves in the one step, and the step names them all"
  Pin: `packages/plan-domain/src/protocol/schema.test.ts` "the schema takes a re-balance that only splits a session, as the parser does"
- **RB-all-or-nothing** (holds) While any session finds no room, nothing is offered to store.
  Pin: `packages/plan-domain/src/rebalance/change.test.ts` "is nothing while a session finds no room"
  Why: the rest would move around that session and leave it on top of whatever took its place.
- **RB-why-moved** (holds) Each moved session whose slot was at fault says the fault: past, not a study day, day off,
  outside hours, or slot taken.
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "sessions left on a weekend go to the study days, and each says why it moved"
  Pin: `packages/plan-domain/src/rebalance/room.test.ts` "says what is wrong with the slot a session has"
- **RB-torn-topics** (holds) A report of an answer that moves a session says how many of the course's topics of
  several parts have two parts four or more calendar days apart, and how many had before, when either is above none.
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "the report counts the topics a slower rhythm tears: parts four days or more apart"
  Why: "connected events splitted by days, instead of being keeped together" (the owner, 22 Dec): until the program
  can keep a topic together, the answer says what it tears.
- **RB-why-put-back** (holds) Each moved session whose slot was sound says the first thing that would break were it
  put back on its day alone, in this order:
  1. the order of its course, when a neighbour moved past its day or onto it;
  2. the day has no room for it beside the other courses' sessions;
  3. the week has no budget for it beside the other courses' sessions, unless weeks may go over the budget;
  4. it would be after its date, and is before it now;
  5. its week would be heavier than the heaviest week;
  6. its day would hold more of its course than the course's heaviest day;
  7. nothing: it went earlier in a course that stays behind its date, to end sooner; or else for the rhythm.
  Pin: `packages/plan-domain/src/rebalance/why.test.ts` "a moved session says what would break were it put back alone: the room first, then an aim"
  Why: one word for every move, "pace", explained none (owner, 22 Dec: "not clear"); a reason found by undoing the
  move is true by construction.
- **RB-why-follows** (holds) A session that moved only for the order of its course takes the reason of the neighbour
  it follows when that is the date, the earliest finish or the rhythm, and says the order otherwise.
  Pin: `packages/plan-domain/src/rebalance/why.test.ts` "a moved session says what would break were it put back alone: the room first, then an aim"
  Why: those three are true of the whole course; "its day is full" is true of the first session of a run only.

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
  - an hour longer;
  - nothing frozen, when the request freezes a part (RB-frozen-part).
  Only options that do better than the result are kept, best first. An option the request already uses is not offered.
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "the options are the ways that end a course kept to Mondays sooner, the soonest first"
  Pin: `packages/plan-domain/src/rebalance/options.test.ts` "each wider request adds room in one way, and a weekend day takes the hours most study days keep"
  Pin: `packages/plan-domain/src/rebalance/options.test.ts` "a way the request already uses is not offered again"
- **RB-option-together** (holds) When sessions are late or without room and no one option mends that, options are
  combined, one more at a time and the mildest first (an hour longer, Saturday, over the budget, the weekend), until
  every session is in before its date; what gives way is named. The day limit and a day off never give way.
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "when no one option is enough, the mildest few together are offered (RB-option-together)"
  Pin: `modules/planner/src/features/reschedule/ui/RescheduleDialog.stories.tsx` "export const SeveralLimitsGiveWayTogether:"
  Why: ruling 2 of the re-balance research and its order, taken as recommended (25 Dec). A row of an answer rather than
  four ticks: the dialog asks for them by itself when a date is missed, and one press takes them.
- **RB-option-windows** (holds) A weekend day an option adds takes the set of windows most study days keep. "An hour
  longer" ends only each day's last window an hour later. It ends at 24:00 at the latest, unless that window already
  runs past midnight, and never runs into the next day's window.
  Pin: `packages/plan-domain/src/rebalance/options.test.ts` "a weekend day takes the windows most study days keep, and a longer day ends its last window later"
  Pin: `packages/plan-domain/src/rebalance/options.test.ts` "an hour longer passes midnight only for a window that already runs past it, and never into the next day"
- **RB-options-asked** (holds) Options cost one solve each, so they are worked out only when asked for.
  Pin: `packages/plan-service/src/services/rebalance.test.ts` "the options come only when they are asked for"

## Two answers side by side

- **RB-compare** (holds) One answer can be put aside; once a setting is changed, the dialog shows it, the new answer and
  the plan as it stands in one table: the last session, the heaviest week, the sessions past the deadline or without
  room when there are any, the nights and the sessions moved. Each answer is named by the settings the other lacks.
  Pin: `modules/planner/src/features/reschedule/ui/RescheduleDialog.stories.tsx` "export const TwoAnswersSideBySide:"
  Why: changing a setting replaced the answer, so two could be compared only from memory (`docs/planner-shape-research.md`, §7).
- **RB-compare-swap** (holds) The answer put aside comes back with every setting it was asked with, and the one on screen
  takes its place. Apply and Show take the answer on screen only.
  Pin: `modules/planner/src/features/reschedule/ui/RescheduleDialog.stories.tsx` "export const TwoAnswersSideBySide:"
- **RB-compare-option** (holds) Taking an option puts the answer it was offered for aside, unless one already is.
  Pin: `modules/planner/src/features/reschedule/ui/RescheduleDialog.stories.tsx` "export const AnOptionTakenIsCompared:"
- **RB-compare-same-plan** (holds) An answer put aside is dropped when the courses change, and not shown on another plan.
  Pin: `modules/planner/src/features/reschedule/ui/RescheduleDialog.tsx` "const besides = aside?.plan === plan ? aside : null"
- **RB-compare-nights** (holds) A night is counted when an open study session runs past midnight or starts before 05:00.
  Pin: `modules/planner/src/features/reschedule/ui/RescheduleDialog.stories.tsx` "export const TwoAnswersSideBySide:"

## The service and the dialog

- **RB-one-at-a-time** (holds) The server solves one re-balance at a time. A request still waiting when a newer one
  comes is dropped.
  Pin: `packages/plan-service/src/services/rebalance.test.ts` "rebalances run one at a time, and one still waiting when a newer one comes is dropped"
- **RB-newest-answer** (holds) The dialog shows only the answer to its newest question.
  Pin: `modules/planner/src/features/reschedule/ui/RescheduleDialog.stories.tsx` "export const OlderAnswerNeverWins"
- **RB-dialog-several** (holds) In Re-balance mode the dialog takes several courses. With two or more it lists them
  in order of priority, the nearest deadline first and then the queue order (SC-queue-reads), each with its deadline;
  ↑ and ↓ move a course in this request alone, and the order is the request. A course without a deadline has a
  rhythm in its row: As now, the default, aims at the day after its last open session at its own rhythm, never an
  offered rhythm rounded slower; or a rhythm picked there. A deadline typed for a course is kept as its calendar's.
  Tab takes a row's controls in the order they stand, on a phone and on a wide screen.
  Pin: `modules/planner/src/features/reschedule/ui/RescheduleDialog.stories.tsx` "export const SeveralCoursesInOrder:"
  Pin: `modules/planner/src/features/reschedule/ui/RescheduleDialog.stories.tsx` "export const SeveralTabsInReadingOrder:"
  Pin: `modules/planner/src/features/reschedule/ui/RescheduleDialog.stories.tsx` "export const ARhythmPerCourse:"
  Pin: `modules/planner/src/features/reschedule/model/courses.test.ts` "the first course leads, the rest follow in `also`: a deadline aims at it, none aims at the finish of now"
  Pin: `modules/planner/src/features/reschedule/model/courses.test.ts` "a rhythm picked for a course without a deadline is asked as it is; a deadline still wins"
  Pin: `modules/planner/src/features/reschedule/ui/RescheduleDialog.stories.tsx` "export const CourseOrderChangesTheRequest:"
  Pin: `modules/planner/src/features/reschedule/model/courses.test.ts` "the nearest deadline first, then the courses without one in the queue order"
- **RB-gain-each** (holds) With several courses, the dialog says the whole in a line and gives each course a card:
  its gain, its moves, and what is late or left out. A reason that binds more than one course is said once, under
  the whole.
  A course below another that ends later is said to give way when it aims at its finish of now or at a rhythm no
  slower than its pace; one at a slower rhythm is not, since that rhythm alone moves its finish.
  Pin: `modules/planner/src/features/reschedule/model/courses.test.ts` "a course keeping its finish, or at a rhythm no slower than its pace, gives way when it ends later"
  Pin: `modules/planner/src/features/reschedule/ui/RescheduleDialog.stories.tsx` "export const ACardPerCourse:"
  Pin: `modules/planner/src/features/reschedule/ui/RescheduleDialog.stories.tsx` "export const SeveralWithNothingToChange:"
  Pin: `modules/planner/src/features/reschedule/ui/RescheduleDialog.stories.tsx` "export const SeveralGainingNothing:"
- **RB-preview-on-grid** (holds) A re-balance can be shown on the calendar before it is stored, with each course's
  finish before and after, its weeks and their room, and the reasons where they bind ([change-preview.md](change-preview.md)).
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "the room of each week to the finish: the budget left, the free hours of the windows and the hours used"
  Pin: `modules/planner/src/features/reschedule/ui/RescheduleDialog.stories.tsx` "export const ARebalanceIsShownWithItsPrice"
- **RB-busy-calendar** (holds) The person's calendar is read for busy time. When it does not answer, its busy time is
  left out. It is never written to.
  Pin: `packages/plan-service/src/services/rebalance.test.ts` "a calendar that does not answer leaves the busy time out, and none is read without an address"
- **RB-ask-on-day-off** (holds) When new days set apart land on open sessions, the form asks, with re-balancing their
  courses from that day, in the queue order (SC-queue-reads), first and chosen, then sliding them, then leaving them;
  the cost of the re-balance shows before anything is stored, and the days and the moves are one change, the sittings
  with them (TA-ask-sittings).
  Pin: `modules/planner/src/features/plan-settings/ui/DaysOffDialog.stories.tsx` "export const ReBalancesFromThatDayFirst"
  Pin: `modules/planner/src/shared/ui/day-off/rebalance.test.ts` "each course is re-balanced in turn, from that day, at its pace, on the plan with the moves before it"
  Pin: `packages/plan-domain/src/core/changes.test.ts` "the days and the moves a re-balance worked out on them are stored together, as one step"
  Pin: `modules/planner/src/shared/ui/day-off/rebalance.test.ts` "what the ask keeps is the moves and the sittings the re-balance found, each only when there is one"
  Why: the owner, 14 Dec (v2, ruling 8): "the planner asks, with "Re-balance from that day" first, beside sliding and
  leaving them".
