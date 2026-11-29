# The Plan page fits the window; wide screens get used

Status: built, 2026-11-29 (commits 46bdab9 to a3a8138). Six phases, each shipped and measured on its own; the
numbers are under Measured, with what fell short of the goals. Supersedes the "Compact layout" step that
`2026-11-26-wide-side-panels-design.md` left for later: there is no third layout, Regular itself gets compact.

## Why

Measured on the live build (commit 4b3fa92), week view, Russian, dark theme.

| Window         | Calendar starts at | Calendar on the first screen |
| -------------- | ------------------ | ---------------------------- |
| 1280×720       | 681px              | 39px, the day header only    |
| 1440×900       | 681px              | 219px, three hours           |
| 1024×768       | 758px              | 10px                         |
| 390×844        | 1339px             | none, 1.6 screens down       |
| 1440×900, Wide | 379px              | 472px                        |

- About 630px sit above the calendar: heading 60, runway 220, toolbar 100, unfinished sessions 130, the review
  offer 60.
- At 1440×900 three things scroll at once: the page (1217px), the week grid (240px showing 954px) and the Insights
  body (80px showing 514px). The calendar and Insights each take "from my top to the bottom of the window"
  (`useFillHeight`) on their own; Insights is under Next, so its top is below the fold and it gets its 80px minimum.
  The side column (Next 308 + Insights 164) is then taller than the calendar (242), which is what makes the page
  scroll.
- The grid opens at 08:00–11:00, empty, while today's sessions are at 22:00 and 23:00.
- Wide screens are not used: the page is capped at 1240px (340px unused each side at 1920, 660px at 2560), the side
  column is 280px at every width, Timeline holds a 340px column for one sentence, Progress is one column 2655px tall.

## Goals

- From `lg` (961px) up the Plan page is exactly as tall as the window: the page does not scroll, the calendar and
  the side column each scroll inside themselves, and Insights gets every pixel Next leaves.
- At 1440×900 the calendar starts at 300px or higher and shows at least 520px; at 1280×720, at least 350px.
- A week or day that contains now opens with now on screen.
- Width beyond 1240px goes to the side panels first, then to the calendar.
- Timeline and Progress use the same page width and stop holding empty columns.

## Non-goals

- The `lg` breakpoint stays 961px. At 1024 the toolbar still wraps; the shell and the one-line runway give the
  calendar its height back there, which is the part that hurt.
- Below `lg` the page scrolls as today, in the same block order. Only the runway line and the unfinished list
  change there, because they are the same components.
- No cap on the width of a day column: from 1800px the side column is 680px, which leaves day columns about 250px
  at 2560.
- An unfinished session whose next sitting is today is listed both in Today and in Unfinished. Merging the two
  rows needs the actions on one of them; later.
- The pressed look of `Collapse` (ink fill) stays: it is the pressed look of `Work week` and `24 h` too.
- Focus keeps its layout; it only takes the shared page width.

## Anti-goals

- A window too short for the shell that crushes the calendar instead of scrolling.
- Height measured in JavaScript where CSS can say it.
- A third layout mode or a new switch for what can simply be the default.

## Design

### Phase 1: the shell

- From `lg` the page root is `calc(100dvh - var(--lc-sticky-top, 0px))` tall, a column: heading, runway, toolbar
  and notices keep their height; the body row (calendar | side column) takes the rest, never under 360px. When the
  rest is under 360px the body sticks out and the document scrolls: a short window degrades to today's behaviour.
- `--lc-sticky-top` is already published by `stickyTop` in `@lc/ui`: the app bar's height in Regular. In Wide the
  toolbar is pinned and would publish its own height; from `lg` it is no longer sticky (the page does not scroll,
  so there is nothing to stick to) and the variable is 0. Below `lg` it sticks as today.
- The calendar card fills its cell and each view (week, day, month, year, list) scrolls inside it by CSS. The
  measured `maxHeight` goes from `MonthGrid`, `YearGrid` and `InsightTabs`. `WeekGrid` (the full day) and
  `AgendaList` keep it below `lg` only, where they are capped today: `useFillHeight` gets a `maxWidth` option.
- The side column is a column of the same height: Next keeps its own height up to half of the column and scrolls
  past that; Insights takes the rest and its body scrolls. With Next hidden, Insights is the whole column.
- Notices (overdue, unlogged, the calendar review, the review offer, undo, the alerts) sit in one region that
  takes at most 30% of the page height and scrolls past that.
- Bottom padding from `lg` is 16px, as in Wide. On paper the root has no fixed height.
- Before the browser runs (server HTML) the variable is unset and the root is one bar too tall for a frame. Today
  the same frame is 300px too tall; accepted.

### Phase 2: the grid opens at now

Where the week or day grid scrolls inside itself and the days shown include today, it opens with the hour before
now at the top (`max(first hour shown, hour(now) − 1)`). Only on opening a week, a view or a time scale, as the
full day already does: an edit must not move the view. Other weeks open at their first hour, as today.

### Phase 3: the runway is one line

- `Runway` has two forms. **Line** (default, at most 48px): the number of days in the display font at 20px, "days
  to deadline", the course's dot and name, the deadline date, a thin strip (6px, lab markers as 8px dots, the today
  tick) that takes the rest, the "behind" warning with Reschedule when it applies, and a chevron button. Below `md`
  the strip is hidden. **Full**: today's card, with the same chevron to go back.
- The form is remembered per browser, `learning-curve:runway` = `full`; absent means line. Read after mount, like
  the wide panels.
- "Other deadlines" and `Configure` are in the full form only.

### Phase 4: unfinished sessions live in Next; notices are one line

- With Next shown, the unfinished sessions are a section inside the Next card, under Today: the heading
  "Unfinished" with the hint sentence behind a `Hint` mark, then one row per session at the full width of the card
  (title, the sitting bar, the summary, the actions). Click, drag onto the grid and the three actions work as in
  the row above the calendar.
- With Next hidden (Wide, switched off), the row above the calendar stays as today.
- From `md` the review offer is one line: the text truncates and carries the whole sentence as its tooltip.

### Phase 5: width

- One page width for the app bar and every page, exported by `@lc/ui`: 1240px, 1560px from `xl` (1500px), 1880px
  from `2xl` (1800px). Two new breakpoints in the theme.
- The Plan side column: 280px from `lg`, 340px from `xl`. From `2xl`, with both panels shown, it is 680px and the
  panels stand side by side, each the full height.

### Phase 6: Timeline and Progress

- Timeline: the side column appears when a course is picked. With none picked the chart takes the full width and
  the sentence that filled the column is a muted line under the legend.
- Progress: from `xl` the cards pair up in two columns. The stat tiles, the weekly-load row, the module overruns
  and the table span both.

### Loose ends (with phase 4)

- `5 ч` in the Insights course row wraps between the number and the unit: no wrap.
- The pinned toolbar reads `2 ч / 5 ч` (done / planned) next to an Insights card that reads `5 ч из 12 ч` (planned
  of budget). The line becomes `2 ч ✓ · 5 ч / 12 ч`: done, then planned of budget.
- On a phone the section links of the app bar scroll under the buttons with no cue: the row fades out at its right
  edge below `md`, and the current section is scrolled into view.

## How each phase is accepted

Story tests assert the geometry at the `desktop` and `mobile2` viewports of the stand. After each phase the build
is deployed to `:3000` (worktree build, swap, as in the plan) and the page is measured read-only at 1280×720,
1440×900, 1920×1080 and 390×844: where the calendar starts, how much of it shows, the document height, and the
height of Insights. The phase's numbers go into its commit body.

## Measured

On the live data after each phase, week view, Russian, dark theme. "Calendar" is where the grid's card starts and
how tall it is; at 390×844 only where it starts. The plan changed under the measurements: from phase 4 on a
session was missed, which added the overdue bar and the missed-sessions row (about 110px) above the calendar.

| After                  | 1280×720            | 1440×900                   | 1920×1080             | 390×844 | 1440×900, Wide |
| ---------------------- | ------------------- | -------------------------- | --------------------- | ------- | -------------- |
| before (4b3fa92)       | 681                 | 681 + 219, page 1217       | not measured          | 1339    | 379 + 472      |
| 1 shell, 2 now         | 648 + 360, page 1008 | 681 + 360, page 1041      | 681 + 383             | 1355    | 379 + 505      |
| 3 runway line          | 462 + 360, page 822 | 495 + 389                  | 495 + 569             | 1125    | not measured   |
| 4 unfinished in Next   | 442 + 360, page 802 | 442 + 442                  | 442 + 622             | 1246    | 327 + 558      |
| 5 width                | 442 + 360, page 802 | 442 + 442                  | 442 + 622, 1144 wide  | 1246    | 327 + 558      |

- Insights body at 1440×900: 80px before, 164 after phase 1, 179 after 3, 205 after 4 (263 in Wide). At
  1920×1080 from phase 5 Next and Insights stand side by side, 332px wide and 622px tall each, and neither
  scrolls. At 1600×900 the side column is 340px.
- At 2560×1440 the calendar is 1144px wide in Regular (the page stops at 1880px) and 1824px in Wide.
- From phase 1 the page is exactly the window from `lg` up wherever the body has its 360px; month and list views
  at 1440×900: the calendar starts at 364 and is 520 tall. On paper the calendar prints whole (954px).
- Phase 6: Timeline has no side column until a course is picked, the chart is 1200px wide at 1440 and 1840px at
  1920. Progress at 1920×1080 is 1863px tall (2635 before), unchanged at 1440 (2681).

Short of the goals:

- The calendar starts at 442px at 1440×900, not by 300, and shows 442px, not 520. What never moves is 281px (bar
  53, heading 58, runway 58, toolbar 112), before the gaps between the blocks; each notice adds about 52 and
  three were up.
- At 1280×720 the page still scrolls (802px): the body keeps its 360px minimum under 442px of blocks.
- At 1440×900 the side column has 442px for Next (470px of content) and Insights (514): Next is cut at half the
  column and both scroll.
- Progress at 1920×1080 was to be under 1700px: a pair is as tall as its taller card.
- The pairing of the Progress cards and the widths from `xl` are checked by the measurements only: the stand's
  desktop viewport is narrower than 1500px.

