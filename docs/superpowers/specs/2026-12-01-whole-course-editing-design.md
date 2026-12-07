# Whole-course editing on the Timeline

Status: approach picked by the owner, 2026-12-01 ("Go with your recommendation, deadlines are self-set"); this design
awaits approval. It is eight phases; each ships alone and gets its own plan, in the order below.

## Why

In the owner's words: "Moving course on Timeline doesn't change deadline, review work with full courses, when user
need to rearange courses, because of changed trajectory, research which features have to be added for convinience
work with full courses taking into account full movement and edition possibilities", and then "What would happen with
progress?".

The trajectory did change: the plan holds two courses renamed `[old] …` by hand (one with 3 sessions done of 34), two
calendars with no sessions, and a new course in March that replaces the first with 0 done of 38.

What the Timeline does today (`modules/planner/src/pages/timeline`, `widgets/timeline-lanes`,
`packages/plan-domain/src/insights/lanes.ts`):

- A move is `events.shift` {calendar, from: today, days}: only sessions not done that start today or later, in whole
  weeks, no earlier than today. The deadline is a milestone event and a shift skips it, so a moved course turns
  "N days late". Sessions missed before today stay behind.
- A move and a finish-by day exclude each other (`merge` in `use-timeline-draft.ts`), and there is no start day: a
  course cannot be given a start and an end in one draft.
- One course at a time: no selection of several, no "after that course", no swap.
- A deadline can be added or moved, not removed: clearing the field only resets the draft.
- A partly done course that moves is drawn as one bar from its first done session to its new end.
- Weeks over the budget show only in Review, not while dragging.
- Retiring or replacing a course is done elsewhere and by hand; hiding a calendar keeps its open sessions in the
  weekly budget (`PlanCalendar.hidden`), and a replacement starts from zero.

## Goals

1. A moved course moves whole: its deadline with it, and its missed sessions with the open ones.
2. A course can be given a start and a finish together.
3. Several courses are rearranged in one go: moved together, put one after another, swapped.
4. The weekly load is on the page while the draft changes.
5. A course that is over (dropped, or replaced by a new version) is retired from the page, and what was done in it
   carries over to its replacement.
6. Progress is never falsified: a done session keeps its day and its logged time whatever happens to the course.

## Non-goals

- Lasting links between courses (a dependency that keeps B after A when A moves later). "Start after" works out a
  move once.
- A pinned deadline that stays when the course moves: the owner's deadlines are self-set. A deadline set on its own
  in the same draft still wins over the move.
- Editing single sessions on the Timeline (the week grid does that); keeping a draft across reloads.
- Changing what the Catch-up dialog and the Reschedule dialog's Re-balance mode do.

## Anti-goals

- A move that changes the day or the logged time of a done session.
- Anything stored before Apply, or before the confirm of a dialog that showed what it would do.
- A second way of storing changes beside `PlanChange`, or a rule that lives in the page instead of `plan-domain`.

## Approaches

**What a move does to progress.** Researched 2026-12-01 (sources at the end).

| | What | Trade-off |
|---|---|---|
| **A (chosen, the fixed rule)** | Done sessions keep their days; missed and open ones move together; the lane shows the pause | History stays true; the lane needs a second segment |
| B | Everything moves, done sessions too | One bar; falsifies logged starts, pace, week reviews and the budget of past weeks. Rejected: no such action exists |
| C (kept as an explicit action, phase 8) | Start over: done sessions become open again at the new dates | Right after a long pause; throws the logged time away, so it asks first |
| D (chosen for a replaced course, phase 6) | Done sessions of the old course move into the new one, the new course's sessions for the same modules go to the trash | Progress survives a new version of a course; the pairs need a look before they are stored |
| E (chosen as an offer, phase 7) | A short refresher session before the course goes on after a long pause | Half an hour more in the first week back |

**How the deadline travels.**

| | What | Trade-off |
|---|---|---|
| **A (chosen)** | `events.shift` gains `deadlines: true`: the milestones of the calendars it names move by the same days | One rule in the domain; the dialog, a chat and the MCP tools get it too. The protocol changes (schema, guide, `parseChange` together) |
| B | The draft adds a `deadlineChange` step beside the shift | No protocol change; every other caller of a shift still leaves the deadline behind |
| C | A new change kind `course.move` | A second way to shift sessions that must follow every later rule of the first |

Microsoft Project's Move Project does the same and moves deadlines by default.

## Design

Vocabulary: a session is *done* (`e.done`, a skipped one included: it stays where it is, as `shiftTargets` has it),
*missed* (over and not done) or *open*; *not done* is missed or open. The *resume day* of a course is the day of its
first session that is not done.

### Phase 1: a course moves whole

**Domain.** `events.shift` takes `deadlines?: true`, allowed only with `days`: every milestone of the named calendars
(of all, when none is named) moves by `days`, whatever its date, so a deadline already passed travels too.
`schema.ts`, `guide.ts` and `parseChange` change together; the guide's "Time off or a late start" recipe mentions it.

`CalendarLane` gains `pause: { from: string; to: string } | null`: the days between the last done session before the
resume day and the resume day, when they are 14 days or more apart. A course whose missed sessions follow its done
ones has no pause until it moves: those sessions were planned there.

`laneMoveBounds` works from the resume day, missed sessions included: `min` is the smallest whole-week move that
puts the resume day on today or later (negative for a course ahead, positive for one with missed sessions), `max`
what one shift allows. A move is 0 or within them, so no move leaves a session that is not done in the past, and a
course with only missed sessions left can move (today it cannot). A drag between 0 and a positive `min` snaps to
`min`.

**Draft.** A course's move is worked out as `events.shift` {calendars: [id], from: the resume day or today, whichever
is earlier, days, deadlines: true}, so missed sessions ride along. `CourseEdit` gains `deadlineStays?: true`: the
shift then goes without `deadlines`. When the entry sets a deadline, that day wins the same way and the deadline step
goes with it. `CourseEdit.deadline` becomes `string | null | undefined`; `null` removes the deadline
(`deadlineChange(plan, calendar, null)`). The Deadline field and the deadline marker show the day the draft gives,
the moved one after a move, and an edit starts from it.

**Panel.** A **Start on** date field beside the week buttons: it sets the move that brings the resume day to the
picked day's week, in whole weeks so weekdays stay, never before today, and shows the day that results. Under the
Deadline field a checkbox **The deadline moves too**, on by default, off sets `deadlineStays`; and a **Remove
deadline** button. A new fact: "Paused" (the pause, before → draft).

**Lane.** With a pause the bar is two segments, done and remaining, joined by a thin dotted line; the legend names
it. A drag still moves the remaining segment only, and its tooltip adds the deadline: "+2 weeks · 7 Dec – 6 Jan ·
deadline 12 Jan".

**Reschedule dialog**, Move mode: a checkbox "The deadline moves too", on by default when the picked calendars have
one; it sets `deadlines`. The Deadline field then shows the moved day and editing it turns the checkbox off.

### Phase 2: a start and a finish together

A draft entry may hold both a move and a finish-by day. They are worked out in order: the deadline step, the shift,
then the re-balance from the shifted resume day to the finish-by day. With a finish-by day set, **Start on** takes
the exact day (the re-balance lays the sessions out again, so weekdays need not be kept). Beside a finish-by day a
move does not take the deadline along: the end of the course is the day asked for, so the deadline has nothing to
follow (decided while building, 2026-12-01).

A **start handle** on the remaining segment (a `slider`, as the finish handle): dragging it keeps the finish and sets
the start, which is a move plus a finish-by on the day the course ended before the drag. It shows only where the host
can re-balance. Its tooltip: "Start 4 Jan · finish stays 9 Feb · 26 sessions re-placed".

### Phase 3: the weekly load

A row under the axis, one cell per week: the study hours of the draft's plan (`weeklyHours`, the plan's budget
rules) against the weekly budget, the bar in the danger colour over it, a tick where the plan as it is stood when
the draft changes the week. On zooms where a week is too narrow for a number the cell has only the bar and a
tooltip. It follows the draft live, re-balances included once they are worked out.

### Phase 4: several courses

**Selection.** A checkbox in each lane's name column; Shift-click takes a range, Ctrl/Cmd-click one more. With two
or more picked the panel becomes "N courses": the facts of each in a row, and the edits that fit several.

- **Move together**: the week buttons, Start on and a drag of any picked lane give every picked course the same move,
  within the bounds they all allow.
- **Swap** (exactly two picked): the later course takes the earlier one's resume day; the earlier one starts in the
  first week after the later one's new last session. Both are moves in whole weeks within each course's bounds; a
  move the bounds cut short is said in the panel.

**Start after** (one course picked): pick another course; the move brings the resume day to the first week after
that course's last session as the draft has it. It is worked out once, when asked: no link is kept.

Each of these writes ordinary per-course entries into the draft, so Review, Reset and Apply work as now.

### Phase 5: retire and manage

A new change `course.retire` {id}: the calendar's sessions that are not done and its milestones go to the trash, and
the calendar is hidden. One step of the history; restoring them from the trash and showing the calendar brings the
course back. It joins the protocol (schema, guide: "A course is dropped" names it).

The panel gets **Retire course…**: a confirm that says how many sessions leave the plan, how many done ones stay
counted, and the hours the coming weeks get back. It stores on its own confirm, as "More options…" does, and takes
the course out of the draft. The page's toolbar gets **Courses…**, which opens the planner's `CalendarsDialog`
(rename, recolour, order, hide, clear, remove, new course) over the Timeline.

### Phase 6: replace a course, progress carried over

A new change `course.replace` {from, to, drop: uid[]}: every done session of `from` moves into `to` with its day
and logged time; the sessions of `to` listed in `drop` go to the trash; `from` is retired. One step.

The panel of the old course gets **Continue in another course…**: pick the new course, then a list of pairs worked
out by a pure function in `plan-domain` — a done session of the old course and the session of the new one it stands
for, matched by module title with the course name, the part counter and "Лаба N:" left out, the k-th done part to
the k-th part. Each pair can be unticked; done sessions with no pair are listed as "kept as they are". A moved
session takes the title and description of the session it replaces. The confirm says the new course's count before
and after ("0/38 → 3/38").

### Phase 7: a refresher after a pause

When a course has done sessions and its pause, as the draft leaves it, is 21 days or more, the panel offers **Add a
refresher**: one half-hour `review` session in the course, in the first free half hour of the resume day before the
first session (the day's study hours, as `insights/reviews.ts` finds a slot), titled as reviews are. It is part of
the course's draft entry (`refresher: true`) and is worked out last, as a `reviews.plan`.

### Phase 8: start over

**Start over…** in the panel, shown where the host can re-balance and the course has done sessions. A confirm says
the logged time of N sessions is dropped (Undo brings it back). It asks for a start day and stores: `events.done`
{done: false} for the done sessions, the shift that brings the first session to the start day, and a re-balance from
that day at the rhythm the course was planned with (the nearest of `RHYTHMS`), so the old pause closes. It stores on
its own confirm and takes the course out of the draft.

## Left to the builder

Sizes and colours within the design system; the copy in ru, en and es; the exact matching normalisation in phase 6
beyond what is named; how the multi-course panel lays its rows out on a phone; whether the load row is a part of
`TimelineAxis` or a row of its own; stories for each new state.

## Calls made without the person

- One design in eight phases rather than eight designs: the phases share the draft and the panel, and each still
  gets its own plan.
- Order: the reported defect first, then start and finish, the load row before the multi-course edits (it is what
  makes them safe to use), then retiring, carrying over, the refresher, and starting over last (the rarest).
- Missed sessions ride along with a Timeline move, and a move always brings them to today or later; the Reschedule
  dialog keeps its own "from" day.
- A deadline moves whatever its date, and the panel has the same "moves too" checkbox as the dialog: it is the one
  way to keep a deadline in place, short of a pin.
- A skipped session counts as done for a move: it stays where it is.
- A pause is drawn from 14 days; a refresher is offered from 21.
- Retire, replace and start over store on their own confirm instead of joining the draft: each removes or rewrites
  sessions the draft's other entries may refer to.
- No pinned deadlines; no stored links between courses.
- Start over uses the course's planned rhythm rather than asking for one: "More options…" is there for another.

## Sources

- [Application.ProjectMove (Project)](https://learn.microsoft.com/en-us/office/vba/api/project.application.projectmove): `MoveDeadline` defaults to true
- [Handling changes to the project start date](https://learn.microsoft.com/en-nz/archive/blogs/project/handling-changes-to-the-project-start-date)
- [Set the start date or finish date for your project](https://support.microsoft.com/en-au/project/set-the-start-date-or-finish-date-for-your-project-in-project-desktop): actual work may stay when a project moves
- [Reschedule uncompleted work from the past (MPUG)](https://mpug.com/reschedule-uncompleted-work-from-the-past)
- [Sunsama: task rollover](https://help.sunsama.com/docs/task-rollover-and-recurring-tasks-the-basics): only incomplete tasks roll forward
- Earlier rounds: `docs/timeline-preview-research.md`, `docs/calendar-timeline-research.md`, `docs/rebalancing.md`
