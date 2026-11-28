# The Plan Page Fits the Window Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** From 961px up the Plan page is exactly one window tall with the calendar and the side column scrolling
inside themselves, the blocks above the calendar shrink from 630px to about 250px, and width beyond 1240px is used.

**Architecture:** Height comes from CSS: the page root is `calc(100dvh - var(--lc-sticky-top))`, a flex column
whose last row holds the calendar and the side column; `useFillHeight` stays only where the page itself scrolls.
The runway gets a one-line form, the unfinished sessions move into the Next card, and one `PAGE_WIDTH` class in
`@lc/ui` widens the bar and every page together.

**Tech Stack:** React 19, Tailwind 4 (`@theme` in `packages/ui/src/theme.css`), `@lc/ui`, Paraglide (`m.*`),
Storybook stories run by `apps/stand` (Vitest browser, Playwright), TanStack Start in `apps/web`.

**Spec:** `docs/superpowers/specs/2026-11-29-plan-page-shell-design.md`

## Global Constraints

- Read `CLAUDE.md` and `docs/architecture.md` first. `@lc/ui` is `type:shared`: it imports no `@lc/*` package.
  Modules import no other module, no `@lc/plan-data/*`, no server function.
- Strict TypeScript: no `any`, no `as`, no `!`; an optional prop callers may pass `undefined` to is
  `name?: T | undefined`.
- No hardcoded UI text: every message in all of `packages/i18n/messages/{ru,en,es}.json`, used as `m.key()`; run
  `pnpm run check:i18n` after editing messages.
- Comments only for _why_; keep existing comments that explain a decision unrelated to the change, and rewrite the
  ones whose reason this plan removes (the `useFillHeight` notes).
- Breakpoints: `md` 701px, `lg` 961px (unchanged); Task 7 adds `xl` 1500px and `2xl` 1800px.
- The shell applies from `lg` only. Below `lg` the page scrolls and keeps its block order.
- The body row is never under 360px. Notices take at most 30% of the page height. Next takes at most half of the
  side column.
- Story tests: `cd apps/stand && pnpm exec vitest run --project stories <path>`, and again with
  `VITE_STAND_THEME=dark` in front. A story picks its viewport with
  `globals: { viewport: { value: 'desktop' | 'mobile2', isRotated: false } }`. Unit tests:
  `pnpm exec nx run @lc/planner:test`.
- Before each commit: `pnpm run fmt`, then `pnpm run check` (ends with "Successfully ran targets", no Oxfmt
  error). Conventional Commits, body lines ≤ 100 chars, no attribution trailer. Work on `develop`; never push.
  Stage only the files of the task: `packages/plan-data/data/*.json` carry the owner's live edits.
- **Phase gate** (the last step of Tasks 2, 3, 5, 8, 10). `:3000` is the owner's live server
  (`node .output/server/index.mjs` in `apps/web`); never build into `apps/web/.output` while it serves, never
  write the plan from a browser check (refuse every non-GET request).
  1. Build in a scratch `git worktree` of `develop`: copy the live `apps/web/.output/public/assets/*` into the
     worktree's `apps/web/public/assets/`, `pnpm install --frozen-lockfile --offline`,
     `pnpm exec nx run @lc/web:build --skip-nx-cache`.
  2. Dry-run it on `HOST=127.0.0.1 PORT=3217` with `PLAN_DATA_DIR` set to a scratch copy of `edits.json`,
     `plan.json` and `history.json`; the page and every script it names answer 200.
  3. Stop the old process, swap `.output`, start it again; check the page, its scripts and the carried old assets
     answer 200.
  4. Measure `/` and `/?expanded=true` at 1280×720, 1440×900, 1920×1080 and 390×844 with headless Chrome: the top
     and height of `.lc-calendar` and `[data-panel="insights"]`, and `document.documentElement.scrollHeight`.
     Compare with the phase's numbers below; put the measured ones in the commit body of the phase's last commit
     (amend it) or in a `docs(planner)` commit.

## Review Focus

- **A short window** (1280×500): the body keeps 360px and the document scrolls; nothing is crushed. Pinned in
  Task 1.
- **Many notices at once** (overdue, unlogged, a review offer and an undo bar together): the calendar keeps its
  360px, the notices scroll inside their region. Pinned in Task 1.
- **Paper**: printing the week still gives the whole calendar, not one window of it. Pinned in Task 1.
- **A long day** (ten sessions today, four unfinished): Next stops at half the column and scrolls; Insights stays
  at least 200px. Pinned in Task 4.
- **Dragging an unfinished session from the side column onto the grid** books it on the day and hour it is
  dropped on, as from the row above the calendar. Pinned in Task 4.
- **Storage that cannot be read** (private window): the runway is the line and the page renders. Pinned in Task 3.

---

## Phase 1: the shell

### Task 1: The page is one window tall from `lg`

**Files:**

- Modify: `modules/planner/src/pages/planner/ui/PlannerPage.tsx` (root `div` at ~428, the notices between the
  toolbar and the body grid ~506–596, the body grid and `aside` ~597–700)
- Modify: `modules/planner/src/pages/planner/ui/PlannerToolbar.tsx` (`PINNED`)
- Modify: `modules/planner/src/pages/planner/ui/InsightTabs.tsx`
- Modify: `modules/planner/src/widgets/week-grid/ui/WeekGrid.tsx:297,607`,
  `modules/planner/src/widgets/month-grid/ui/MonthGrid.tsx:108,148`,
  `modules/planner/src/widgets/year-grid/ui/YearGrid.tsx:59,62`,
  `modules/planner/src/widgets/agenda-list/ui/AgendaList.tsx:57,176`
- Modify: `modules/planner/src/shared/lib/use-fill-height.ts`
- Test: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx`

**Interfaces:**

- Produces: `data-region="notices"` on the wrapper of every bar and alert between the toolbar and the body;
  `data-region="body"` on the grid that holds `.lc-calendar` and the `aside`. Later tasks and tests find them by
  these attributes.
- Produces: `useFillHeight(ref, enabled, { minWidth?, maxWidth?, minHeight?, bottomGap? })`; with
  `window.innerWidth > maxWidth` it returns `undefined`.

- [ ] **Step 1: Write the failing stories**

Add to `PlannerPage.stories.tsx`. `region` is `(root: HTMLElement, name: string) =>
root.querySelector<HTMLElement>(`[data-region="${name}"]`)`.

```tsx
const DESKTOP = { viewport: { value: 'desktop', isRotated: false } }
const PHONE = { viewport: { value: 'mobile2', isRotated: false } }

/** From `lg` the page is the window: the calendar and the side column end at its bottom and scroll inside. */
export const ShellFitsTheWindow: Story = {
  globals: DESKTOP,
  play: async ({ canvasElement }) => {
    const calendar = canvasElement.querySelector<HTMLElement>('.lc-calendar')
    const insights = canvasElement.querySelector<HTMLElement>('[data-panel="insights"]')
    await waitFor(() => expect(insights?.getBoundingClientRect().height).toBeGreaterThanOrEqual(200))
    await expect(document.documentElement.scrollHeight).toBeLessThanOrEqual(window.innerHeight)
    await expect(calendar?.getBoundingClientRect().bottom).toBeLessThanOrEqual(window.innerHeight)
    await expect(insights?.getBoundingClientRect().bottom).toBeLessThanOrEqual(window.innerHeight)
    // The bottoms line up: one row, not two boxes measured apart.
    await expect(
      Math.abs((calendar?.getBoundingClientRect().bottom ?? 0) - (insights?.getBoundingClientRect().bottom ?? 0)),
    ).toBeLessThanOrEqual(1)
  },
}

/** A window too short for the shell scrolls as a page; the calendar is never crushed. */
export const ShellGivesWayOnAShortWindow: Story = {
  globals: DESKTOP,
  play: async ({ canvasElement }) => {
    const body = region(canvasElement, 'body')
    await expect(body && getComputedStyle(body).minHeight).toBe('360px')
    const notices = region(canvasElement, 'notices')
    await expect(notices && getComputedStyle(notices).overflowY).toBe('auto')
    await expect(notices && getComputedStyle(notices).maxHeight).toBe('30%')
  },
}

/** On a phone the page is what scrolls: no view is cut to a window. */
export const PhoneKeepsThePageScroll: Story = {
  globals: PHONE,
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(document.documentElement.scrollHeight).toBeGreaterThan(window.innerHeight))
    const body = region(canvasElement, 'body')
    await expect(body && getComputedStyle(body).minHeight).toBe('0px')
  },
}
```

Rewrite `insightsHeight` (used by `WideInsightsTakesNextsRoom`) to read the height on screen instead of the inline
style this task removes:

```tsx
const insightsHeight = (root: HTMLElement) =>
  root.querySelector<HTMLElement>('[data-panel="insights"]')?.getBoundingClientRect().height ?? 0
```

Add `globals: DESKTOP` to `WideInsightsTakesNextsRoom`, and one more story for the wide layout:

```tsx
/** Wide, both panels: the toolbar is the first row of the same shell. */
export const WideShellFitsTheWindow: Story = {
  ...ShellFitsTheWindow,
  beforeEach: storePanels('["next","insights"]'),
  args: { url: urlAt({ week: ymd(fixtureWeek), expanded: true }) },
}
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/stand && pnpm exec vitest run --project stories ../../modules/planner/src/pages/planner`
Expected: FAIL in `ShellFitsTheWindow` (`scrollHeight` above `innerHeight`) and `ShellGivesWayOnAShortWindow`
(no `[data-region="body"]`).

- [ ] **Step 3: Add `maxWidth` to `useFillHeight`**

`Options` gets `/** Above this window width the box is sized by its container */ maxWidth?: number`, default
`Infinity`; `measure` sets `undefined` when `window.innerWidth < minWidth || window.innerWidth > maxWidth`.

- [ ] **Step 4: Lay the page out as the shell**

In `PlannerPage.tsx`:

- Root: add `lg:flex lg:h-[calc(100dvh-var(--lc-sticky-top,0px))] lg:flex-col lg:pb-4 print:h-auto`. Every
  direct child except the body is `lg:flex-none`.
- Wrap everything between `PlannerToolbar` and the body grid (the bars, `Backlog`, `UnfinishedRow`, the
  `role="alert"` paragraphs, both `UndoBar`s) in
  `<div data-region="notices" className="lg:max-h-[30%] lg:overflow-y-auto">`.
- Body grid: `data-region="body"`, add `lg:min-h-[360px] lg:flex-1 lg:items-stretch` (it keeps `items-start`
  below `lg`).
- `.lc-calendar` section: `lg:flex lg:min-h-0 lg:flex-col`; each view fills it.
- `aside`: `lg:flex lg:min-h-0 lg:flex-col`. The Next wrapper: `lg:max-h-1/2 lg:flex-none lg:overflow-y-auto`.
  The Insights wrapper: `lg:min-h-0 lg:flex-1`.

In `PlannerToolbar.tsx`: `PINNED` is sticky below `lg` only (`max-lg:sticky max-lg:top-0`); the rest of the class
stays. `stickyTop` then publishes 0 from `lg`, which is what the root's height needs in Wide.

In `InsightTabs.tsx`: drop `useFillHeight` and the `style`; the section is `lg:flex lg:h-full lg:flex-col`, the
body `lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:pr-3`.

In the four views: `MonthGrid` and `YearGrid` drop the hook and take `lg:max-h-full` on the box that scrolls;
`WeekGrid` passes `{ minWidth: 0, maxWidth: 960 }` only when `fullDay`, otherwise does not measure, and its
scroller takes `lg:max-h-full`; `AgendaList` passes `{ maxWidth: 960 }` and takes `lg:max-h-full` in place of
`max-h-[70dvh]` from `lg`. Remove `TWO_COLUMNS` if nothing else reads it.

The print rule in `theme.css` (`.lc-calendar * { max-height: none !important }`) already frees the views; the
root's `print:h-auto` frees the page.

- [ ] **Step 5: Run the stories, both themes**

Run: `cd apps/stand && pnpm exec vitest run --project stories ../../modules/planner/src`, then the same with
`VITE_STAND_THEME=dark` in front.
Expected: PASS, the three new stories and `WideInsightsTakesNextsRoom` among them.

- [ ] **Step 6: Check paper**

With the stand's Storybook running, open `Planner/Page/PlannerPage › Week` in headless Chrome with
`page.emulateMedia({ media: 'print' })` at 1440×900 and read `.lc-calendar`'s height.
Expected: its full content height (about 950px), not the window's.

- [ ] **Step 7: Commit**

```bash
git add modules/planner/src
git commit -m "feat(planner): fit the plan page to the window from 961px"
```

### Task 2: The grid opens at now

**Files:**

- Modify: `modules/planner/src/widgets/week-grid/ui/WeekGrid.tsx` (the `openAt` effect at ~303–311)
- Test: `modules/planner/src/widgets/week-grid/ui/WeekGrid.stories.tsx`

**Interfaces:**

- Consumes: the scroller ref and `minH`, `hourHeight`, `now`, `weekStart`, `dayCount` already in `WeekGrid`.
- Produces: nothing new for other tasks.

- [ ] **Step 1: Write the failing story**

In `WeekGrid.stories.tsx`, a story `OpensAtNow` rendered in a 300px-tall flex column (so the scroller scrolls)
with `now` at 21:30 on a day of the fixture week and events from 08:00. Find the scroller as the element with
`overflow-y: auto` inside the canvas.

```tsx
await waitFor(() => expect(scroller.scrollTop).toBeGreaterThan(0))
// 20:00 is the top hour: the hour before now.
await expect(scroller.scrollTop).toBe((20 - 8) * hourHeight)
```

And `AnotherWeekOpensAtItsFirstHour`: the same frame, `now` two weeks later: `scroller.scrollTop` is `0`.

- [ ] **Step 2: Run to see it fail**

Run: `cd apps/stand && pnpm exec vitest run --project stories ../../modules/planner/src/widgets/week-grid`
Expected: FAIL, `scrollTop` is 0.

- [ ] **Step 3: Open at now**

Extend the existing effect: when not `fullDay`, `now !== null` and `weekStart <= now < weekStart + dayCount * DAY`,
set `scrollTop = (Math.max(minH, hourOf(now) - 1) - minH) * hourHeight`. Same dependencies as the full-day
effect (`fullDay`, `weekStart`, `hourHeight`) plus whether today is shown; never `now` itself, so the view does
not creep each minute. Keep the comment that says why an edit must not move the view.

- [ ] **Step 4: Run to see it pass**, both themes. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add modules/planner/src/widgets/week-grid
git commit -m "feat(planner): open the week grid at the hour before now"
```

- [ ] **Step 6: Phase gate.** Expected at 1440×900: document height 900; calendar top unchanged (681), bottom at
  884; Insights at least 200px high. At 1280×720 the shell gives way (body 360px, the document scrolls) until
  phases 3 and 4 free the height. At 390×844: unchanged.

## Phase 3: the runway is one line

### Task 3: `Runway` has a line form, remembered per browser

**Files:**

- Create: `modules/planner/src/pages/planner/model/use-runway-open.ts`
- Test: `modules/planner/src/pages/planner/model/use-runway-open.test.ts`
- Modify: `modules/planner/src/widgets/runway/ui/Runway.tsx`, `Runway.stories.tsx`
- Modify: `modules/planner/src/pages/planner/ui/PlannerPage.tsx:455-469`
- Modify: `packages/i18n/messages/{ru,en,es}.json`
- Modify: the planner stories of `apps/docs` or `apps/stand` only if they render `Runway` directly (grep first)

**Interfaces:**

- Produces: `RUNWAY_KEY = 'learning-curve:runway'`; `parseRunwayOpen(raw: string | null): boolean` (true only for
  `'full'`); `useRunwayOpen(): { open: boolean; toggle: () => void }`, false until read after mount, storing
  `'full'` or removing the key, every storage call in try/catch, as `use-wide-panels.ts` does.
- Produces: `Runway` props `open: boolean` and `onToggle: () => void`, both required.
- Messages: `runway_expand` (ru "Показать шкалу дедлайна", en "Show the deadline runway", es "Mostrar la pista
  del plazo"), `runway_collapse` (ru "Свернуть в строку", en "Collapse to one line", es "Contraer a una línea").

- [ ] **Step 1: Write the failing unit test**

```ts
import { expect, test } from 'vitest'

import { parseRunwayOpen } from './use-runway-open'

test('only the stored word opens the runway', () => {
  expect(parseRunwayOpen('full')).toBe(true)
  expect(parseRunwayOpen(null)).toBe(false)
  expect(parseRunwayOpen('line')).toBe(false)
  expect(parseRunwayOpen('["full"]')).toBe(false)
})
```

- [ ] **Step 2: Run** `pnpm exec nx run @lc/planner:test`. Expected: FAIL, module not found.

- [ ] **Step 3: Write `use-runway-open.ts`** to the interface above. Run the test. Expected: PASS.

- [ ] **Step 4: Write the failing stories** in `Runway.stories.tsx`

Every existing story gets `open: true, onToggle: fn()` so it still shows the card. New:

```tsx
/** The default: one line with the days, the course, the date and a thin strip. */
export const Line: Story = {
  args: { open: false, onToggle: fn() },
  globals: { viewport: { value: 'desktop', isRotated: false } },
  play: async ({ args, canvasElement }) => {
    const card = within(canvasElement).getByRole('region', { name: m.countdown_title() })
    await expect(card.getBoundingClientRect().height).toBeLessThanOrEqual(48)
    await expect(within(card).queryByText(m.runway_ahead())).toBeNull()
    const more = within(card).getByRole('button', { name: m.runway_expand() })
    await expect(more).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(more)
    await expect(args.onToggle).toHaveBeenCalledOnce()
  },
}

/** A course behind its deadline says so on the line, with the way to fix it. */
export const LineBehind: Story = {
  args: { ...AfterTheDeadline.args, open: false, onToggle: fn() },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('button', { name: m.reschedule() })).toBeVisible()
  },
}
```

`AfterTheDeadline` is the file's story of a course behind its deadline. If the section has no `aria-label` in the
with-deadline branch today, it gets `m.countdown_title()` in both forms.

- [ ] **Step 5: Run to see them fail.** `cd apps/stand && pnpm exec vitest run --project stories
../../modules/planner/src/widgets/runway`. Expected: FAIL, the card is about 220px.

- [ ] **Step 6: Add the messages and the line form**

The line, in the order of the spec: the days number `font-display text-[20px]`, the "days to deadline" words,
the dot and name (truncating), the deadline date, the strip (`hidden md:block`, 6px track, lab markers 8px, the
today tick, taking the rest of the row), the warning with Reschedule when the course is behind, the chevron
button (`aria-expanded`, `aria-label` `m.runway_expand()` / `m.runway_collapse()`, 32px, 44px below `md`). Margins
`mt-3 mb-3`. The full form is today's card with the same chevron in place of the corner `Hint`'s neighbour. The
lab markers stay buttons that call `onSelect` in both forms. The no-deadline branch is unchanged.

- [ ] **Step 7: Wire the page.** `const runway = useRunwayOpen()` in `PlannerPage`; pass `open={runway.open}
onToggle={runway.toggle}`.

- [ ] **Step 8: A page story for storage that cannot be read**

```tsx
/** Where storage throws, the runway is the line and the page still renders. */
export const RunwayWithoutStorage: Story = {
  beforeEach: () => {
    const getItem = Storage.prototype.getItem
    Storage.prototype.getItem = () => {
      throw new DOMException('denied', 'SecurityError')
    }
    return () => {
      Storage.prototype.getItem = getItem
    }
  },
  play: async ({ canvasElement }) => {
    const more = await within(canvasElement).findByRole('button', { name: m.runway_expand() })
    await expect(more).toHaveAttribute('aria-expanded', 'false')
  },
}
```

- [ ] **Step 9: Run** the planner stories in both themes, `pnpm run check:i18n`, the unit tests. Expected: PASS.

- [ ] **Step 10: Commit**

```bash
git add modules/planner/src packages/i18n/messages
git commit -m "feat(planner): show the runway as one line until it is opened"
```

- [ ] **Step 11: Phase gate.** Expected: the calendar starts about 175px higher (near 505 at 1440×900) and shows
  about 380px; at 390×844 it starts near 1120.

## Phase 4: unfinished sessions in Next, notices on one line

### Task 4: The unfinished sessions are a section of the Next card

**Files:**

- Modify: `modules/planner/src/features/backlog/ui/UnfinishedRow.tsx`
- Modify: `modules/planner/src/widgets/now-next/ui/NowNext.tsx`, `NowNext.stories.tsx`
- Modify: `modules/planner/src/pages/planner/ui/PlannerPage.tsx` (the `UnfinishedRow` at ~529 and the `NowNext`
  at ~664)
- Test: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx`

**Interfaces:**

- Produces: `UnfinishedRow` prop `variant?: 'row' | 'list' | undefined`, default `'row'`. `'list'`: a
  `<section aria-label={m.unfinished_row()}>` with an `h3` in the style of Next's "Today" heading holding
  `m.unfinished_row()` and `<Hint title={m.unfinished_row()} text={m.unfinished_row_hint()} />`, no hint
  paragraph, and the `ul` a one-column grid whose items are as wide as the card (`w-full`, no `w-64`, no sideways
  scroll).
- Produces: `NowNext` prop `children?: ReactNode`, rendered after Today's list behind the same top border the
  Today section has. With `now === null` it still returns null.

- [ ] **Step 1: Write the failing stories**

In `PlannerPage.stories.tsx`, next to the `Unfinished*` stories, using the same args they use:

```tsx
/** With Next on screen the unfinished sessions are inside it, not a row above the calendar. */
export const UnfinishedInsideNext: Story = {
  ...UnfinishedOpensItsSitting,
  globals: DESKTOP,
  play: async ({ canvasElement }) => {
    const list = await within(canvasElement).findByRole('region', { name: m.unfinished_row() })
    await expect(canvasElement.querySelector('[data-panel="next"]')?.contains(list)).toBe(true)
    await expect(region(canvasElement, 'notices')?.contains(list)).toBe(false)
    const item = within(list).getAllByRole('listitem').at(0)
    await expect(item?.getBoundingClientRect().width).toBeGreaterThan(200)
  },
}

/** Wide with Next switched off: the row above the calendar is the only place left for them. */
export const UnfinishedRowWhenNextIsHidden: Story = {
  ...UnfinishedOpensItsSitting,
  globals: DESKTOP,
  beforeEach: storePanels('["insights"]'),
  args: { ...UnfinishedOpensItsSitting.args, url: urlAt({ week: ymd(fixtureWeek), expanded: true }) },
  play: async ({ canvasElement }) => {
    const list = await within(canvasElement).findByRole('region', { name: m.unfinished_row() })
    await expect(region(canvasElement, 'notices')?.contains(list)).toBe(true)
  },
}

/** A long day: Next stops at half the column, Insights keeps its room. */
export const LongDayLeavesRoomForInsights: Story = {
  globals: DESKTOP,
  play: async ({ canvasElement }) => {
    const next = canvasElement.querySelector<HTMLElement>('[data-panel="next"]')
    const insights = canvasElement.querySelector<HTMLElement>('[data-panel="insights"]')
    const body = region(canvasElement, 'body')
    await waitFor(() => expect(next?.scrollHeight).toBeGreaterThan(next?.clientHeight ?? 0))
    await expect(next?.getBoundingClientRect().height).toBeLessThanOrEqual(
      (body?.getBoundingClientRect().height ?? 0) / 2 + 1,
    )
    await expect(insights?.getBoundingClientRect().height).toBeGreaterThanOrEqual(200)
  },
}
```

`LongDayLeavesRoomForInsights` needs a plan with ten sessions on the day the story runs and four unfinished
groups: build it from `fixtureEdited` with the helpers the `Unfinished*` stories already use, dated from the real
clock (`Date.now()` through the date helpers of `@lc/plan-domain`), since the page follows the real clock.

The existing `UnfinishedDroppedOnTheGrid` and `UnfinishedDropPacedOnTheWholePlan` stay as they are: they now drag
from the list in Next and must still pass. That is the pin for the drag.

- [ ] **Step 2: Run to see them fail.** Expected: `UnfinishedInsideNext` FAILS (the list is in the notices).

- [ ] **Step 3: Add the `list` variant and the `children` slot** to the interfaces above.

- [ ] **Step 4: Place it in the page.** One element, two places: with `side.next` and a week or day view, pass
  `<UnfinishedRow variant="list" …/>` as the child of `NowNext`; otherwise render the `'row'` variant in the
  notices as today. The `unfinished.error` alert stays in the notices.

- [ ] **Step 5: Run** the planner stories, both themes. Expected: PASS, the old `Unfinished*` stories included.

- [ ] **Step 6: Commit**

```bash
git add modules/planner/src
git commit -m "feat(planner): list unfinished sessions inside the next card"
```

### Task 5: One-line review offer, and the loose ends

**Files:**

- Modify: `modules/planner/src/features/plan-reviews/ui/ReviewBar.tsx` (+ its story file if there is one)
- Modify: `modules/planner/src/widgets/budget-panel/ui/BudgetPanel.tsx:84`, `BudgetLine.tsx:36-38`
- Modify: `packages/ui/src/app-bar.tsx`, `app-bar.stories.tsx`

**Interfaces:** none produced.

- [ ] **Step 1: Write the failing tests**

`ReviewBar` story `OneLineFromMd` (`desktop`, a 700px-wide frame, an offer whose title is 120 characters): the
bar's height is at most 40px and the text element's `data-tip` is the whole sentence.

`BudgetPanel` story `HoursDoNotWrap` (a 246px-wide frame, a calendar with a 60-character name): the `em` with the
hours has `getClientRects().length === 1`.

`BudgetLine` story: `getByText('2 ч ✓ · 5 ч / 12 ч')` in the Russian stand for a week with 2 h done, 5 h planned
and a 12 h budget (build the text with `fmtHours` so it holds in every locale).

`app-bar.stories.tsx` story `PhoneSectionsFadeOut` (`mobile2`, six long section names, the last one current): the
current link's right edge is inside the scrolling row's right edge, and the row's computed `mask-image` is not
`none`.

- [ ] **Step 2: Run to see them fail**, each folder with the stand command.

- [ ] **Step 3: Implement**

- `ReviewBar`: from `md` the text span is `md:truncate` with `data-tip` holding the sentence and the dates.
- `BudgetPanel`: `whitespace-nowrap` on the hours `em` (both lists).
- `BudgetLine`: the visible text is `${fmtHours(done)} ✓ · ${fmtHours(total)} / ${fmtHours(budget)}`; the
  over-budget colour stays on the planned part.
- `AppBar`: below `md` the section row has
  `max-md:[mask-image:linear-gradient(to_right,black_calc(100%-24px),transparent)]`, and the link with
  `aria-current="page"` is scrolled into view (`inline: 'nearest'`, `block: 'nearest'`) when it changes.

- [ ] **Step 4: Run to see them pass**, both themes, plus `pnpm exec nx run @lc/planner:test`.

- [ ] **Step 5: Commit**

```bash
git add modules/planner/src packages/ui/src
git commit -m "fix(planner): keep the review offer, the hours and the phone sections on one line"
```

- [ ] **Step 6: Phase gate.** Expected at 1440×900: calendar top at 300 or higher on the page, at least 520px
  shown, document 900. At 1280×720: at least 350px shown, document 720. At 390×844 the calendar starts near 990.

## Phase 5: width

### Task 6: One page width for the bar and every page

**Files:**

- Create: `packages/ui/src/page-width.ts`; export from `packages/ui/src/index.ts`
- Modify: `packages/ui/src/theme.css` (`@theme`), `packages/ui/src/app-bar.tsx:26`
- Modify: `modules/planner/src/pages/planner/ui/PlannerPage.tsx:428`,
  `modules/planner/src/pages/timeline/ui/TimelinePage.tsx:156`, the root of
  `modules/planner/src/pages/focus/ui/FocusPage.tsx`,
  `modules/dashboard/src/pages/dashboard/ui/DashboardPage.tsx:127`, `apps/web/src/routes/__root.tsx:50`
- Test: `packages/ui/src/app-bar.stories.tsx`

**Interfaces:**

- Produces: `export const PAGE_WIDTH = 'mx-auto max-w-[1240px] xl:max-w-[1560px] 2xl:max-w-[1880px]'`.
- Produces: `--breakpoint-xl: 1500px` and `--breakpoint-2xl: 1800px` in the theme.

- [ ] **Step 1: Write the failing story.** `app-bar.stories.tsx`, `WidthIsThePagesWidth`: render the bar above a
  `<div className={PAGE_WIDTH} data-testid="page">`; the bar's inner row and the page have the same `left` and
  `width`, and `getComputedStyle(page).maxWidth` is one of `1240px`, `1560px`, `1880px` according to
  `window.innerWidth` (under 1500, under 1800, otherwise).

- [ ] **Step 2: Run to see it fail** (no `PAGE_WIDTH`).

- [ ] **Step 3: Add the breakpoints and the constant; replace every `mx-auto max-w-[1240px]`** named above with
  `PAGE_WIDTH` (grep `max-w-\[1240px\]` across `apps`, `modules`, `packages` and leave none). Wide layouts keep
  no cap.

- [ ] **Step 4: Run** the `packages/ui` stories and the planner and dashboard stories, both themes; `pnpm run
check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/ui/src modules apps/web/src/routes/__root.tsx
git commit -m "feat(ui): widen the bar and the pages together on wide screens"
```

### Task 7: The side column grows; two panels side by side from 1800px

**Files:**

- Modify: `modules/planner/src/pages/planner/ui/PlannerPage.tsx` (the body grid and the `aside`)
- Test: `modules/planner/src/pages/planner/ui/PlannerPage.stories.tsx`

**Interfaces:**

- Consumes: `data-region="body"`, the `xl` and `2xl` breakpoints.

- [ ] **Step 1: Write the failing story**

```tsx
/** The side column is 280px, 340px from 1500px, and two panels wide from 1800px. */
export const SideColumnGrowsWithTheWindow: Story = {
  globals: DESKTOP,
  play: async ({ canvasElement }) => {
    const next = canvasElement.querySelector<HTMLElement>('[data-panel="next"]')
    const insights = canvasElement.querySelector<HTMLElement>('[data-panel="insights"]')
    await waitFor(() => expect(insights?.getBoundingClientRect().height).toBeGreaterThan(0))
    const width = window.innerWidth
    const column = width >= 1800 ? 332 : width >= 1500 ? 340 : 280
    await expect(Math.round(insights?.getBoundingClientRect().width ?? 0)).toBe(column)
    const sideBySide = (next?.getBoundingClientRect().top ?? 0) === (insights?.getBoundingClientRect().top ?? 1)
    await expect(sideBySide).toBe(width >= 1800)
  },
}
```

(332 is half of 680 less the 16px gap.)

- [ ] **Step 2: Run to see it fail** if the stand's `desktop` is 1500px or wider; otherwise it passes at 280 and
  the widths are checked in the phase gate at 1920×1080.

- [ ] **Step 3: Implement.** The grid template with a side column:
  `lg:grid-cols-[minmax(0,1fr)_280px] xl:grid-cols-[minmax(0,1fr)_340px]`, and when both panels are shown also
  `2xl:grid-cols-[minmax(0,1fr)_680px]` with the `aside` `2xl:flex-row`; there each panel is
  `2xl:max-h-none 2xl:min-h-0 2xl:flex-1` and Next scrolls inside its own half.

- [ ] **Step 4: Run** the planner page stories, both themes. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add modules/planner/src/pages/planner
git commit -m "feat(planner): give the side panels the width of a wide screen"
```

- [ ] **Step 6: Phase gate.** Add 2560×1440 to the measures. Expected at 1920×1080: page 1880px wide, Insights
  332px wide beside Next, both the height of the calendar. At 1440×900: as after phase 4.

## Phase 6: Timeline and Progress

### Task 8: Timeline shows its side column when a course is picked

**Files:**

- Modify: `modules/planner/src/pages/timeline/ui/TimelinePage.tsx:171` and the block that renders `CoursePanel`
- Modify: `modules/planner/src/pages/timeline/ui/CoursePanel.tsx` if the empty sentence lives there
- Test: `modules/planner/src/pages/timeline/ui/TimelinePage.stories.tsx`

**Interfaces:** none produced. The empty sentence keeps its existing message key.

- [ ] **Step 1: Write the failing story.** `ChartTakesTheWidthUntilACourseIsPicked` (`desktop`): with no course
  picked the chart box is as wide as the page content (within 1px) and the sentence of the empty panel is on
  screen below the legend (`compareDocumentPosition` says it follows the legend); after a click on the first lane
  the chart box is at least 340px narrower and the sentence is gone.

- [ ] **Step 2: Run to see it fail.** Expected: the chart is 356px narrower than the page before any click.

- [ ] **Step 3: Implement.** The two-column template applies only with `lane` set, in the regular layout as in
  the wide one. With none, the sentence is a `text-[13px] text-muted` paragraph under the legend inside the chart
  card.

- [ ] **Step 4: Run** the timeline stories, both themes. Expected: PASS, the existing ones included.

- [ ] **Step 5: Commit**

```bash
git add modules/planner/src/pages/timeline
git commit -m "feat(planner): give the timeline the full width until a course is picked"
```

### Task 9: Progress pairs its cards from 1500px

**Files:**

- Modify: `modules/dashboard/src/pages/dashboard/ui/DashboardPage.tsx:125-170`
- Test: `modules/dashboard/src/pages/dashboard/ui/DashboardPage.stories.tsx`

**Interfaces:**

- Consumes: the `xl` breakpoint.

- [ ] **Step 1: Write the failing story.** `CardsPairUpOnAWideWindow` (`desktop`): find the streak card and the
  week-outcomes card by their headings; when `window.innerWidth >= 1500` their tops are equal and their heights
  are equal; under 1500 the second starts below the first. The stat tiles are as wide as the page content at
  either width.

- [ ] **Step 2: Run to see it fail** where the stand's `desktop` is 1500px or wider; otherwise the pairing is
  checked in the phase gate at 1920×1080.

- [ ] **Step 3: Implement.** The root grid is `xl:grid-cols-2`. Full width (`xl:col-span-2`): the heading (and
  its pinned wrapper), `StatTiles`, the `WeeklyLoad` + `CourseBars` row, `ModuleOverruns`, the table. The rest
  flow two to a row in their present order: streak with week outcomes, burn-up with pace forecast, ratio strip
  with bias trend. A card that renders nothing leaves no hole: the next one takes its cell.

- [ ] **Step 4: Run** the dashboard stories, both themes; `pnpm run check`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add modules/dashboard/src
git commit -m "feat(dashboard): pair the progress cards on a wide window"
```

- [ ] **Step 6: Phase gate.** Measure `/timeline` and `/dashboard` too. Expected at 1920×1080: the timeline chart
  1840px wide with no side column; the Progress document under 1700px tall (2655 before). At 1440×900: Progress
  unchanged, the timeline chart 1200px wide.

### Task 10: Close the spec

**Files:**

- Modify: `docs/superpowers/specs/2026-11-29-plan-page-shell-design.md` (Status line, and a "Measured" table with
  the numbers of every phase gate)
- Modify: `docs/superpowers/specs/2026-11-26-wide-side-panels-design.md` (one line under Status: the Compact step
  is replaced by this spec)
- Modify: `docs/architecture.md`, section "A page": a page from `lg` may be one window tall with its blocks
  scrolling inside; height is CSS, `useFillHeight` is for boxes on a page that scrolls; `PAGE_WIDTH` is the one
  width of the bar and the pages.

- [ ] **Step 1: Write the three edits.**
- [ ] **Step 2: Run** `pnpm run fmt && pnpm run check && pnpm run test`. Expected: all pass.
- [ ] **Step 3: Commit**

```bash
git add docs
git commit -m "docs(planner): record the window-tall page and its measures"
```
