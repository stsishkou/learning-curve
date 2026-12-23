# Calendar list rules

Reviewed: 2026-12-15 at 47e079e. Prefix: CL. Why and how: the design
`docs/superpowers/specs/2026-12-15-v2-calendar-list-design.md`. Intent and open items:
`.claude/skills/planner-scheduling/features/calendar-views.md`.

Which calendars the planner draws, chosen in this browser: the button in the toolbar, the list it opens, and what the
filter remembers. That the filter never switches the system calendar off is TA-system-not-filtered in
[time-away.md](time-away.md); hiding a calendar from the whole plan is the Calendars dialog's, not the filter's.

## Terms

- **filter**: the calendars this browser leaves off its grids, kept per browser (TA's course filter).
- **switchable**: a calendar the filter can leave off, every one but the system calendar.
- **list**: the popover the «Календари» button opens.

## The button

- **CL-one-button** (holds) The calendars on screen are behind one «Календари» button in the planner's toolbar;
  closed, it is a single Tab stop, whatever the number of calendars.
  Pin: `modules/planner/src/features/filter-calendars/ui/CalendarsButton.stories.tsx` "export const Default"
  Why: the owner, 15 Dec, on the sideways strip of chips that showed 1 or 2 of 7 calendars: "it looks too odd".
- **CL-says-filtered** (holds) While any switch of the list is off, a plan calendar's or another app's, the button
  reads how many of the list's calendars are shown of all, and a ✕ beside it shows every one again in one press,
  without opening the list; the focus then moves to the button.
  Pin: `modules/planner/src/features/filter-calendars/ui/CalendarsButton.stories.tsx` "export const ShowAllInOnePress"
  Pin: `modules/planner/src/features/filter-calendars/ui/CalendarsButton.stories.tsx` "export const Default"
  Pin: `modules/planner/src/features/filter-calendars/ui/CalendarsButton.stories.tsx` "export const AnOtherAppsCalendarIsCounted"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const AHiddenOtherCalendarIsCounted"
  Why: Baymard, filters in a bar: show an overview of the filters that are on; a calendar of another app hidden with
  nothing on the button to say so was F5 again.
- **CL-under-selection** (holds) A selection's bar lies over the button and the line keeps its height; on a phone the
  button has a line of its own, so the bar fits it.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const PickingShowsTheBarInPlace"
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const SelectionBarFitsAPhone"

## The list

- **CL-show-all** (holds) «Показать все» at the head of the list shows every calendar of it and leaves the list open,
  so the switches are seen back on; with nothing left to show it keeps the focus and does nothing. Only the way to
  the Calendars dialog closes the list.
  Pin: `modules/planner/src/features/filter-calendars/ui/CalendarsButton.stories.tsx` "export const ShowAllKeepsTheListOpen"
  Why: every other switch of the list leaves it open, as the Calendars sheet of Apple's iPhone app stays open on
  Show All.

- **CL-whole-names** (holds) The list shows each calendar at its whole name, wrapping rather than cut, and nothing in
  it scrolls sideways; a long list scrolls down inside it.
  Pin: `modules/planner/src/features/filter-calendars/ui/CalendarsButton.stories.tsx` "export const ALongNameWraps"
- **CL-only** (holds) «Только» on a row leaves that calendar alone on screen and stays pressed while it is; pressed
  again, it shows every calendar.
  Pin: `modules/planner/src/features/filter-calendars/ui/CalendarsButton.stories.tsx` "export const OnlyOne"
- **CL-alt-click** (holds) Alt + click on a row, its box included, leaves that calendar alone and switches nothing
  else.
  Pin: `modules/planner/src/features/filter-calendars/ui/CalendarsButton.stories.tsx` "export const AltClickOnTheBox"
- **CL-label-picks** (holds) Each label is a quick pick at the top of the list: it leaves only its calendars among the
  switchable ones, stays pressed while exactly those are on, and pressed again shows every calendar. A pick never
  leaves every course off the screen: a label the system calendar alone carries is none, and No label counts the
  switchable calendars only. Without labels there are no picks.
  Pin: `modules/planner/src/features/filter-calendars/ui/CalendarsButton.stories.tsx` "export const ALabelPickStaysPressed"
  Pin: `modules/planner/src/features/filter-calendars/ui/CalendarsButton.stories.tsx` "export const NoLabels"
  Pin: `modules/planner/src/features/filter-calendars/ui/CalendarsButton.stories.tsx` "export const APickNeverEmptiesTheScreen"
- **CL-system-locked** (holds) The system calendar stands apart from the courses, after them, under «Вне учёбы»: a row
  with a lock that says it is always on the calendar, never a switch.
  Pin: `modules/planner/src/features/filter-calendars/ui/CalendarsButton.stories.tsx` "export const TheSystemCalendarIsLocked"
- **CL-plan-hidden** (holds) The list's last line opens the Calendars dialog where the plan can be edited, and says
  how many calendars the plan itself hides, which the list leaves out.
  Pin: `modules/planner/src/features/filter-calendars/ui/CalendarsButton.stories.tsx` "export const HiddenInThePlan"
  Pin: `modules/planner/src/features/filter-calendars/ui/CalendarsButton.stories.tsx` "export const ReadOnly"
- **CL-others** (holds) A connected app's calendars are a section of the same list, each with its own switch and no
  «Только»; a hidden one still takes its time. Its box takes the colour the theme derives, as a course's does, so
  however light the app's colour, the box, its tick and the empty ring keep 3:1 on the surface.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const OtherCalendars"
  Pin: `modules/planner/src/features/busy-overlay/ui/OtherCalendarRows.stories.tsx` "export const ALightColourStaysInSight"

## Memory

- **CL-remembered** (holds) The filter is kept per browser in every state, «Только» and a label pick included, so a
  reload shows the calendars as they were left.
  Pin: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx` "export const TheFilterOutlivesAReload"
