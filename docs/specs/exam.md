# Exam deadline rules

Reviewed: 2026-12-24 at 30a0e73. Prefix: EXAM. Why: `docs/product-gaps-research.md` (§3, P1; §4, B7; §8, "Teenagers and
students with exams": practice testing and distributed practice; §9, "Most desired features", 5 and 7: RemNote's exam
scheduler, the exam calendars of MyStudyLife and Studyplus) and the owner's ruling of 2026-12-22 that reviews are budgeted
calendar sessions, never a queue. Intent and open items: `.claude/skills/planner-scheduling/features/placement/rebalance.md`.

A deadline is a milestone event, "finish by" until the person says it is an exam. The deadline itself (the day, the ◆) is
read in `docs/specs/schedule.md` (SC-deadline-day); the weekly room in `docs/specs/capacity.md`; what a review brings back
in `docs/specs/session-loop.md` (LOOP-recall-review).

## Terms

- **exam**: a course's deadline that is marked as one: `edits.exams[calendar]`, shown as `PlanCalendar.exam`. It needs a deadline.
- **margin**: the days before the exam that are kept for recall, 1 to 60.
- **material by**: the exam's day less the margin: new material must end before that day starts, as before a deadline's day.
- **recall session**: a session of kind `review` of the exam's calendar that the exam placed; its uid starts with `recall-`.

## Kind and margin

- **EXAM-kind** (holds) `calendar.exam` makes a calendar's deadline an exam, or a plain "finish by" again with `exam: null`;
  without a deadline it is refused, and removing the deadline ends the exam with it.
  Pin: `packages/plan-domain/src/core/exam.test.ts` "an exam deadline places its recall sessions spaced back from the date inside each week’s capacity, moves them with the date and removes them when it stops being an exam; material aims at the margin"
  Why: `docs/product-gaps-research.md` §4, B7: an exam is a different thing from a date to finish by.
- **EXAM-margin** (holds) The default margin is a tenth of the course's span, from its first session to the exam, and at
  least 7 days; the person may change it (1 to 60) and the screens show the material-by day it gives.
  Pin: `packages/plan-domain/src/core/exam.ts` "export function defaultMargin(plan: Plan, calendar: string, examDay: string): number"
- **EXAM-margin-left** (holds) A margin is never longer than the days left before the exam, whether it is typed or left to the
  default, so the material-by day is never before today and no lateness is shown at once; the draft shows the days kept and
  says they were cut, and its hint says how many recall sessions the margin has room for (three from 7 days, two from 3, one
  from 1, none below), the weeks' hours and the course's modules permitting.
  Pin: `packages/plan-domain/src/core/exam.test.ts` "an exam close to today keeps only the days left, so its material is never due before today, and says how many recalls fit"
  Why: the audit of 24 Dec 2026 (finding 9): an exam five days away drafted "material by" two days ago, "late 7 d", no sessions, and a hint promising three recalls.
- **EXAM-protocol** (holds) A chat or a tool sets the kind with `calendar.exam`; the schema, the guide and `parseChange` say
  it together, and the guide says never to add or move the recall sessions by hand.
  Pin: `packages/plan-domain/src/protocol/schema.test.ts` "the guide lists every change an update may carry in its table"

## Aim

- **EXAM-aim** (holds) For an exam, the forecast, the cushion, the lane's spare days and the countdown's gap are counted to
  the material-by day, and the countdown, the lane, Today and the Deadline tile name both dates, plainly, in the muted ink at
  every distance from the exam.
  Pin: `packages/plan-domain/src/core/exam.test.ts` "an exam deadline places its recall sessions spaced back from the date inside each week’s capacity, moves them with the date and removes them when it stops being an exam; material aims at the margin"
  Why: the owner's REW-no-nudge spirit: nearing a date adds no alarm.
- **EXAM-lane** (holds) On the Courses lane an exam is a square, a "finish by" a diamond, the material-by day is a tick
  with its own label, and the margin between them is shaded.
  Pin: `modules/planner/src/pages/timeline/ui/TimelinePage.stories.tsx` "export const DeadlineMadeAnExam: Story"
- **EXAM-rebalance** (holds) A re-balance aims at the material-by day of an exam, the exam's own day when the margin has
  gone; a day typed that is not the exam's is taken as typed. Its priced alternatives only add room (Saturday, weekend,
  longer days, unfrozen) and never move the exam; a session that does not fit stays reported as late for the material-by day.
  Pin: `packages/plan-domain/src/core/exam.ts` "export function aimDayOf(plan: Plan, calendar: string, typed: string, from: string): string"
  Yields to: CAP-week-fraction

## Recall sessions

- **EXAM-recall** (holds) An exam places up to three recall sessions of 30 minutes, 7, 3 and 1 days before it (only the gaps
  that fit the margin), on the first, the middle and the last module of the course, earliest module first; each is a
  `review` titled `Повтор: <module> (i/n)`, so LOOP-recall-review brings back the questions written in that module's notes.
  Pin: `packages/plan-domain/src/core/exam.test.ts` "an exam deadline places its recall sessions spaced back from the date inside each week’s capacity, moves them with the date and removes them when it stops being an exam; material aims at the margin"
- **EXAM-capacity** (holds) A recall session looks for room on its day, then on the days before it, never on a day that already has a recall session and never before the
  material-by day or tomorrow; in a week with no hours to spare it is left out, not squeezed in, and a lowered week stays lowered.
  Pin: `packages/plan-domain/src/core/exam.test.ts` "an exam deadline places its recall sessions spaced back from the date inside each week’s capacity, moves them with the date and removes them when it stops being an exam; material aims at the margin"
  Why: CAP rules; the owner, 2026-12-22: no debt.
- **EXAM-follow** (holds) The recall sessions are placed with the step that makes the deadline an exam, shown in its
  preview; they are placed again, those not done, when the exam's day or margin moves, taken away when it is plain again or its
  deadline is gone, and left alone by any other change, a session moved by hand included.
  Pin: `packages/plan-domain/src/core/exam.test.ts` "an exam deadline places its recall sessions spaced back from the date inside each week’s capacity, moves them with the date and removes them when it stops being an exam; material aims at the margin"
- **EXAM-reviews** (holds) The reviews of 1, 3 and 7 days after a finished module are offered by title: a module that already
  has a review, a recall session included, is not offered again, and a review planned before stays as it is; the exam only adds its own.
  Pin: `packages/plan-domain/src/insights/reviews.ts` "if (reviewed.has(`${last.calendar}\n${reviewPrefix(module)}`)) continue"
- **EXAM-not-material** (holds) A review is no part of a course's material: it does not end the course for its forecast or its lane.
  Pin: `packages/plan-domain/src/insights/schedule.ts` "export const finishOf = (sessions: readonly PlanEvent[]): string | null ="
- **EXAM-empty-review** (holds) A review whose modules' notes hold no question says in one line what to do with the time
  (say the module's goal from memory, then check it) and points to "Draft questions", whose prompt then uses the module's notes.
  Pin: `modules/planner/src/widgets/session-notes/ui/RecallQuestions.tsx` "data-recall-empty"
