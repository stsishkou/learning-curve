# Re-balance rules: study time and room

Reviewed: 2026-12-06 at 093a442. Prefix: RB. Why and how: `docs/rebalancing.md`. Intent and open items:
`.claude/skills/planner-scheduling/features/placement/rebalance.md` and
`.claude/skills/planner-scheduling/concepts/time-and-room.md`.

These rules cover the hours a re-balance may place a session in and the room it finds there. The request, the rhythm
and the rest are in [rebalance.md](rebalance.md), which holds the terms used here and not defined below.

## Terms

- **study window**: hours of one weekday kept for study, on the half-hour grid. It starts before midnight and may end
  after it: an end before the start is on the next day.
- **study time**: the study windows of the week. They are the plan's own unless the request gives its own for that
  re-balance.
- **day off**: a holiday of the plan, a day a busy all-day event of the plan covers, or a day the person's calendar
  takes whole.
- **study day**: a date whose weekday has a study window and that is not a day off.
- **study day of a moment**: the date before when the moment falls after midnight inside a study window that opened
  on that date; otherwise the date it falls on.
- **free slot**: a half hour inside a study window of a study day that nothing busy takes and that has not started.

## Study time

- **RB-windows-gap** (holds) Two study windows of one weekday never overlap or touch. Windows of two weekdays may
  touch but never overlap, a window past midnight with the next weekday's and Sunday's with Monday's included.
  Pin: `packages/plan-domain/src/core/changes.test.ts` "a study day may keep several windows, earliest first, with a gap between each two"
  Pin: `packages/plan-domain/src/core/study-window.test.ts` "the part after midnight shares no time with the next day, Sunday into Monday as well"
  Pin: `modules/planner/src/shared/ui/StudyTimeEditor.test.ts` "the hours after midnight may meet the next day's, not overlap them, Sunday's and Monday's as well"
  Why: a session across the point where two windows of one day met would fit that day's free time but lie in neither;
  two days keep their own free time.
- **RB-windows-night** (holds) A study window whose end is before its start ends on the next day. One whose end is its
  start, or that starts at 24:00, is refused, and midnight as an end is kept as 24:00.
  Pin: `packages/plan-domain/src/core/study-window.test.ts` "a window whose end is before its start ends the next day, and midnight as an end is 24:00"
  Pin: `packages/plan-domain/src/core/study-window.test.ts` "a window is shorter than a day and starts before midnight"
  Pin: `packages/plan-domain/src/rebalance/request.test.ts` "hours that end before they start run past midnight; hours that end where they start are refused"
  Pin: `modules/planner/src/shared/ui/StudyTimeEditor.stories.tsx` "export const ANightWindowEndsTheNextDay:"
  Why: the owner studies 23:00 to 01:00 and asked that it not be an error (3 Dec).
- **RB-study-day-of** (holds) A session counts toward the study day of its start for days off, the day limit, the
  weekly budget, the rhythm and the report.
  Pin: `packages/plan-domain/src/core/study-window.test.ts` "after midnight, inside a window that began the evening before, it is that evening"
  Pin: `packages/plan-domain/src/rebalance/room.test.ts` "a session after midnight inside it is of the evening before, and inside the study hours"
  Pin: `packages/plan-domain/src/rebalance/room.test.ts` "under a day limit, study after midnight counts toward the evening it began in"
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "a window past midnight takes sessions after midnight, and a session at 23:00 that changes day keeps 23:00"
  Why: the hour after midnight is the evening's study. A fixed day boundary such as 04:00 was weighed and not taken: it
  would move an early-morning window to the day before (`docs/overnight-sessions-research.md`).
- **RB-windows-order** (holds) Study windows are kept Monday first, then by start.
  Pin: `packages/plan-domain/src/core/changes.test.ts` "a study day may keep several windows, earliest first, with a gap between each two"
- **RB-default-time** (holds) With no study time in the plan or the request, the study days are Monday to Friday. Their
  window is the smallest on the half-hour grid that holds the start and the end of nine in ten open weekday sessions.
  It runs past midnight when the sessions do. With no open weekday sessions, it is 10:00–18:00.
  Pin: `packages/plan-domain/src/rebalance/request.test.ts` "is the smallest window that holds nine of ten open weekday sessions"
  Pin: `packages/plan-domain/src/rebalance/request.test.ts` "runs past midnight when the sessions do, and a day limit ends it after that many hours"
  Pin: `packages/plan-domain/src/rebalance/request.test.ts` "is not stretched by a couple of sessions put late in the evening by hand"
- **RB-guess-to-mine** (holds) A guessed study time becomes the plan's own only when the person says so: by ticking
  it or changing it in Settings, or by saving the hours of a re-balance with its moves.
  Pin: `modules/planner/src/features/plan-settings/ui/SettingsDialog.stories.tsx` "export const SuggestedHoursBecomeMineByATick:"
  Pin: `modules/planner/src/features/reschedule/ui/RescheduleDialog.stories.tsx` "export const HoursSavedWithTheMoves:"
  Why: Settings showed the guess as if it were kept and stored nothing on Save, so the hours moved with the sessions.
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
  Pin: `packages/plan-domain/src/rebalance/room.test.ts` "busy time after midnight takes its slots"
  Yields to: RB-own-slot
- **RB-one-window** (holds) A moving session lies inside one study window, and a lab needs two free hours in a row
  inside one window.
  Pin: `packages/plan-domain/src/rebalance/room.test.ts` "a day of several windows has the free half hours of each, and a lab only inside one of them"
  Pin: `packages/plan-domain/src/rebalance/room.test.ts` "a session in the gap between two windows of its day is outside the study hours; one inside either is not"
  Pin: `packages/plan-domain/src/rebalance/room.test.ts` "is room up to its end, on the study day it opened on"
  Yields to: RB-own-slot
- **RB-own-slot** (holds) While the study hours are a guess, or when the person keeps such sessions for this
  re-balance, a moving session that stands outside the study hours and is still ahead may keep its slot, and that
  slot is room for it alone.
  Pin: `packages/plan-domain/src/rebalance/room.test.ts` "a session outside the study hours is room for itself only"
  Why: it was put there by hand, on purpose.
  Yields to: RB-my-hours-win
- **RB-my-hours-win** (holds) When the study hours are the person's own, every moving session that stands outside
  them moves into them and gives "outside the study hours" as its reason. The hours are the person's own when the
  plan keeps a study time, or when the request names or changes the days or hours.
  Pin: `packages/plan-domain/src/rebalance/room.test.ts` "when the hours are the person's, a session outside them has no room of its own and says so"
  Pin: `packages/plan-domain/src/rebalance/request.test.ts` "sessions go into the study hours when the hours are the person's: the plan's own, or named for this once"
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "hours the person names take in every session that stands outside them, and each says why"
  Pin: `modules/planner/src/features/reschedule/ui/RescheduleDialog.stories.tsx` "export const MyHoursTakeSessionsIn:"
  Why: with every session outside new hours keeping its slot, a re-balance at the person's hours moved nothing: "looks
  like rebalancing ignore user settings" (the owner, 6 Dec).
- **RB-guess-judges-none** (holds) While the study hours are a guess, no session gives "outside the study hours" as
  the reason it moved.
  Pin: `packages/plan-domain/src/rebalance/room.test.ts` "while a session outside the hours keeps its room, being outside is not why it moves"
  Pin: `modules/planner/src/features/reschedule/ui/RescheduleDialog.stories.tsx` "export const GuessedHoursJudgeNoSession:"
  Why: the guess is drawn from where the sessions stand, so it cannot fault where the person put one.
- **RB-day-limit** (holds) No day holds more study across calendars than the plan's day limit.
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "under a day limit no day holds more than the limit"
  Pin: `packages/plan-domain/src/rebalance/room.test.ts` "under a day limit a day holds what the limit leaves after the other study of that day"
- **RB-budget** (holds) No week goes over its budget unless the request allows it. A week's budget is the weekly
  budget less a fifth for each of its Monday-to-Friday days that counts as a day off, down to the half hour. A day
  counts as a day off when time away on it says so (TA-switch-defaults: a holiday, a day off, sick leave and a vacation
  do, a label and a busy all-day event do not, unless Settings or the item says otherwise). A day off at the weekend
  and one course's pause do not lower it.
  Pin: `packages/plan-domain/src/core/weekly-hours.test.ts` "a week holds a fifth less of the budget for each of its weekdays off, down to the half hour"
  Pin: `packages/plan-domain/src/core/weekly-hours.test.ts` "a day off at the weekend or in another week leaves the budget whole"
  Pin: `packages/plan-domain/src/core/weekly-hours.test.ts` "a busy whole day switched to a day off lowers the budget"
  Pin: `packages/plan-domain/src/rebalance/model.test.ts` "holds the weeks to their room unless going over the budget is allowed"
  Pin: `modules/planner/src/widgets/timeline-lanes/ui/TimelineChart.stories.tsx` "export const AHolidayWeekHasItsOwnBudget: Story"
  Pin: `packages/plan-domain/src/rebalance/room.test.ts` "a week's room is the budget less everything else that counts, never below zero"
- **RB-course-start** (holds) A re-balance never moves a course before its first open session. It changes the course's
  rhythm and its end, not its start.
  Pin: `packages/plan-domain/src/rebalance/room.test.ts` "starts at the course's first open session when that comes after the first day"
  Pin: `packages/plan-data/src/highs/rebalance.test.ts` "a course that starts later keeps its start, however far the deadline"
  Pin: `packages/plan-domain/src/rebalance/room.test.ts` "a course's first session after midnight starts the room on the evening before"
- **RB-year** (holds) The room is the 366 days from the first day. A session that finds none within them is reported
  without room.
  Pin: `packages/plan-domain/src/rebalance/room.test.ts` "the room is the year from the first day, at any rhythm and towards any deadline"
