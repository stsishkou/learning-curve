# Today · Plan · Courses · Progress

The design of step 7 of `docs/planner-shape-research.md`, option B, which the owner approved on 23 Dec ("All mentioned,
follow most recommended until finished"). Addresses and routes stay: `/focus`, `/`, `/timeline`, `/dashboard`.

## Why

The bar jumped from weeks to months to minutes to the past, two pages listed today, and the courses' settings lived in
dialogs of another page. The new order goes from near to far: today, the weeks, the courses, what came of it.

## Approaches

- **Rename and fill (chosen).** The four pages stay and get what belongs to them. No new store, no broken link.
- **A new Today page beside Focus.** A clean page, but the day and the stopwatch part again, and five tabs do not fit a
  phone.
- **Rename only.** Cheap, and leaves the empty half of the timeline and the week reviews hidden.

## Parts

1. **Today** (`/focus`). The side card is the day: every event with its hour, a tick for each open session, the free
   gaps ahead, what is left of the day and when it ends. When the day ends late or holds more than its limit, one press
   moves its last session to the next free slot before that course's deadline; the same line takes it back. Then the
   sessions of later days, the unfinished ones, and the day's close. The stopwatch card does not change, nor does
   "From last time", which stands in it already.
2. **Courses** (`/timeline`). Under the timeline: the **cushion** of each course with a deadline, and the course queue.
   Above it: New course, and Courses and labels (pauses, labels, goals), whose dialogs now open here too.
   The cushion is counted, not guessed: how many more sessions of the course's usual length fit before its deadline
   within the study time, the day limit and the weekly budget. None left means one missed session breaks the deadline.
3. **Progress** (`/dashboard`). Every week so far opens its review.
4. **Settings** (`/settings`, behind ⚙, not a tab). One page: this browser, the plan's limits, the connected calendars,
   the addresses given to others, the plan file. ⚙ keeps the quick switches and leads there.

## Left out

- A Focus tab: Start on the Today page, the chip and the calendar's cards lead to the stopwatch.
- Free windows as drop targets and the "what if" answers: sizes M and L with no owner's word on them.
- A page of notes: there is one note.
