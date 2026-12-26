# Expanding one chart or table on Progress

Researched 2026-12-26 at `d5ebdd8d`. The owner's ask: on Progress, "be able to expand some particular chart/table etc."
Built the same day; what differs is in §8. The page was read in the code and measured in a headless browser on the running app (reads only,
Подробно open) at 1440 × 900, 1920 × 1080 and 390 × 844; the products and the platform were read on the vendors' own
pages the same day.

Legend: **(d)** = read on the linked first-party page, through a page reader; **(s)** = only a search result's text of
it; **(k)** = knowledge, not re-verified; **computed** = arithmetic from a value in the code. It builds on
[`event-expand-research.md`](event-expand-research.md) (the event card's expand: icon, focus, Esc, motion) and does not
repeat it.

## 1. Short answer

1. **Build it as a dialog over the page, one card at a time, with the open card in the address** (`?card=hours`). The
   card's title row gets the diagonal-arrows button; Esc, × and Back close it.
2. **Width is not what is missing.** At 1440 px a chart is already 1158 px wide, but 150 to 260 px tall, whatever the
   window. The largest dialog the app has (`size="full"`, 1120 px) would show it **narrower** than the page does. The
   expanded card needs a new dialog size that fills the window, and charts that take a height.
3. **Size alone is a weak feature.** The products that do this well show the numbers with the enlarged chart. Ours
   should open with its table beside or under it, which today hides behind a disclosure or, for one chart, does not
   exist (§2.3).
4. **Start with the four time charts and the two tables that hide in a disclosure** (§4.4). The tiles, the odds and
   the good hours are text: there is nothing to enlarge.
5. **On a phone it buys height, not width.** Wide tables still scroll sideways there; they need folding columns, which
   is separate work (§5).

## 2. What Progress has today

### 2.1 Expand already means something here

`E`, or **Развернуть** in the app's settings, widens the whole page and drops the app's bar; `Shift+F` does it across
the screen (`modules/dashboard/src/pages/dashboard/ui/DashboardPage.tsx`, `?expanded=true`). It changes the width of
every card and the height of none. The new control is about one card, so its name has to say which:
«Развернуть: Часы нарастающим итогом», never a bare «Развернуть».

### 2.2 The cards, measured

Card size in px; "opened" is the height with the card's own table or list open.

| Card | 1440 px | 1920 px | 390 px | Drawing's height | Opened, at 1440 |
|---|---|---|---|---|---|
| Forecast (table) | 1200 × 553 | 912 × 646 | 355 × 1217 | – | – |
| Burn-up | 1200 × 354 | 912 × 646 | 355 × 437 | 260, fixed | no table of its own |
| Courses (bars) | 1200 × 355 | 1840 × 355 | 355 × 347 | – | – |
| Module overruns | closed, 53 | closed, 53 | closed, 53 | – | 668 |
| Each session against its plan | 1200 × 238 | 912 × 385 | 355 × 371 | by its marks (61) | 1254 |
| Typical session over time | 1200 × 366 | 912 × 385 | 355 × 475 | 150, fixed | 1220 |
| Topics | 1200 × 1334 | 1840 × 1103 | 355 × 3168 | – | – |
| Streak | 1200 × 395 | 912 × 431 | 355 × 595 | – | – |
| Weeks: plan and outcome | 1200 × 401 | 912 × 431 | 355 × 458 | 220, fixed | 603 |
| Weekly load | 1200 × 430 | 1840 × 372 | 355 × 612 | 240, fixed | no table of its own |
| Where and when you study | 1200 × 447 | 1840 × 447 | 355 × 587 | by its lanes | 991 |
| Table of weeks | closed, 53 | closed, 53 | closed, 53 | – | 647 |

The page with everything closed is 6,082 px tall at 1440 px, 4,883 at 1920 and 9,956 on the phone. It was 4,164 on a
desktop two days earlier (`product-gaps-research.md`), so opening tables in place makes a long page longer: the two
tables under the ratio charts add about 1,000 and 850 px. That is the case for a dialog rather than growing in place.

### 2.3 Defects found on the way

These stand whether or not expand is built.

| # | What | Where |
|---|---|---|
| F1 | **Weekly load's split by course is in no table.** The tooltip's own comment says "everything it says is also in the data table", but the table of weeks has only planned, capacity, done and the two totals. Without a pointer the split cannot be read. | `ChartTip.tsx`; `DashboardPage.tsx` |
| F2 | **Three charts answer only the pointer**: burn-up, weekly load, weeks. The ratio strip and the trend take the arrow keys already (`stepIndex`). | the three widgets |
| F3 | From 1500 px the burn-up shares a row with the forecast and stretches to its height; its drawing does not, so about 270 px under it stand empty. | `BurnUp.tsx`, PRG-pairs |
| F4 | The date at the end of the burn-up's forecast is drawn over the plan's line when the two end together. | `BurnUp.tsx` |
| F5 | The burn-up's done line runs on past "today" to the end of the running week, while the forecast starts at today. | `BurnUp.tsx`, `doneUntil` |
| F6 | `ScreenButtons` changes its label and sets `aria-pressed` at once, which `event-expand-research.md` §1.4 already flagged. | `packages/ui/src/screen-buttons.tsx` |

F3 goes away with the change expand needs anyway: a chart that is given its height.

## 3. How others do it

| Product | Trigger | What opens | What it adds beyond size | Address | Way out |
|---|---|---|---|---|---|
| Grafana | panel menu, View; `v` over a panel (d) | that panel across the dashboard (d) | quick toggles of legend and style, one panel per series; "the changes you make don't affect the saved dashboard" (d) | `?viewPanel=<id>` (s) | Esc (d) |
| Power BI | "Focus mode" icon on hover (d) | the visual fills the canvas, filters stay (d) | filters; a separate "Show as a table" puts the data under or beside the visual (d) | not stated | "Exit focus mode", "Back to report" (d) |
| Linear Insights | expand button (d) | full screen (d) | "more room to explore the graph and table data" (d) | not documented | not documented |
| Datadog | full-screen button at the widget's top right (s) | the widget's overview (s) | comparison with an earlier period, overlaid (s) | not verified | not verified |
| Plausible | "the expand icon in the top right of any section" (d) | a Details modal (s) | "the full list with additional metrics" (d), with search and sorting (s) | not documented | not documented |
| Metabase | whole dashboard only on the page read (d) | – | – | – | – |

Sources: [Grafana panels][grafana-panel], [Grafana dashboards][grafana-dash], [Grafana deeplinks][grafana-link],
[Power BI focus][pbi-focus], [Power BI table][pbi-table], [Linear Insights][linear], [Datadog full screen][dd-full],
[Datadog timeseries][dd-ts], [Plausible tour][plausible], [Plausible changelog][plausible-log], [Metabase][metabase].

What they agree on:

- **One icon at the card's top right.** Nobody asks for a click on the chart itself, and here a press on some charts
  already does something (a week opens its review, a topic opens its session).
- **Something more than size.** Table, filters, a longer list or a comparison.
- **Same picture.** Apple: a small chart can be "a snapshot or preview of a larger version of the chart that people can
  reveal in a different view", and "the expanded version uses the same style, colors, marks, and annotations"
  ([HIG charting data][hig]) (d). So the expanded card is the same widget, not a second design.

## 4. Recommendation

### 4.1 Four ways to do it

| | How | For | Against |
|---|---|---|---|
| **A. Dialog over the page** (recommended) | `Modal` with a size that fills the window | the page keeps its place; focus, Esc and the inert page come with the native dialog; works inside full screen, which is asked of the whole document | the card is drawn twice while open |
| B. Grow in place | the card takes the row and a taller drawing | no overlay; two cards can be tall at once | everything below jumps; a page of 6,000 px grows; nothing to concentrate on |
| C. The browser's full screen on one card | `requestFullscreen()` on the card | the most room | refused for a `<dialog>`; "not Baseline" ([MDN][mdn-fs]) (d); on an iPhone not at all (k), where the room is needed most; the page's `Shift+F` already means this |
| D. A page per card | `/dashboard/hours` | room for filters later | a new route, title and way back for each; more than was asked |

### 4.2 What the person gets

- **The button**: `Maximize2`, in the title row after the legend, always visible (a touch screen has no hover), 24 px at
  least ([WCAG 2.5.8][wcag-target]) (d) and 44 px on a phone, as the app's other targets are.
- **The dialog**: the card's title as its heading, the hint and the help mark under it, the legend, the drawing, and its
  table. From about 1100 px of room the table stands beside the drawing when it has few columns, else under it; the
  drawing takes a little over half the height and the table scrolls. The table is open, not behind a disclosure.
- **Leaving**: ×, Esc, a press outside, Back. The focus returns to the button that opened it, as the dialog pattern asks
  ([APG][apg]) (d).
- **Actions stay live**: Reschedule from a week over its capacity, a week's review, pausing the streak. Those that leave
  Progress leave the dialog with it.
- **No new key at first.** `E` keeps meaning the page, and page keys already stay quiet while a dialog is open
  (`packages/ui/src/shortcuts.ts`).

### 4.3 How it fits the code

1. **`Modal` gets a size that fills the window** (`packages/ui/src/modal.tsx`). Room for the content, **computed** from
   its classes, against what the page gives now:

   | Window | Chart on the page | In today's `full` | In a size that fills the window |
   |---|---|---|---|
   | 1440 | 1158 | 1074 | 1362 |
   | 1920, paired card | 870 | 1074 | 1842 |
   | 1920, wide card | 1798 | 1074 | 1842 |
   | 390 | 321 | 312 | 344, only if it goes edge to edge |

2. **Charts take their height.** `HEIGHT` is a constant in `BurnUp`, `WeeklyLoad`, `WeekOutcomes` and `BiasTrend`; it
   becomes a prop with today's value as the default, and a taller drawing passes a larger `count` to `niceTicks`, which
   takes one already. `useWidth` keeps text at its real size, so nothing is stretched.
3. **`Card` learns two things**: `onExpand`, which draws the button, and a second frame for the inside of the dialog
   without the border and the heading. The two tables that are a bare `<details>` (`ModuleOverruns`, the table of
   weeks, which lives inside `DashboardPage` and should become a widget) take the same frame.
4. **Draw a second instance in the dialog; do not move the first one.** `useWidth` watches the element it found when it
   mounted, so a card carried between parents would keep watching a node that is gone. The second instance must not
   repeat the card's `id` (`CARD_ID`), or the tiles' links would have two targets.
5. **The address**: `card` joins `expanded` in `parseDashboardSearch`, checked against the known cards, anything else
   ignored. Opening adds a history entry, the router's default, and closing passes `replace: true`; both pass
   `resetScroll: false`, whose default would jump the page to its top ([TanStack Router][tsr]) (d). A card that is not
   on the page (the streak hidden in Settings, the odds in quiet mode) opens nothing.
6. **The dialog stays inside `QuietProvider`** and is given `byLabel`, or the large card would show red or a split the
   small one does not.
7. **Cost to watch**: `PaceForecast` runs `finishRange` for every course in its own `useMemo`, so its second instance
   computes them again on opening. Not measured. If it shows, the page computes the ranges once and passes them down, as
   it does for the burn-up.

No server, protocol or `PlanChange` is touched: which card is open is the viewer's, like `expanded`.

### 4.4 Which cards

| Tier | Cards | Why |
|---|---|---|
| First | burn-up, weekly load, weeks, typical session over time | fixed 150–260 px drawings that gain most from height |
| First | table of weeks, module overruns | closed on the page and 650 px when open; in the dialog they open at once |
| Second | each session against its plan (with its 30-row table), where and when you study, the forecast table | dense, but their drawings follow their marks, so they gain from the table beside them rather than from height |
| Later, if missed | streak, courses, topics | the streak's cells are sized to be scanned; the bars gain nothing; the topics need a filter by state, not a larger wall of tiles |
| Never | tiles, odds, good hours, the answer | words |

### 4.5 Steps

| Step | What | Size |
|---|---|---|
| 1 | The dialog size, `Card`'s button and frame, `?card=`, and the first tier with their tables open. Weekly load gets its missing table by course (F1); the charts' height as a prop also closes F3 | M |
| 2 | Arrow keys on the three charts that lack them (F2), and the second tier | S–M |
| 3 | Only if the large view gets used: turn a course off and on from the legend; the time so far against the whole plan | M, own design |

One story per behaviour is enough for step 1: a card opens from its button and from the address with its table in sight,
the drawing is taller than on the page, and Esc gives the focus back. The rules belong in `docs/specs/progress.md`
(PRG), and the `dashboard-module` chapter of the guide or its untold list changes with them.

## 5. On a phone

A chart there is 321 px wide, and no overlay makes a portrait screen wider: edge to edge it gains 23 px. What the
dialog gives is height, freedom from a page of nearly 10,000 px, and a turn to landscape. Tables do not get fixed by it:
module overruns needs 720 px, the weeks 640, the sessions 560. They scroll sideways in the dialog as on the page until
their columns fold under the row, as the forecast's do (PRG-forecast-phone). WCAG lets a data table scroll in two
directions but not the text around it: headings and controls "are not excepted" ([Reflow][wcag-reflow]) (d).

## 6. For the owner to decide

Each has a default that will be taken unless changed.

1. **Dialog or in place?** Default: dialog (A).
2. **Table shown at once in the large view, or behind its line as now?** Default: at once.
3. **Is a link to an open card wanted?** Default: yes, `?card=`; it is also what makes Back close it.
4. **Should pressing the drawing open it too?** Default: no, only the button.
5. **F1 to F5: with this work, or before it?** Default: F1 and F3 with step 1, F2 with step 2, F4 and F5 as small fixes
   of their own.

## 7. Not verified

- Datadog and Plausible's modal rest on search text; Grafana's `viewPanel` on its docs' search text and forum posts.
  Whether Linear, Plausible or Power BI keep the enlarged view in the address was not found.
- Full screen of one element on an iPhone is from memory; MDN's support table did not load.
- WCAG names maps and diagrams, not charts, among what may scroll in two directions.
- The chart tooltips cannot be pointed at (`pointer-events-none`). WCAG 1.4.13 wants hover content to be hoverable; how
  that applies to a readout that follows the pointer was not settled here.
- No prototype was made: that a taller drawing reads better is inferred from the measurements, and §4.3's widths are
  computed.

## 8. As built, 2026-12-26

The rules are PRG-card-large, PRG-card-address, PRG-card-every, PRG-chart-keys, PRG-load-table and PRG-burnup-now in
[`specs/progress.md`](specs/progress.md). Against §4 and §6:

- F1 to F6 went first, then every card under Подробно, not only the first two tiers of §4.4: the owner asked for the
  button on the others too. The streak's cells and the courses' bars grow; the chances and the good hours open at a
  reading width in larger letters.
- The table stands under the drawing at every width, not beside it from 1100 px: one layout, and at 900 px of height its
  first rows are in sight anyway.
- Closing a card that was opened by its button goes back over its entry in the history, instead of replacing it:
  replaced, each card opened and closed would leave a Back that does nothing. Opened from a link, it is replaced.
- The focus goes to × on opening, not to the chart, whose readout would cover the drawing. In the chart the first Esc
  puts the readout away and the next closes the card.
- Not done: turning a course off from the legend, and the phone's wide tables, which still scroll sideways.

[grafana-panel]: https://grafana.com/docs/grafana/latest/visualizations/panels-visualizations/panel-overview/
[grafana-dash]: https://grafana.com/docs/grafana/latest/dashboards/use-dashboards/
[grafana-link]: https://grafana.com/docs/grafana/latest/ai-tools/mcp/guides/generate-deeplinks-to-grafana/
[pbi-focus]: https://learn.microsoft.com/en-us/power-bi/consumer/end-user-focus
[pbi-table]: https://learn.microsoft.com/en-us/power-bi/consumer/end-user-show-data
[linear]: https://linear.app/docs/insights
[dd-full]: https://www.datadoghq.com/blog/full-screen-graphs/
[dd-ts]: https://docs.datadoghq.com/dashboards/widgets/timeseries/
[plausible]: https://plausible.io/docs/guided-tour
[plausible-log]: https://github.com/plausible/analytics/blob/master/CHANGELOG.md
[metabase]: https://www.metabase.com/docs/latest/dashboards/introduction
[hig]: https://developer.apple.com/design/human-interface-guidelines/charting-data
[mdn-fs]: https://developer.mozilla.org/en-US/docs/Web/API/Element/requestFullscreen
[apg]: https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/
[wcag-target]: https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html
[wcag-reflow]: https://www.w3.org/WAI/WCAG22/Understanding/reflow.html
[tsr]: https://tanstack.com/router/latest/docs/framework/react/api/router/NavigateOptionsType
