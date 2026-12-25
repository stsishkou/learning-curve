import { fmtDay, fmtDuration, fmtMonth } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import {
  blockedDays,
  addDays,
  applyChange,
  applyEdits,
  AWAY_CATEGORIES,
  DAY,
  deadlineOf,
  doneWithoutTime,
  editedUids,
  emptyHistory,
  emptyTrash,
  foldTo,
  forgetRoad,
  freeSlots,
  groupOf,
  historyEdits,
  historyView,
  hm,
  HOUR,
  isSession,
  mondayOf,
  nameStep,
  nowMinsk,
  type Occurrence,
  occurrences,
  parseLocal,
  parsePlanId,
  PERSONAL_CALENDAR,
  type Plan,
  type PlanAccess,
  type PlanChange,
  type PlanEvent,
  type PlanHistory,
  type PlanView,
  planWithDay,
  putBack,
  recordChange,
  restMinutes,
  startOfDay,
  startOfMonth,
  tidy,
  toLocalString,
  toMinsk,
  trashOf,
  travel,
  weekday,
  ymd,
} from '@lc/plan-domain'
import {
  fixtureEdited,
  fixtureNow,
  fixturePlan,
  fixtureWeek,
  fixtureWorked,
  fixtureWorkedNow,
  itemAt,
} from '@lc/plan-domain/fixtures'
import { pullStep } from '@lc/plan-domain/focus'
import { conflictOffers, restRatio } from '@lc/plan-domain/insights'
import type { SessionNote } from '@lc/plan-domain/notes'
import { travelOutcome } from '@lc/plan-domain/protocol'
import type { RebalanceAnswer, RebalanceRequest } from '@lc/plan-domain/rebalance'
import type { OtherCalendar } from '@lc/plan-domain/sync'
import {
  changedInThisTheme,
  clearIconsOnly,
  describeElement,
  elementsPainting,
  fakeFullscreen,
  findDateTimeField,
  paintingStored,
  typeDateTime,
} from '@lc/ui/testing'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useEffect, useMemo, useRef, useState, type ComponentProps } from 'react'
import { expect, fireEvent, fn, spyOn, userEvent, waitFor, within } from 'storybook/test'

import type { CalendarSyncSource, CalendarSyncStatus } from '../../../features/calendar-sync'
import { awayKindName, daysText } from '../../../shared/ui'
import { DEBRIEF_SETTLED_KEY, type NotesSource } from '../../../widgets/session-notes'
import type { PlannerSearch } from '../model/search'
import { FULL_DAY_KEY } from '../model/use-planner-view'
import { RUNWAY_KEY } from '../model/use-runway-open'
import { WIDE_PANELS_KEY } from '../model/use-wide-panels'
import { PlannerPage, type PlannerUrl } from './PlannerPage'

/**
 * Stands in for the app: keeps the URL state in memory and stores changes with the same reducer the server uses,
 * so everything on the page works and nothing is saved.
 */
/**
 * A write another client makes while the page is open, as the Mac app marks a session done: `quiet` keeps it on the
 * server only, as a page that has not asked again since has not seen it.
 */
const elsewhere: { write: ((change: PlanChange, quiet?: boolean) => void) | null } = { write: null }

function Host({
  seed = [],
  fold,
  keeps = false,
  ...props
}: ComponentProps<typeof PlannerPage> & {
  seed?: PlanChange[]
  /** Folds the seeded steps after this point into the last one, as a tidy or Fold up to here does */
  fold?: number
  /** Stores what the page sends, as a server does, with a revision that moves with each write */
  keeps?: boolean
}) {
  const { plan: hostPlan, url } = props
  const base = hostPlan.view.plan
  const [search, setSearch] = useState(url.search)
  // Changes stored before the page opened, as another client (the Mac app) may have made them.
  const [history, setHistory] = useState(() => {
    const seeded = seed.reduce((steps, change) => {
      const before = historyEdits(steps)
      return recordChange(steps, applyEdits(base, before).plan, change, applyChange(base, before, change))
    }, emptyHistory())
    return fold === undefined ? seeded : foldTo(seeded, fold)
  })
  // Read and written at once, as a server's store is: a change the reducer refuses is refused, and nothing is kept.
  const held = useRef(history)
  const keep = (next: PlanHistory) => {
    held.current = next
    setHistory(next)
  }
  const planAt = (steps: PlanHistory) => applyEdits(base, historyEdits(steps)).plan
  const [writes, setWrites] = useState(0)
  const written = useRef(0)
  const store = (changes: readonly PlanChange[], quiet = false) => {
    let next = held.current
    for (const change of changes) {
      const before = historyEdits(next)
      next = recordChange(next, applyEdits(base, before).plan, change, applyChange(base, before, change))
    }
    held.current = next
    written.current += 1
    if (quiet) return
    setHistory(next)
    setWrites(written.current)
  }
  useEffect(() => {
    if (!keeps) return undefined
    elsewhere.write = (change, quiet) => store([change], quiet)
    return () => {
      elsewhere.write = null
    }
  })
  const edits = historyEdits(history)
  const view = useMemo<PlanView>(
    () => ({
      ...hostPlan.view,
      plan: applyEdits(base, edits).plan,
      edited: [...hostPlan.view.edited, ...editedUids(edits)],
      trash: trashOf(base, edits),
      history: historyView(history),
      ...(keeps ? { revision: `r${writes}` } : {}),
    }),
    [hostPlan.view, base, edits, history, keeps, writes],
  )
  return (
    <PlannerPage
      {...props}
      plan={{
        view,
        change: async (change) => {
          await hostPlan.change(change)
          const prev = held.current
          const before = historyEdits(prev)
          keep(recordChange(prev, applyEdits(base, before).plan, change, applyChange(base, before, change)))
        },
        changeAll: keeps
          ? async (changes) => {
              await hostPlan.changeAll(changes)
              store(changes)
            }
          : hostPlan.changeAll,
        changeOver: keeps
          ? async (changes, over) => {
              await hostPlan.changeOver?.(changes, over)
              if (over !== `r${written.current}`) return 'stale'
              store(changes)
              return 'stored'
            }
          : hostPlan.changeOver,
        travel: async (cursor) => {
          await hostPlan.travel(cursor)
          keep(travel(held.current, cursor))
          return 'stored'
        },
        previewTravel: async (cursor) => {
          await hostPlan.previewTravel(cursor)
          return { preview: travelOutcome(planAt(held.current), planAt(travel(held.current, cursor))) }
        },
        tidyHistory: async (recipes) => {
          await hostPlan.tidyHistory(recipes)
          keep(tidy(held.current, recipes, [], Date.now()))
          return 'stored'
        },
        putBackHistory: async () => {
          await hostPlan.putBackHistory()
          const back = putBack(held.current, Date.now())
          if (!back) throw new Error('Nothing to put back')
          keep(back)
        },
        nameStep: async (index, name) => {
          await hostPlan.nameStep(index, name)
          const named = nameStep(held.current, index, name)
          if (!named) throw new Error('This step cannot be named')
          keep(named)
          return 'stored'
        },
        foldHistory: async (cursor) => {
          await hostPlan.foldHistory(cursor)
          keep(foldTo(held.current, cursor))
          return 'stored'
        },
        forgetRoad: async (id) => {
          await hostPlan.forgetRoad(id)
          keep(forgetRoad(held.current, id))
        },
      }}
      url={{
        search,
        onSearchChange: (patch, hint) => {
          setSearch((prev) => ({ ...prev, ...patch }))
          if (hint) url.onSearchChange(patch, hint)
          else url.onSearchChange(patch)
        },
      }}
    />
  )
}

const planId = parsePlanId('default')
const viewOf = (access: PlanAccess, edited: readonly string[]): PlanView => ({
  id: planId,
  plan: fixturePlan,
  access,
  edited,
  trash: emptyTrash(),
  history: historyView(emptyHistory()),
})
// A fresh spy per story, so one story's calls never count in another's.
const urlAt = (search: PlannerSearch): PlannerUrl => ({ search, onSearchChange: fn() })
/** The history calls of a host whose story does not look at the history */
const historyCalls = () => ({
  previewTravel: fn(async () => ({ preview: travelOutcome(fixturePlan, fixturePlan) })),
  tidyHistory: fn(async () => 'stored' as const),
  putBackHistory: fn(async () => {}),
  nameStep: fn(async () => 'stored' as const),
  foldHistory: fn(async () => 'stored' as const),
  forgetRoad: fn(async () => {}),
})

const meta = {
  title: 'Planner/Page/PlannerPage',
  component: PlannerPage,
  parameters: {
    layout: 'fullscreen',
    docs: {
      story: { inline: false, iframeHeight: 820 },
    },
  },
  args: {
    plan: {
      view: viewOf('owner', fixtureEdited),
      change: fn(async () => {}),
      changeAll: fn(async () => {}),
      travel: fn(async () => 'stored' as const),
      ...historyCalls(),
    },
    url: urlAt({ week: ymd(fixtureWeek) }),
    slots: { commands: [{ id: 'host', group: 'Host', label: 'A command the host adds', run: fn() }] },
  },
  argTypes: { plan: { control: false } },
  render: (args) => <Host {...args} />,
} satisfies Meta<typeof PlannerPage>

export default meta
type Story = StoryObj<typeof meta>

/**
 * The page as the app renders it at `/`. A small in-memory host stands in for the app, so editing, the trash and
 * the history all work and nothing is saved. The app's bar, with the sections, Expand and Full screen, is above it
 * in the app and not part of the page. The page follows the real clock, so "today" is marked only when the stand is
 * opened during the fixture's week.
 */
export const Week: Story = {}

export const Month: Story = { args: { url: urlAt({ week: ymd(fixtureWeek), view: 'month' }) } }

export const List: Story = { args: { url: urlAt({ week: ymd(fixtureWeek), view: 'list' }) } }

/** The year view runs twelve months from the month on screen, so the plan ahead is on its first screen. */
export const Year: Story = {
  args: { url: urlAt({ week: ymd(fixtureWeek), view: 'year' }) },
  play: async ({ canvasElement }) => {
    const calendar = canvasElement.querySelector<HTMLElement>('.lc-calendar')
    const controls = row(canvasElement, 'controls')
    if (!calendar || !controls) throw new Error('no calendar or toolbar')
    const [first] = await within(calendar).findAllByRole('heading', { level: 3 })
    await expect(first).toHaveTextContent(fmtMonth(startOfMonth(fixtureWeek + 3 * DAY)))
    await expect(within(controls).getByRole('heading', { level: 2 })).toHaveTextContent(/2026.+2027/)
  },
}

/**
 * All 24 hours with the calendar expanded to the whole window: the header and the runway are hidden, and the side
 * panels until they are turned on.
 */
export const FullDayExpanded: Story = {
  args: { url: urlAt({ week: ymd(fixtureWeek), fullDay: true, expanded: true }) },
}

const DESKTOP = { viewport: { value: 'desktop', isRotated: false } }
const PHONE = { viewport: { value: 'mobile2', isRotated: false } }
const region = (root: HTMLElement, name: string) => root.querySelector<HTMLElement>(`[data-region="${name}"]`)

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
    await expect(notices && getComputedStyle(notices).maxHeight).toBe('40%')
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

const PHONE_375 = { viewport: { value: 'phone375', isRotated: false } }

/**
 * A phone opens on now and today: the home stands above the plan's heading, the countdown and the toolbar, and the
 * side panel's copy of it is not shown (PH-home-first, PH-one-widget).
 */
export const PhoneOpensOnNowAndToday: Story = {
  globals: PHONE_375,
  play: async ({ canvasElement }) => {
    await expect(window.innerWidth).toBe(375)
    const home = await waitFor(() => {
      const card = region(canvasElement, 'home')?.querySelector<HTMLElement>('[data-layout="home"]')
      if (!card) throw new Error('no home')
      return card
    })
    // The plan's own heading: the first one outside the home.
    const heading = [...canvasElement.querySelectorAll<HTMLElement>('h2')].find((h) => !home.contains(h))
    const controls = canvasElement.querySelector<HTMLElement>('[data-row="controls"]')
    if (!heading || !controls) throw new Error('no heading or toolbar')
    await expect(home).toBeVisible()
    await expect(home.getBoundingClientRect().top).toBeLessThan(heading.getBoundingClientRect().top)
    await expect(home.getBoundingClientRect().bottom).toBeLessThanOrEqual(controls.getBoundingClientRect().top)
    await expect(home.getBoundingClientRect().top).toBeLessThan(window.innerHeight / 3)
    await expect(canvasElement.querySelector('[data-panel="next"]')).not.toBeVisible()
    await expect(within(home).getByRole('link', { name: m.to_calendar() })).toHaveAttribute('href', '#plan-calendar')
    await expect(canvasElement.querySelector('#plan-calendar')).not.toBeNull()
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth)
  },
}

/** From `md` up nothing moves: the side panel shows now and today, and the home is not shown. */
export const DesktopKeepsTheSidePanel: Story = {
  globals: DESKTOP,
  play: async ({ canvasElement }) => {
    const next = await waitFor(() => {
      const panel = canvasElement.querySelector<HTMLElement>('[data-panel="next"] [data-layout="panel"]')
      if (!panel) throw new Error('no side panel')
      return panel
    })
    await expect(next).toBeVisible()
    await expect(region(canvasElement, 'home')).not.toBeVisible()
  },
}

/** Where storage throws, as in some private windows, the runway is the line and the page still renders. */
export const RunwayWithoutStorage: Story = {
  beforeEach: () => {
    const denied = spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError')
    })
    // The press below still writes the choice: left behind, it would open the runway in the stories after this one.
    return () => {
      denied.mockRestore()
      localStorage.removeItem(RUNWAY_KEY)
    }
  },
  play: async ({ canvasElement }) => {
    const more = await within(canvasElement).findByRole('button', { name: m.runway_expand() })
    await expect(more).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(more)
    await expect(await within(canvasElement).findByRole('button', { name: m.runway_collapse() })).toBeVisible()
  },
}

const storePanels = (value: string | null) => () => {
  if (value === null) localStorage.removeItem(WIDE_PANELS_KEY)
  else localStorage.setItem(WIDE_PANELS_KEY, value)
  return () => localStorage.removeItem(WIDE_PANELS_KEY)
}
const panel = (root: HTMLElement, name: string) => root.querySelector(`[data-panel="${name}"]`)

/**
 * The expanded calendar opens without its side panels; the side-panel menu brings back Next and Insights one by
 * one, and the choice is remembered. Collapsing shows both again, whatever is remembered for the wide layout.
 */
export const WideSidePanels: Story = {
  beforeEach: storePanels(null),
  args: { url: urlAt({ week: ymd(fixtureWeek), expanded: true }) },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement)
    await expect(panel(canvasElement, 'next')).toBeNull()
    await expect(panel(canvasElement, 'insights')).toBeNull()
    await userEvent.click(page.getByRole('button', { name: m.side_panels() }))
    const insights = await page.findByRole('menuitemcheckbox', { name: m.panel_insights() })
    await expect(insights).toHaveAttribute('aria-checked', 'false')
    await userEvent.click(insights)
    await expect(insights).toHaveAttribute('aria-checked', 'true')
    await waitFor(() => expect(panel(canvasElement, 'insights')).not.toBeNull())
    await expect(panel(canvasElement, 'next')).toBeNull()
    await expect(localStorage.getItem(WIDE_PANELS_KEY)).toBe('["insights"]')
    await userEvent.keyboard('{Escape}')
    await userEvent.click(page.getByRole('button', { name: m.collapse() }))
    await waitFor(() => expect(panel(canvasElement, 'next')).not.toBeNull())
    await expect(panel(canvasElement, 'insights')).not.toBeNull()
  },
}

const insightsHeight = (root: HTMLElement) =>
  root.querySelector<HTMLElement>('[data-panel="insights"]')?.getBoundingClientRect().height ?? 0

/**
 * With the whole day on, the calendar already reaches the bottom of the window, so the page keeps its height when
 * Next goes; Insights still takes the room Next leaves.
 */
export const WideInsightsTakesNextsRoom: Story = {
  globals: DESKTOP,
  beforeEach: storePanels('["next","insights"]'),
  args: { url: urlAt({ week: ymd(fixtureWeek), expanded: true, fullDay: true }) },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement)
    await waitFor(() => expect(panel(canvasElement, 'next')).not.toBeNull())
    await waitFor(() => expect(insightsHeight(canvasElement)).toBeGreaterThan(0))
    const before = insightsHeight(canvasElement)
    await userEvent.click(page.getByRole('button', { name: m.side_panels() }))
    await userEvent.click(await page.findByRole('menuitemcheckbox', { name: m.panel_next() }))
    await waitFor(() => expect(panel(canvasElement, 'next')).toBeNull())
    await waitFor(() => expect(insightsHeight(canvasElement)).toBeGreaterThan(before))
  },
}

/** The side column is 280px, 340px from 1500px, and two panels side by side from 1800px. */
export const SideColumnGrowsWithTheWindow: Story = {
  globals: DESKTOP,
  play: async ({ canvasElement }) => {
    const next = canvasElement.querySelector<HTMLElement>('[data-panel="next"]')
    const insights = canvasElement.querySelector<HTMLElement>('[data-panel="insights"]')
    await waitFor(() => expect(insights?.getBoundingClientRect().height).toBeGreaterThan(0))
    const width = window.innerWidth
    // Half of 680px less the 16px between the two panels.
    const column = width >= 1800 ? 332 : width >= 1500 ? 340 : 280
    await expect(Math.round(insights?.getBoundingClientRect().width ?? 0)).toBe(column)
    const sideBySide = next?.getBoundingClientRect().top === insights?.getBoundingClientRect().top
    await expect(sideBySide).toBe(width >= 1800)
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width)
  },
}

/** Wide, both panels: the toolbar is the first row of the same shell. */
export const WideShellFitsTheWindow: Story = {
  ...ShellFitsTheWindow,
  beforeEach: storePanels('["next","insights"]'),
  args: { url: urlAt({ week: ymd(fixtureWeek), expanded: true }) },
}

/** A panel turned on in an earlier visit is there when the expanded calendar opens again. */
export const WideSidePanelsRemembered: Story = {
  beforeEach: storePanels('["next"]'),
  args: { url: urlAt({ week: ymd(fixtureWeek), expanded: true }) },
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(panel(canvasElement, 'next')).not.toBeNull())
    await expect(panel(canvasElement, 'insights')).toBeNull()
  },
}

/** A reader, not the owner, as on a host that cannot write the plan file: nothing on the page changes the plan. */
export const ReadOnly: Story = {
  args: {
    plan: {
      view: viewOf('reader', []),
      change: fn(async () => {}),
      changeAll: fn(async () => {}),
      travel: fn(async () => 'stored' as const),
      ...historyCalls(),
    },
  },
}

// The browser's full screen as the story sees it; set up anew before each story that uses it.
let screen: ReturnType<typeof fakeFullscreen> | null = null
const withScreen =
  (options: { enabled?: boolean } = {}) =>
  () => {
    screen = fakeFullscreen(options)
    return screen.restore
  }

/**
 * Full screen hides the browser's bars and lays the calendar across all of it, as Expand does, with Exit full screen
 * in the toolbar; leaving it brings the plan's name and the deadline back.
 */
export const FullScreen: Story = {
  beforeEach: withScreen(),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement)
    await expect(await page.findByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.queryByRole('button', { name: m.fullscreen() })).toBeNull()
    await userEvent.keyboard('{Shift>}F{/Shift}')
    await expect(screen?.calls.requests).toBe(1)
    await waitFor(() => expect(page.queryByRole('heading', { level: 1 })).toBeNull())
    await expect(page.queryByRole('button', { name: m.expand() })).toBeNull()
    const leave = page.getByRole('button', { name: m.fullscreen_exit() })
    await expect(leave).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(leave)
    await expect(screen?.calls.exits).toBe(1)
    await waitFor(() => expect(page.getByRole('heading', { level: 1 })).toBeVisible())
  },
}

/** Shift + F switches full screen; F alone still shows the whole day. */
export const FullScreenByKeys: Story = {
  beforeEach: withScreen(),
  play: async ({ args, canvasElement }) => {
    await within(canvasElement).findByRole('button', { name: m.more_actions() })
    await userEvent.keyboard('{Shift>}F{/Shift}')
    await expect(screen?.calls.requests).toBe(1)
    await expect(args.url.onSearchChange).not.toHaveBeenCalledWith(expect.objectContaining({ fullDay: true }))
  },
}

/** Where the browser cannot fill the screen (an iPhone, a frame without leave) there is no full-screen switch. */
export const NoFullScreenWhereTheBrowserCannot: Story = {
  args: { url: urlAt({ week: ymd(fixtureWeek), expanded: true }) },
  beforeEach: withScreen({ enabled: false }),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement)
    await expect(await page.findByRole('button', { name: m.collapse() })).toBeVisible()
    await expect(page.queryByRole('button', { name: m.fullscreen() })).toBeNull()
  },
}

/**
 * The page has no header of its own: the app's bar holds the sections, Expand and Full screen. The plan's name,
 * which a click renames, and its size open the page, above the deadline and the calendar.
 */
export const PlanNameOpensThePage: Story = {
  play: async ({ canvasElement }) => {
    const page = within(canvasElement)
    const name = await page.findByRole('heading', { level: 1 })
    await expect(name).toHaveTextContent(fixturePlan.meta.title)
    await expect(page.queryByRole('banner')).toBeNull()
    await expect(page.queryByRole('button', { name: m.expand() })).toBeNull()
    const views = page.getAllByRole('group', { name: m.view() })[0]
    await expect(name.getBoundingClientRect().bottom).toBeLessThan(views?.getBoundingClientRect().top ?? 0)
  },
}

const forgetIconsOnly = () => {
  clearIconsOnly()
  return clearIconsOnly
}

/**
 * `Icons only` leaves the toolbar's buttons with their icons: each keeps its name for a screen reader and in its
 * tooltip. The app's bar has the switch on every page; the `⋮` menu has it only for the expanded calendar, where that
 * bar is gone (BAR-settings-one-place).
 */
export const IconsOnly: Story = {
  args: { url: urlAt({ expanded: true }) },
  beforeEach: forgetIconsOnly,
  play: async ({ canvasElement }) => {
    const page = within(canvasElement)
    await userEvent.click(await page.findByRole('button', { name: m.more_actions() }))
    const toggle = await page.findByRole('menuitemcheckbox', { name: m.icons_only() })
    await userEvent.click(toggle)
    await expect(toggle).toHaveAttribute('aria-checked', 'true')
    const event = page.getByRole('button', { name: m.event() })
    await expect(within(event).getByText(m.event()).getBoundingClientRect().width).toBeLessThanOrEqual(1)
  },
}

const visibleRows = (menu: HTMLElement) =>
  [...menu.querySelectorAll<HTMLElement>('[role^="menuitem"]')]
    .filter((el) => el.offsetParent !== null)
    .map((el) => el.querySelector('span:not([aria-hidden])')?.textContent)

/**
 * `⋮` holds what is done to the plan and nothing else, re-balance stands on the bar, and the display menu holds how
 * the calendar looks; a zoom step leaves that menu open (BAR-menus).
 */
export const TheMenusAreSorted: Story = {
  globals: DESKTOP,
  play: async ({ args, canvasElement }) => {
    const page = within(canvasElement)
    await userEvent.click(await page.findByRole('button', { name: m.more_actions() }))
    const more = await page.findByRole('menu', { name: m.more_actions() })
    await waitFor(() =>
      expect(visibleRows(more)).toEqual([
        m.catchup(),
        m.days_off(),
        m.new_course(),
        m.routine_new(),
        m.history(),
        m.trash(),
      ]),
    )
    await userEvent.keyboard('{Escape}')
    await userEvent.click(page.getByRole('button', { name: m.calendar_display() }))
    const display = await page.findByRole('menu', { name: m.calendar_display() })
    await waitFor(() => expect(visibleRows(display)).toContain(m.print_view()))
    await userEvent.click(within(display).getByRole('menuitem', { name: new RegExp(`^${m.zoom_in()}`) }))
    await expect(args.url.onSearchChange).toHaveBeenCalledWith({ zoom: 'large' })
    await waitFor(() => expect(display).toBeVisible())
    await userEvent.keyboard('{Escape}')
    await userEvent.click(page.getByRole('button', { name: m.reschedule() }))
    const dialog = await within(document.body).findByRole('dialog', { name: m.reschedule() })
    await waitFor(() => expect(dialog).toBeVisible())
  },
}

/** The app's settings open the plan file by the page's address, on the way to the page or on it (BAR-settings-one-place). */
export const PlanFileFromTheSettings: Story = {
  args: { url: urlAt({ open: 'planFile' }) },
  play: async ({ args }) => {
    const reader = await within(document.body).findByRole('dialog')
    await waitFor(() => expect(within(reader).getByRole('heading', { name: fixturePlan.meta.title })).toBeVisible())
    await userEvent.click(within(reader).getAllByRole('button', { name: m.close() })[0] ?? reader)
    await waitFor(() => expect(args.url.onSearchChange).toHaveBeenCalledWith({ open: undefined }))
  },
}

const signedOut: CalendarSyncStatus = {
  connection: 'google',
  provider: 'google',
  account: 'me@gmail.example',
  writable: true,
  configured: true,
  connectedAt: Date.UTC(2026, 10, 1),
  calendars: 2,
  events: 40,
  inbox: [],
  lastRound: Date.UTC(2026, 10, 20),
  takenAt: null,
  error: 'reconnect',
  errorCalendar: null,
  signInError: null,
  choices: { calendars: {}, sendNew: true, saved: true, shown: [] },
  choosing: false,
  reads: false,
  accountCalendars: [],
  readAt: null,
  readError: null,
  readFailed: [],
  readGone: [],
}
const signedOutSource: CalendarSyncSource = {
  status: signedOut,
  connectUrl: '/api/google/connect?connection=google',
  addUrl: '/api/google/connect',
  callbackPath: '/api/google/callback',
  saveClient: fn(async () => {}),
  sync: fn(async () => signedOut),
  accept: fn(async () => signedOut),
  reject: fn(async () => signedOut),
  saveChoices: fn(async () => signedOut),
  disconnect: fn(async () => {}),
}

/**
 * The integrations are among the app's settings. When one of them waits for the person, here a calendar app that has to be
 * signed in to again, `⋮` has them too, and a dot on it says so before the menu is opened.
 */
export const IntegrationWaitsOnTheMenu: Story = {
  args: { abilities: { sync: [signedOutSource] } },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement)
    await expect(page.queryByRole('button', { name: m.integrations() })).toBeNull()
    const more = await page.findByRole('button', { name: m.more_actions() })
    await expect(more.querySelector('[data-dot]')).toBeVisible()
    await userEvent.click(more)
    const item = await page.findByRole('menuitem', { name: m.integrations_title() })
    await waitFor(() => expect(item).toBeVisible())
  },
}

const HIDDEN_OTHERS_KEY = 'lc-hidden-others'
const storeHiddenOthers = (value: string | null) => () => {
  if (value === null) localStorage.removeItem(HIDDEN_OTHERS_KEY)
  else localStorage.setItem(HIDDEN_OTHERS_KEY, value)
  return () => localStorage.removeItem(HIDDEN_OTHERS_KEY)
}

/** An Outlook calendar the owner shows beside the plan, with a standup on Monday and a whole day without study */
const OTHER_CALENDAR: OtherCalendar = {
  key: 'outlook/AAMk-main',
  connection: 'outlook',
  provider: 'outlook',
  account: 'me@work.example',
  name: 'Calendar',
  color: '#e3008c',
}
/** A day of the fixture week without a session: kept as time away, it moves nothing, so it asks nothing */
const quietDay =
  [0, 1, 2, 3, 4, 5, 6]
    .map((i) => fixtureWeek + i * DAY)
    .find((d) => !occurrences(fixturePlan, d, d + DAY, new Set()).some((o) => isSession(o))) ?? fixtureWeek
const othersOf = () => ({
  load: fn(async () => ({
    calendars: [OTHER_CALENDAR],
    events: [
      {
        title: 'Стендап',
        s: fixtureWeek + 9.5 * 3_600_000,
        e: fixtureWeek + 10 * 3_600_000,
        calendar: OTHER_CALENDAR.key,
      },
      {
        title: 'Конференция',
        s: quietDay,
        e: quietDay + DAY,
        allDay: true,
        calendar: OTHER_CALENDAR.key,
      },
    ],
  })),
})

/** The owner's plan, keeping what is changed in `changeAll` */
const keepingIn = (changeAll: (changes: readonly PlanChange[]) => Promise<void>) => ({
  view: viewOf('owner', fixtureEdited),
  change: fn(async () => {}),
  changeAll,
  travel: fn(async () => 'stored' as const),
  ...historyCalls(),
})
const keptOther = fn(async (_changes: readonly PlanChange[]) => {})
const keptOtherNamed = fn(async (_changes: readonly PlanChange[]) => {})

/**
 * The account calendars the owner shows beside the plan: their events on the grid, read-only, a row each in the
 * plan's under "Other calendars". A click opens the card that says where the event comes from and what it does; a
 * busy whole day can be kept as time away. Its checkbox in the calendar list hides the calendar from the grid, and a
 * hidden one still takes its time.
 */
const HIDDEN_KEY = 'learning-curve:hidden-calendars'

/** «Только» is remembered like any switch of the filter: a reload brings back the screen as it was left. */
export const TheFilterOutlivesAReload: Story = {
  beforeEach: () => {
    localStorage.removeItem(HIDDEN_KEY)
    return () => localStorage.removeItem(HIDDEN_KEY)
  },
  play: async ({ canvasElement }) => {
    await userEvent.click(await within(canvasElement).findByRole('button', { name: m.calendars() }))
    const list = within(await within(canvasElement).findByRole('dialog', { name: m.calendars() }))
    await userEvent.click(list.getByRole('button', { name: m.calendar_only({ name: 'Practical Python' }) }))
    const kept: unknown = JSON.parse(localStorage.getItem(HIDDEN_KEY) ?? '[]')
    await expect(kept).toEqual(expect.arrayContaining(['certs', 'hfllm', 'hfagents', 'journey']))
    await expect(kept).not.toContain('pypy')
    await expect(kept).not.toContain('personal')
  },
}

/** Opens the calendar list and gives back its section of other calendars. */
async function openOthers(root: HTMLElement) {
  await userEvent.click(await within(root).findByRole('button', { name: m.calendars() }))
  const list = await within(root).findByRole('dialog', { name: m.calendars() })
  return within(list).findByRole('region', { name: m.others_title() })
}

export const OtherCalendars: Story = {
  beforeEach: storeHiddenOthers(null),
  args: {
    plan: keepingIn(keptOther),
    abilities: { others: othersOf() },
    url: urlAt({ week: ymd(fixtureWeek), view: 'week' }),
  },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement)
    const others = await openOthers(canvasElement)
    await expect(within(others).getByRole('checkbox', { name: /^Calendar/ })).toBeChecked()
    await userEvent.keyboard('{Escape}')
    const standup = m.others_event({ title: 'Стендап', time: '09:30–10:00', calendar: 'Calendar' })
    await userEvent.click(await page.findByRole('button', { name: standup }))
    const card = await within(document.body).findByRole('dialog', { name: 'Стендап' })
    await waitFor(() => expect(within(card).getByText(m.others_note({ app: 'Outlook' }))).toBeVisible())
    const origin = m.others_of({ name: 'Calendar', app: 'Outlook', account: 'me@work.example' })
    await expect(within(card).getByText(origin)).toBeVisible()
    await expect(within(card).queryByRole('button', { name: m.others_keep_away() })).toBeNull()
    await userEvent.click(within(card).getByRole('button', { name: m.close() }))
    await waitFor(() => expect(within(document.body).queryByRole('dialog', { name: 'Стендап' })).toBeNull())
    const conference = m.others_event({ title: 'Конференция', time: m.all_day(), calendar: 'Calendar' })
    await userEvent.click(page.getByRole('button', { name: conference }))
    const whole = await within(document.body).findByRole('dialog', { name: 'Конференция' })
    // The day is kept under its kind's name unless the person asks for the calendar's.
    const named = within(whole).getByRole('checkbox', {
      name: m.others_keep_named({ title: 'Конференция', kind: AWAY_CATEGORIES.busy }),
    })
    await expect(named).not.toBeChecked()
    await expect(named).toHaveAccessibleDescription(m.others_keep_named_note())
    await userEvent.click(within(whole).getByRole('button', { name: m.others_keep_away() }))
    const [kept] = await keptWith(keptOther)
    await expect(kept).toMatchObject({ type: 'event.add', event: { title: AWAY_CATEGORIES.busy, allDay: true } })
    const box = within(await openOthers(canvasElement)).getByRole('checkbox', { name: /^Calendar/ })
    await userEvent.click(box)
    await expect(box).not.toBeChecked()
    await userEvent.keyboard('{Escape}')
    await expect(page.queryByRole('button', { name: standup })).toBeNull()
  },
}

/**
 * Keeping an other calendar's whole day by its own name takes a tick, which says first that the name then joins the
 * plan, where the AI chat, MCP, the feed and connected calendars see it.
 */
export const KeepingAnOtherDayByItsName: Story = {
  beforeEach: storeHiddenOthers(null),
  args: {
    plan: keepingIn(keptOtherNamed),
    abilities: { others: othersOf() },
    url: urlAt({ week: ymd(fixtureWeek), view: 'week' }),
  },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement)
    const conference = m.others_event({ title: 'Конференция', time: m.all_day(), calendar: 'Calendar' })
    await userEvent.click(await page.findByRole('button', { name: conference }))
    const whole = await within(document.body).findByRole('dialog', { name: 'Конференция' })
    await waitFor(() => expect(within(whole).getByText(m.others_keep_named_note())).toBeVisible())
    await userEvent.click(
      within(whole).getByRole('checkbox', {
        name: m.others_keep_named({ title: 'Конференция', kind: AWAY_CATEGORIES.busy }),
      }),
    )
    await userEvent.click(within(whole).getByRole('button', { name: m.others_keep_away() }))
    const [kept] = await keptWith(keptOtherNamed)
    await expect(kept).toMatchObject({ type: 'event.add', event: { title: 'Конференция', allDay: true } })
  },
}

/**
 * An other calendar hidden from the grid makes the calendars button say a filter is on; its ✕ shows that calendar
 * again with the plan's, and the browser forgets it was hidden.
 */
export const AHiddenOtherCalendarIsCounted: Story = {
  beforeEach: storeHiddenOthers(JSON.stringify([OTHER_CALENDAR.key])),
  args: {
    plan: keepingIn(keptOther),
    abilities: { others: othersOf() },
    url: urlAt({ week: ymd(fixtureWeek), view: 'week' }),
  },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement)
    await page.findByRole('button', { name: new RegExp(`^${m.calendars()}\\s*\\d`) })
    const x = page
      .getAllByRole('button', { name: m.calendars_show_all() })
      .find((button) => !button.closest('[popover]'))
    if (!x) throw new Error('no ✕ beside the calendars button')
    await userEvent.click(x)
    await expect(localStorage.getItem(HIDDEN_OTHERS_KEY)).toBeNull()
    const others = await openOthers(canvasElement)
    await expect(within(others).getByRole('checkbox', { name: /^Calendar/ })).toBeChecked()
  },
}

/** A session of the fixture week with an event of the other calendar at the same time */
const clashing = occurrences(fixturePlan, fixtureWeek, fixtureWeek + 7 * DAY, new Set()).find(
  (o) => isSession(o) && !o.allDay && !o.done,
)
const othersClashing = () => ({
  load: fn(async () => ({
    calendars: [OTHER_CALENDAR],
    events: clashing ? [{ title: 'Созвон', s: clashing.s, e: clashing.e, calendar: OTHER_CALENDAR.key }] : [],
  })),
})

/**
 * A calendar hidden from the grid still takes its time: its event is not drawn, and the dialog of a session at the
 * same time names it among what is at the same time, as it does the busy calendar's time.
 */
export const AHiddenOtherCalendarStillTakesItsTime: Story = {
  beforeEach: storeHiddenOthers(JSON.stringify([OTHER_CALENDAR.key])),
  args: {
    abilities: { others: othersClashing() },
    url: urlAt({ week: ymd(fixtureWeek), view: 'week', event: clashing?.uid }),
  },
  play: async ({ args, canvasElement }) => {
    await waitFor(() => expect(args.abilities?.others?.load).toHaveBeenCalled())
    const dialog = await within(document.body).findByRole('dialog')
    await waitFor(() => expect(within(dialog).getByText(new RegExp(`${m.overlaps_with()} Созвон`))).toBeVisible())
    await expect(canvasElement.querySelector('[data-other]')).toBeNull()
  },
}

/** A session on Monday of this week, and the rest of the week holidays: a free slot for it goes to next week. */
const placingWeek = mondayOf(nowMinsk())
const openSession = fixturePlan.events.find((e) => isSession(e) && !e.done) ?? itemAt(fixturePlan.events)
const placedSession: PlanEvent = {
  ...openSession,
  uid: 'placed@learning-curve',
  start: toLocalString(placingWeek + 14 * HOUR),
  end: toLocalString(placingWeek + 15 * HOUR),
}
const weekAway: Plan = {
  ...fixturePlan,
  meta: { ...fixturePlan.meta, holidays: [0, 1, 2, 3, 4, 5, 6].map((day) => ymd(placingWeek + day * DAY)) },
  events: [placedSession],
}
/** A meeting of the other calendar where that slot would be: next Monday at the session's hour */
const meetingAt = placingWeek + 7 * DAY + 14 * HOUR
const othersAhead = () => ({
  load: fn(async (from: number, to: number) => ({
    calendars: [OTHER_CALENDAR],
    events: [{ title: 'Планёрка', s: meetingAt, e: meetingAt + HOUR, calendar: OTHER_CALENDAR.key }].filter(
      (o) => o.s < to && o.e > from,
    ),
  })),
})

/**
 * The placers look four weeks ahead whatever is on screen, and go around the other calendars there: with this week
 * shown, the free slot found next week is not on next week's meeting.
 */
export const TheFreeSlotGoesAroundOtherCalendarsAhead: Story = {
  beforeEach: storeHiddenOthers(null),
  args: {
    plan: { ...keepingIn(fn(async () => {})), view: { ...viewOf('owner', fixtureEdited), plan: weekAway } },
    abilities: { others: othersAhead() },
    url: urlAt({ week: ymd(placingWeek), view: 'week', event: placedSession.uid }),
  },
  play: async () => {
    const dialog = within(await within(document.body).findByRole('dialog'))
    await userEvent.click(dialog.getByRole('button', { name: m.free_slot_find() }))
    const found = m.free_slot_offer({ when: '' })
    await waitFor(() => expect(dialog.getByText((text) => text.startsWith(found))).toBeVisible())
    const onMeeting = m.free_slot_offer({ when: `${fmtDay(meetingAt)} ${hm(meetingAt)}–${hm(meetingAt + HOUR)}` })
    await expect(dialog.queryByText(onMeeting)).toBeNull()
  },
}

/** A session twenty days ahead, and holidays up to the last week of the four weeks its free slot looks through */
const farDay = startOfDay(nowMinsk()) + 20 * DAY
const farSession: PlanEvent = {
  ...openSession,
  uid: 'far@learning-curve',
  start: toLocalString(farDay + 14 * HOUR),
  end: toLocalString(farDay + 15 * HOUR),
}
const farPlan: Plan = {
  ...fixturePlan,
  meta: { ...fixturePlan.meta, holidays: Array.from({ length: 21 }, (_, i) => ymd(farDay + i * DAY)) },
  events: [farSession],
}
/** Where the slot goes when the person's calendars are not seen: a day of that last week */
const unaware = freeSlots(farPlan, {
  from: nowMinsk(),
  length: HOUR,
  preferHour: 14,
  except: { uid: farSession.uid, s: farDay + 14 * HOUR, e: farDay + 15 * HOUR, study: true },
  calendar: farSession.calendar,
}).inside
const takenDay = startOfDay(unaware?.s ?? farDay + 21 * DAY)
// The own calendar takes that day up to half past two, a connected calendar the rest of it.
const takenSplit = takenDay + 14 * HOUR + HOUR / 2
const touching = <T extends { s: number; e: number }>(items: T[], from: number, to: number) =>
  items.filter((o) => o.s < to && o.e > from)

/**
 * The free slot of a session weeks ahead looks four weeks on from it, and goes around both the own calendar and the
 * connected ones there, while this week is on screen: the day both take whole is not offered.
 */
export const TheFreeSlotOfASessionAheadGoesAroundEveryCalendar: Story = {
  beforeEach: storeHiddenOthers(null),
  args: {
    plan: { ...keepingIn(fn(async () => {})), view: { ...viewOf('owner', fixtureEdited), plan: farPlan } },
    abilities: {
      busy: {
        host: 'calendar.google.com',
        load: fn(async (from: number, to: number) =>
          touching([{ title: 'Смена', s: takenDay, e: takenSplit }], from, to),
        ),
      },
      others: {
        load: fn(async (from: number, to: number) => ({
          calendars: [OTHER_CALENDAR],
          events: touching(
            [{ title: 'Планёрка', s: takenSplit, e: takenDay + DAY + 6 * HOUR, calendar: OTHER_CALENDAR.key }],
            from,
            to,
          ),
        })),
      },
    },
    url: urlAt({ week: ymd(mondayOf(nowMinsk())), view: 'week', event: farSession.uid }),
  },
  play: async ({ args }) => {
    await expect(takenDay).toBeGreaterThanOrEqual(farDay + 21 * DAY)
    const reads = args.abilities?.others?.load
    await waitFor(() => expect(reads).toHaveBeenCalledWith(expect.any(Number), farDay + 29 * DAY))
    const dialog = within(await within(document.body).findByRole('dialog'))
    await userEvent.click(dialog.getByRole('button', { name: m.free_slot_find() }))
    const found = m.free_slot_offer({ when: '' })
    await waitFor(() => expect(dialog.getByText((text) => text.startsWith(found))).toBeVisible())
    await expect(dialog.queryByText((text) => text.startsWith(found) && text.includes(fmtDay(takenDay)))).toBeNull()
  },
}

const unlogged = fixturePlan.events.filter(doneWithoutTime).toSorted((a, b) => a.start.localeCompare(b.start))

/**
 * Done sessions without a time: a bar counts them and opens the list to fill them in. `fill` in the URL opens the
 * same list, as the dashboard's link does. A time saved takes its session off the count.
 */
export const FillTimes: Story = {
  args: { url: urlAt({ week: ymd(fixtureWeek), fill: true }) },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const [first] = unlogged
    const title = await body.findByText(m.log_fill_title({ count: unlogged.length }))
    const dialog = title.closest('dialog')
    if (!first || !dialog) throw new Error('No list of done sessions without a time')
    const [row] = within(dialog).getAllByRole('listitem')
    if (!row) throw new Error('The list has no rows')
    await waitFor(() => expect(row).toBeVisible())
    await userEvent.click(within(row).getByRole('button', { name: m.spent_as_planned() }))
    await userEvent.click(within(dialog).getByRole('button', { name: m.save() }))
    await expect(args.plan.change).toHaveBeenCalledWith({
      type: 'events.done',
      uids: [first.uid],
      done: true,
      actual: { [first.uid]: (parseLocal(first.end) - parseLocal(first.start)) / 60_000 },
    })
    await expect(args.url.onSearchChange).toHaveBeenCalledWith({ fill: undefined })
    // Alone it is a bar of its own, among others a part of the line they fold into.
    await waitFor(() =>
      expect(region(canvasElement, 'notices')).toHaveTextContent(m.unlogged_bar({ count: unlogged.length - 1 })),
    )
  },
}

const doneThisWeek = occurrences(fixturePlan, fixtureWeek, fixtureWeek + 7 * DAY, new Set()).find(
  (o) => isSession(o) && o.done,
)

/**
 * A done session made longer in the grid, here with Alt+Shift+↓: the page asks whether that is the time it took or a
 * new plan, and the time it took is the default.
 */
export const ResizeDoneAsks: Story = {
  play: async ({ args, canvasElement }) => {
    if (!doneThisWeek) throw new Error('No done session in the week')
    const block = canvasElement.querySelector<HTMLElement>(
      `[data-slot="${CSS.escape(`${doneThisWeek.title}@${doneThisWeek.s}`)}"]`,
    )
    if (!block) throw new Error('The done session is not in the grid')
    block.focus()
    await userEvent.keyboard('{Alt>}{Shift>}{ArrowDown}{/Shift}{/Alt}')
    await expect(args.plan.change).not.toHaveBeenCalled()
    const longer = (doneThisWeek.e - doneThisWeek.s) / 60_000 + 30
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(
      await body.findByRole('button', { name: m.resize_done_time({ time: fmtDuration(longer * 60_000) }) }),
    )
    await expect(args.plan.change).toHaveBeenCalledWith({
      type: 'event.patch',
      uid: doneThisWeek.uid,
      patch: { actual: longer },
    })
  },
}

const MINUTE = 60_000
/** Tuesday's session of the fixture week, stopped after 40 minutes with its goal not met and nothing booked */
const STOPPED = 'certs-013@learning-curve'
const stoppedPlan: Plan = {
  ...fixturePlan,
  events: fixturePlan.events.map((e) => (e.uid === STOPPED ? { ...e, actual: 40, unfinished: true } : e)),
}
const stoppedHost = (change: (change: PlanChange) => Promise<void>) => ({
  view: { ...viewOf('owner', fixtureEdited), plan: stoppedPlan },
  change,
  changeAll: fn(async () => {}),
  travel: fn(async () => 'stored' as const),
  ...historyCalls(),
})
const stoppedRoot = itemAt(stoppedPlan.events.filter((e) => e.uid === STOPPED))
const unfinishedRow = async (canvas: HTMLElement) => within(canvas).findByRole('region', { name: m.unfinished_row() })

/** A chip of the unfinished row opens its sitting, and the grid goes to the week it is in. */
export const UnfinishedOpensItsSitting: Story = {
  args: { plan: stoppedHost(fn(async () => {})), url: urlAt({ week: ymd(fixtureWeek - 7 * DAY) }) },
  play: async ({ args, canvasElement }) => {
    const row = await unfinishedRow(canvasElement)
    const chip = row.querySelector<HTMLElement>('[data-tip]')
    if (!chip) throw new Error('The row has no chip')
    await userEvent.click(chip)
    await expect(args.url.onSearchChange).toHaveBeenCalledWith({
      week: ymd(fixtureWeek),
      day: undefined,
      event: STOPPED,
    })
  },
}

/** With Next on screen the unfinished sessions are inside it, not a row above the calendar. */
export const UnfinishedInsideNext: Story = {
  globals: DESKTOP,
  args: { plan: stoppedHost(fn(async () => {})) },
  play: async ({ canvasElement }) => {
    const list = await unfinishedRow(canvasElement)
    await expect(canvasElement.querySelector('[data-panel="next"]')?.contains(list)).toBe(true)
    await expect(region(canvasElement, 'notices')?.contains(list)).toBe(false)
    await expect(within(list).queryByText(m.unfinished_row_hint())).toBeNull()
    const item = within(list).getAllByRole('listitem').at(0)
    await expect(item?.getBoundingClientRect().width).toBeGreaterThan(200)
  },
}

/** Wide with Next switched off: the row above the calendar is the only place left for them. */
export const UnfinishedRowWhenNextIsHidden: Story = {
  globals: DESKTOP,
  beforeEach: storePanels('["insights"]'),
  args: { plan: stoppedHost(fn(async () => {})), url: urlAt({ week: ymd(fixtureWeek), expanded: true }) },
  play: async ({ canvasElement }) => {
    const list = await unfinishedRow(canvasElement)
    await expect(region(canvasElement, 'notices')?.contains(list)).toBe(true)
    await expect(within(list).getByText(m.unfinished_row_hint())).toBeVisible()
  },
}

// Ten sessions today by the real clock, the page's own, four of them started and not finished.
const todayYmd = ymd(startOfDay(nowMinsk()))
const tenToday = fixturePlan.events.filter((e) => e.calendar === 'certs' && isSession(e) && !e.done).slice(0, 10)
const longDayPlan: Plan = {
  ...fixturePlan,
  events: fixturePlan.events.map((e) => {
    const i = tenToday.findIndex((it) => it.uid === e.uid)
    if (i === -1) return e
    const hour = String(8 + i).padStart(2, '0')
    const moved = { ...e, start: `${todayYmd}T${hour}:00`, end: `${todayYmd}T${hour}:50` }
    return i < 4 ? { ...moved, done: true, actual: 20, unfinished: true } : moved
  }),
}

/**
 * Three sessions of the fixture's day from 08:00, an hour apart, the first two done: with the session's links under
 * its goal (LOOP-prep-start) a fourth would not fit the column at 1024 × 768 without a scroll of its own.
 */
const threeDayPlan: Plan = {
  ...fixturePlan,
  events: fixturePlan.events.map((e) => {
    const i = tenToday.slice(0, 3).findIndex((it) => it.uid === e.uid)
    if (i === -1) return e
    const hour = String(8 + i).padStart(2, '0')
    const moved = { ...e, start: `${ymd(fixtureNow)}T${hour}:00`, end: `${ymd(fixtureNow)}T${hour}:50` }
    return i < 2 ? { ...moved, done: true, actual: 50 } : moved
  }),
}

/**
 * The day card keeps its day: on a laptop it takes its whole height, the session, its buttons and the day's rows,
 * without a scroll of its own, and Insights scrolls in what is left.
 */
export const TheDayCardKeepsItsDay: Story = {
  globals: { viewport: { value: 'laptop1024', isRotated: false } },
  beforeEach: () => clockAt(startOfDay(fixtureNow) + 9.5 * HOUR)(),
  args: {
    plan: { ...stoppedHost(fn(async () => {})), view: { ...viewOf('owner', fixtureEdited), plan: threeDayPlan } },
    url: urlAt({}),
  },
  play: async ({ canvasElement }) => {
    const next = canvasElement.querySelector<HTMLElement>('[data-panel="next"]')
    const insights = canvasElement.querySelector<HTMLElement>('[data-panel="insights"]')
    if (!next || !insights) throw new Error('a panel is missing')
    await waitFor(() => expect(next.getBoundingClientRect().height).toBeGreaterThan(0))
    await expect(next.scrollHeight).toBeLessThanOrEqual(next.clientHeight + 1)
    await expect(insights.getBoundingClientRect().top).toBeGreaterThan(next.getBoundingClientRect().bottom)
    await expect(insights.getBoundingClientRect().height).toBeGreaterThanOrEqual(127)
  },
}

/** A long day: Next takes the column less 8 rem and scrolls past it, Insights keeps that much. */
export const LongDayLeavesRoomForInsights: Story = {
  globals: DESKTOP,
  args: {
    plan: { ...stoppedHost(fn(async () => {})), view: { ...viewOf('owner', fixtureEdited), plan: longDayPlan } },
    url: urlAt({}),
  },
  play: async ({ canvasElement }) => {
    const next = canvasElement.querySelector<HTMLElement>('[data-panel="next"]')
    const insights = canvasElement.querySelector<HTMLElement>('[data-panel="insights"]')
    const body = region(canvasElement, 'body')
    await waitFor(() => expect(next?.scrollHeight).toBeGreaterThan(next?.clientHeight ?? 0))
    await expect(within(await unfinishedRow(canvasElement)).getAllByRole('listitem')).toHaveLength(4)
    await expect(next?.getBoundingClientRect().height).toBeGreaterThan((body?.getBoundingClientRect().height ?? 0) / 2)
    await expect(insights?.getBoundingClientRect().height).toBeGreaterThanOrEqual(127)
  },
}

/**
 * Continue now adds a sitting from now, linked to the session, and opens it on the focus page once the plan holds it:
 * its uid is the store's.
 */
export const UnfinishedContinueNow: Story = {
  args: { plan: stoppedHost(fn(async () => {})), abilities: { focus: fn() } },
  play: async ({ args, canvasElement }) => {
    const row = within(await unfinishedRow(canvasElement))
    await userEvent.click(row.getByRole('button', { name: m.sitting_continue_now() }))
    await expect(args.plan.change).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'session.continue', uid: STOPPED }),
    )
    await waitFor(() => expect(args.abilities?.focus).toHaveBeenCalledOnce())
    await expect(args.abilities?.focus).not.toHaveBeenCalledWith(STOPPED, true)
    await expect(args.abilities?.focus).toHaveBeenCalledWith(expect.any(String), true)
  },
}

/**
 * A change that was not stored is said above everything else that waits for an answer: the notices scroll past a
 * third of the page, and what failed must not be under that fold.
 */
export const AFailedSaveIsSaidFirst: Story = {
  globals: DESKTOP,
  args: {
    plan: stoppedHost(
      fn(async () => {
        throw new Error('No connection')
      }),
    ),
    abilities: { focus: fn() },
  },
  play: async ({ canvasElement }) => {
    const row = within(await unfinishedRow(canvasElement))
    await userEvent.click(row.getByRole('button', { name: m.sitting_continue_now() }))
    const notices = region(canvasElement, 'notices')
    const failed = await within(canvasElement).findByRole('alert')
    await expect(notices?.childElementCount).toBeGreaterThan(1)
    await expect(notices?.firstElementChild).toBe(failed)
  },
}

/** The first session of the fixture, on a Monday before the stand's clock */
const EARLY = 'certs-001@learning-curve'
const MISSED = 'sitting-missed@learning-curve'
const early = itemAt(fixturePlan.events.filter((e) => e.uid === EARLY))
/** That session stopped after 25 minutes, its rest booked the next evening and missed */
const missedPlan: Plan = {
  ...fixturePlan,
  events: [
    ...fixturePlan.events.map((e) => (e.uid === EARLY ? { ...e, done: true, actual: 25, unfinished: true } : e)),
    { ...early, uid: MISSED, start: '2026-11-24T18:00', end: '2026-11-24T18:35', done: false, from: EARLY },
  ],
}

const missedMoved = fn(async (_change: PlanChange) => {})

/**
 * With a sitting booked and missed, Continue now moves that sitting to now, keeping its length, and opens it on the
 * focus page asking it to start the stopwatch there.
 */
export const UnfinishedContinueNowMovesBooked: Story = {
  args: {
    plan: { ...stoppedHost(missedMoved), view: { ...viewOf('owner', fixtureEdited), plan: missedPlan } },
    abilities: { focus: fn() },
  },
  play: async ({ args, canvasElement }) => {
    const row = within(await unfinishedRow(canvasElement))
    await userEvent.click(row.getByRole('button', { name: m.sitting_continue_now() }))
    await waitFor(() => expect(args.abilities?.focus).toHaveBeenCalledWith(MISSED, true))
    const change = missedMoved.mock.lastCall?.[0]
    if (change?.type !== 'event.patch' || !change.patch) throw new Error('The booked sitting was not moved')
    await expect(change.uid).toBe(MISSED)
    const { start, end } = change.patch
    if (!start || !end) throw new Error('The move has no slot')
    await expect(parseLocal(start)).toBeGreaterThan(parseLocal('2026-11-24T18:35'))
    await expect(parseLocal(end) - parseLocal(start)).toBeLessThanOrEqual(35 * MINUTE)
  },
}

/**
 * Goal met closes the session as it is: the mark comes off its last sitting worked, and the row goes. A host without
 * a focus page has no Continue now.
 */
export const UnfinishedGoalMet: Story = {
  args: { plan: stoppedHost(fn(async () => {})) },
  play: async ({ args, canvasElement }) => {
    const row = within(await unfinishedRow(canvasElement))
    await expect(row.queryByRole('button', { name: m.sitting_continue_now() })).toBeNull()
    await userEvent.click(row.getByRole('button', { name: m.sitting_goal_met() }))
    await expect(args.plan.change).toHaveBeenCalledWith({
      type: 'event.patch',
      uid: STOPPED,
      patch: { unfinished: false },
    })
    await waitFor(() => expect(within(canvasElement).queryByRole('region', { name: m.unfinished_row() })).toBeNull())
  },
}

/** The dialog open on the page, once it shows a sitting that is the second of its session */
async function secondSittingDialog(): Promise<HTMLElement> {
  const dialog = await within(document.body).findByRole('dialog')
  await within(dialog).findByText(m.sitting_part({ index: 2, count: 2 }))
  return dialog
}

/**
 * Book the rest on a chip adds a sitting and opens its dialog once the plan holds it, so its slot can be changed:
 * the grid goes to the week it is in.
 */
export const UnfinishedBookOpensTheSitting: Story = {
  args: { plan: stoppedHost(fn(async () => {})) },
  play: async ({ args, canvasElement }) => {
    const row = within(await unfinishedRow(canvasElement))
    await userEvent.click(row.getByRole('button', { name: m.sitting_book_rest() }))
    await expect(args.plan.change).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'session.continue', uid: STOPPED }),
    )
    const dialog = await secondSittingDialog()
    await expect(within(dialog).getByRole('heading', { level: 2 })).toHaveTextContent(stoppedRoot.title)
  },
}

/** Book the rest in the dialog of the session goes on to the dialog of the sitting it adds. */
export const DialogBookOpensTheSitting: Story = {
  args: { plan: stoppedHost(fn(async () => {})), url: urlAt({ week: ymd(fixtureWeek), event: STOPPED }) },
  play: async ({ args }) => {
    const first = await within(document.body).findByRole('dialog')
    await userEvent.click(await within(first).findByRole('button', { name: m.sitting_book_rest() }))
    await expect(args.plan.change).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'session.continue', uid: STOPPED }),
    )
    const dialog = await secondSittingDialog()
    await expect(within(dialog).getByRole('heading', { level: 2 })).toHaveTextContent(stoppedRoot.title)
  },
}

/** Six study sessions of another course, logged at twice their plan, in a calendar hidden from the list */
const hiddenPace = new Set(
  fixturePlan.events
    .filter((e) => e.calendar === 'hfllm' && e.kind === 'study')
    .slice(0, 6)
    .map((e) => e.uid),
)
const pacedPlan: Plan = {
  ...stoppedPlan,
  calendars: stoppedPlan.calendars.map((c) => (c.id === 'hfllm' ? { ...c, hidden: true } : c)),
  events: stoppedPlan.events.map((e) =>
    hiddenPace.has(e.uid) ? { ...e, done: true, actual: 2 * ((parseLocal(e.end) - parseLocal(e.start)) / MINUTE) } : e,
  ),
}
const pacedBooked = fn(async (_change: PlanChange) => {})

/**
 * The rest is sized by the pace of the whole plan, as the dialog and Focus size it: a calendar hidden from the list
 * still has logged sessions to count. Its sessions of the same kind took twice their plan, so the 40 minutes done of
 * a 60-minute session leave 80.
 */
export const UnfinishedRestPacedOnTheWholePlan: Story = {
  args: { plan: { ...stoppedHost(pacedBooked), view: { ...viewOf('owner', fixtureEdited), plan: pacedPlan } } },
  play: async ({ canvasElement }) => {
    const row = within(await unfinishedRow(canvasElement))
    await userEvent.click(row.getByRole('button', { name: m.sitting_book_rest() }))
    await waitFor(() => expect(pacedBooked).toHaveBeenCalledOnce())
    const [change] = pacedBooked.mock.calls[0] ?? []
    if (change?.type !== 'session.continue') throw new Error('The rest was not booked')
    await expect((parseLocal(change.end) - parseLocal(change.start)) / MINUTE).toBe(80)
  },
}

const pacedDropped = fn(async (_change: PlanChange) => {})

/** The rest a chip carries to the grid is sized the same way. */
export const UnfinishedDropPacedOnTheWholePlan: Story = {
  args: { plan: { ...stoppedHost(pacedDropped), view: { ...viewOf('owner', fixtureEdited), plan: pacedPlan } } },
  play: async ({ canvasElement }) => {
    const row = await unfinishedRow(canvasElement)
    const chip = row.querySelector<HTMLElement>('[draggable="true"]')
    const column = canvasElement.querySelector<HTMLElement>(`[data-day="${ymd(fixtureWeek + 2 * DAY)}"]`)
    if (!chip || !column) throw new Error('No chip to carry or no Wednesday to drop it on')
    const clientY = column.getBoundingClientRect().y + 120
    await fireEvent.dragStart(chip, { dataTransfer: new DataTransfer() })
    await fireEvent.dragOver(column, { clientY, dataTransfer: new DataTransfer() })
    await fireEvent.drop(column, { clientY, dataTransfer: new DataTransfer() })
    const [change] = pacedDropped.mock.calls[0] ?? []
    if (change?.type !== 'session.continue') throw new Error('The drop did not book the rest')
    await expect((parseLocal(change.end) - parseLocal(change.start)) / MINUTE).toBe(80)
  },
}

const restDropped = fn(async (_change: PlanChange) => {})

/** A chip with nothing booked dragged onto the grid books the rest where it is let go, as long as the rest. */
export const UnfinishedDroppedOnTheGrid: Story = {
  args: { plan: stoppedHost(restDropped) },
  play: async ({ canvasElement }) => {
    const row = await unfinishedRow(canvasElement)
    const chip = row.querySelector<HTMLElement>('[draggable="true"]')
    const wednesday = ymd(fixtureWeek + 2 * DAY)
    const column = canvasElement.querySelector<HTMLElement>(`[data-day="${wednesday}"]`)
    if (!chip || !column) throw new Error('No chip to carry or no Wednesday to drop it on')
    const clientY = column.getBoundingClientRect().y + 120
    await fireEvent.dragStart(chip, { dataTransfer: new DataTransfer() })
    await fireEvent.dragOver(column, { clientY, dataTransfer: new DataTransfer() })
    await fireEvent.drop(column, { clientY, dataTransfer: new DataTransfer() })
    await expect(restDropped).toHaveBeenCalledOnce()
    const [change] = restDropped.mock.calls[0] ?? []
    if (change?.type !== 'session.continue') throw new Error('The drop did not book the rest')
    const group = groupOf(stoppedPlan, STOPPED)
    const rest = group && restMinutes(group, restRatio(stoppedPlan, nowMinsk(), group))
    await expect(change.uid).toBe(STOPPED)
    await expect(change.start.slice(0, 10)).toBe(wednesday)
    await expect((parseLocal(change.end) - parseLocal(change.start)) / MINUTE).toBe(rest)
  },
}

// The windows of a week are the ones still ahead by the page's own clock, so the story's week is the next one.
const aheadWeek = mondayOf(nowMinsk()) + 7 * DAY
const aheadDay = (days: number) => ymd(aheadWeek + days * DAY)
const HELD = fixturePlan.events.find((e) => e.calendar === 'certs' && isSession(e) && !e.done)?.uid ?? ''
const windowsPlan: Plan = {
  ...fixturePlan,
  meta: {
    ...fixturePlan.meta,
    days: [],
    holidays: [],
    studyTime: [
      { day: 1, from: '09:00', to: '10:30' },
      { day: 3, from: '13:00', to: '14:00' },
      { day: 3, from: '23:00', to: '01:00' },
      { day: 4, from: '13:00', to: '13:30' },
    ],
  },
  events: fixturePlan.events
    .filter((e) => e.uid === HELD)
    .map((e) => ({ ...e, start: `${aheadDay(0)}T10:00`, end: `${aheadDay(0)}T11:00` })),
}
const middle = (element: Element) => {
  const box = element.getBoundingClientRect()
  return { clientX: box.x + box.width / 2, clientY: box.y + box.height / 2, button: 0, pointerId: 1 }
}
const windowMoved = fn(async (_change: PlanChange) => {})

/**
 * The study time still free this week stands under its hours, and lies over the side column while a session is held.
 * Held over a window, the session is drawn in it and goes there when it is let go; one it does not fit is dimmed, and a drop there or between two windows moves nothing.
 */
export const ASessionIsDroppedOnAFreeWindow: Story = {
  globals: DESKTOP,
  beforeEach: () => {
    windowMoved.mockClear()
  },
  args: {
    plan: {
      view: { ...viewOf('owner', []), plan: windowsPlan },
      change: windowMoved,
      changeAll: fn(async () => {}),
      travel: fn(async () => 'stored' as const),
      ...historyCalls(),
    },
    url: urlAt({ week: aheadDay(0) }),
  },
  play: async ({ canvasElement }) => {
    const list = await within(canvasElement).findByRole('region', { name: m.windows_title() })
    // While a session is held the windows lie over the side column, whatever it shows.
    const chip = (time: string) => {
      const shown = canvasElement.querySelector<HTMLElement>('.lc-tray') ?? list
      const found = [...shown.querySelectorAll<HTMLElement>('[data-window]')].find((w) => w.textContent === time)
      if (!found) throw new Error(`No window at ${time}`)
      return found
    }
    // The held session has the half hour from 10:00 of Monday's window.
    await expect([...list.querySelectorAll('[data-window]')].map((w) => w.textContent)).toEqual([
      '09:00–10:00',
      '13:00–14:00',
      '23:00–01:00',
      '13:00–13:30',
    ])
    const card = () => {
      const found = canvasElement.querySelector<HTMLElement>(`[data-key^="${HELD}"]`)
      if (!found) throw new Error('No session to hold')
      return found
    }
    const holdOver = async (time: string) => {
      const from = middle(card())
      await fireEvent.pointerDown(card(), { ...from, pointerType: 'mouse' })
      await fireEvent.pointerMove(window, { ...from, clientY: from.clientY + 20 })
      await waitFor(() => expect(chip('13:00–13:30')).toHaveAttribute('data-unfit'))
      await fireEvent.pointerMove(window, middle(chip(time)))
    }

    await holdOver('13:00–13:30')
    await fireEvent.pointerUp(window, middle(chip('13:00–13:30')))
    await expect(windowMoved).not.toHaveBeenCalled()
    await waitFor(() => expect(canvasElement.querySelector('.lc-tray')).toBeNull())

    await holdOver('23:00–01:00')
    await waitFor(() => expect(chip('23:00–01:00')).toHaveAttribute('data-aimed'))
    const night = canvasElement.querySelector(`[data-column][data-day="${aheadDay(2)}"]`)
    await waitFor(() => expect(night?.querySelector('[data-carried]')).toHaveTextContent('23:00–00:00'))
    await fireEvent.pointerUp(window, middle(chip('23:00–01:00')))
    await waitFor(() => expect(windowMoved).toHaveBeenCalledOnce())
    await expect(windowMoved).toHaveBeenCalledWith({
      type: 'event.patch',
      uid: HELD,
      patch: { start: `${aheadDay(2)}T23:00`, end: `${aheadDay(3)}T00:00` },
    })
    // Its old window is whole again, and the new one is what the session leaves.
    // What is left of the night is named by the day it falls on.
    await waitFor(() =>
      expect(chip('00:00–01:00')).toHaveAccessibleName(
        m.windows_new({ day: fmtDay(aheadWeek + 3 * DAY), time: '00:00–01:00' }),
      ),
    )
    await expect(chip('09:00–10:30')).toBeVisible()

    await userEvent.click(chip('13:00–14:00'))
    const draft = await waitFor(() => {
      const found = canvasElement.querySelector(`[data-day="${aheadDay(2)}"] [data-draft]`)
      if (!found) throw new Error('No new event in the window')
      return found
    })
    await expect(draft).toHaveTextContent('13:00–14:00')
  },
}

const restInWindow = fn(async (_change: PlanChange) => {})

/** The rest of a session, carried from its chip by the browser's own drag, goes to the window it is dropped on. */
export const TheRestIsDroppedOnAFreeWindow: Story = {
  globals: DESKTOP,
  args: { plan: stoppedHost(restInWindow), url: urlAt({ week: aheadDay(0) }) },
  play: async ({ canvasElement }) => {
    const row = await unfinishedRow(canvasElement)
    const chip = row.querySelector<HTMLElement>('[draggable="true"]')
    const list = await within(canvasElement).findByRole('region', { name: m.windows_title() })
    if (!chip) throw new Error('No chip to carry')
    await fireEvent.dragStart(chip, { dataTransfer: new DataTransfer() })
    const target = await waitFor(() => {
      const found = list.querySelector<HTMLElement>('button[data-window]:not([data-unfit])')
      if (!found) throw new Error('No window takes it')
      return found
    })
    const day = ymd(startOfDay(Number(target.dataset.window)))
    await fireEvent.dragOver(target, { dataTransfer: new DataTransfer() })
    await waitFor(() => expect(target).toHaveAttribute('data-aimed'))
    await fireEvent.drop(target, { dataTransfer: new DataTransfer() })
    await waitFor(() => expect(restInWindow).toHaveBeenCalledOnce())
    const [change] = restInWindow.mock.calls[0] ?? []
    if (change?.type !== 'session.continue') throw new Error('The drop did not book the rest')
    await expect(change.start.slice(0, 10)).toBe(day)
  },
}

/**
 * After a change the bar that offers to take it back floats for a moment; the toolbar's Undo names the same change
 * in its hint, so nothing is lost when the bar has gone.
 */
export const UndoNamesTheChange: Story = {
  globals: DESKTOP,
  args: { plan: stoppedHost(fn(async () => {})), abilities: { focus: fn() } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const undo = canvas.getByRole('group', { name: m.history() })
    await expect(within(undo).getByRole('button', { name: m.undo() })).toHaveAttribute('data-tip', m.undo())
    const row = within(await unfinishedRow(canvasElement))
    await userEvent.click(row.getByRole('button', { name: m.sitting_continue_now() }))
    const bar = await waitFor(() => {
      const found = canvas.getAllByRole('status').find((el) => el.hasAttribute('data-undo-label'))
      if (!found) throw new Error('no undo bar')
      return found
    })
    // The words alone are read: none of the bar's buttons is in its live region.
    await expect(within(bar).queryAllByRole('button')).toEqual([])
    await expect(bar.closest('div') && getComputedStyle(bar.closest('div') ?? bar).position).toBe('fixed')
    const label = bar.textContent
    await expect(label).not.toBe('')
    await expect(within(undo).getByRole('button', { name: m.undo() })).toHaveAttribute(
      'data-tip',
      m.undo_named({ change: label }),
    )
  },
}

const top = (el: HTMLElement) => el.getBoundingClientRect().top
const row = (root: HTMLElement, name: string) => root.querySelector<HTMLElement>(`[data-row="${name}"]`)

/**
 * 24 hours is remembered per browser: the planner opens with it on though the URL does not ask, and switching it
 * off forgets it.
 */
export const FullDayRemembered: Story = {
  globals: DESKTOP,
  beforeEach: () => {
    localStorage.setItem(FULL_DAY_KEY, 'on')
    return () => localStorage.removeItem(FULL_DAY_KEY)
  },
  play: async ({ args, canvasElement }) => {
    const controls = row(canvasElement, 'controls')
    if (!controls) throw new Error('the controls are missing')
    const bar = within(controls)
    await userEvent.click(bar.getByRole('button', { name: m.calendar_display() }))
    const menu = within(await bar.findByRole('menu', { name: m.calendar_display() }))
    const item = await menu.findByRole('menuitemcheckbox', { name: new RegExp(m.full_day()) })
    await waitFor(() => expect(item).toHaveAttribute('aria-checked', 'true'))
    await userEvent.click(item)
    await expect(args.url.onSearchChange).toHaveBeenCalledWith({ fullDay: undefined })
    await expect(localStorage.getItem(FULL_DAY_KEY)).toBeNull()
  },
}

/**
 * Everything that drives the calendar is one bar that touches it: the view, the period, the calendars, and the work week,
 * the whole day and the zoom in its display menu. The calendars have no row of their own, and what waits for an answer is above the bar. The bar keeps to two lines.
 */
export const OneBarOnTheGrid: Story = {
  globals: DESKTOP,
  play: async ({ canvasElement }) => {
    const controls = row(canvasElement, 'controls')
    const filters = row(canvasElement, 'filters')
    const notices = region(canvasElement, 'notices')
    const body = region(canvasElement, 'body')
    if (!controls || !filters || !notices || !body) throw new Error('a part of the page is missing')
    const bar = within(controls)
    await expect(bar.getByRole('button', { name: m.view_week() })).toHaveAttribute('aria-pressed', 'true')
    await expect(bar.getByRole('button', { name: m.go_today() })).toBeVisible()
    await expect(controls.getBoundingClientRect().height).toBeLessThanOrEqual(96)
    await userEvent.click(bar.getByRole('button', { name: m.calendar_display() }))
    const menu = within(await bar.findByRole('menu', { name: m.calendar_display() }))
    await waitFor(() => expect(menu.getByRole('menuitemcheckbox', { name: new RegExp(m.work_week()) })).toBeVisible())
    await expect(menu.getByRole('menuitemcheckbox', { name: new RegExp(m.full_day()) })).toBeVisible()
    await userEvent.keyboard('{Escape}')
    await expect(top(notices)).toBeLessThanOrEqual(top(controls))
    await expect(controls.contains(filters)).toBe(true)
    // What is looked at comes first: the view, the period and the calendars stand over the actions or before them.
    const event = bar.getByRole('button', { name: m.event() }).getBoundingClientRect()
    const line = filters.getBoundingClientRect()
    await expect(line.top < event.top || line.right <= event.left).toBe(true)
    await expect(top(body) - controls.getBoundingClientRect().bottom).toBeLessThanOrEqual(16)
    // One line of calendars, however many there are: it scrolls sideways instead of pushing the calendar down.
    await expect(line.height).toBeLessThanOrEqual(48)
    await expect(within(filters).getByRole('button', { name: m.calendars() })).toBeVisible()
  },
}

/**
 * The page reads the real clock. A story whose notices depend on the day sets it to a wall-clock time in Minsk, so
 * last week and the overdue sessions are the fixture's whatever day the stand runs on.
 */
const clockAt = (minsk: number) => () => {
  // Not a spy: the test runner reads Date.now to stamp each call a spy records.
  const real = Date.now.bind(Date)
  const offset = minsk - toMinsk(real())
  Date.now = () => real() + offset
  return () => {
    Date.now = real
  }
}
/** A fortnight past the fixture's now: sessions stand overdue and last week has its result. */
const FORTNIGHT_ON = fixtureNow + 13 * DAY

/** In help mode the attention row explains what waits and what the results are, beside its one line. */
export const TheAttentionRowExplainsItself: Story = {
  globals: DESKTOP,
  parameters: { help: true },
  beforeEach: clockAt(FORTNIGHT_ON),
  play: async ({ canvasElement }) => {
    const notices = region(canvasElement, 'notices')
    if (!notices) throw new Error('no notices')
    await expect(await within(notices).findByRole('button', { name: m.help_attention_title() })).toBeVisible()
    await expect(within(notices).getByRole('button', { name: m.help_results_title() })).toBeVisible()
  },
}

/**
 * A fortnight missed: the notices carry one calm card in place of the overdue bar, with no count and no red; its
 * button shows the new plan beside the grid, **Изменить** opens the compared options, and **Применить** stores it as
 * one change.
 */
export const StartAgainShowsTheNewPlanFirst: Story = {
  globals: DESKTOP,
  beforeEach: clockAt(FORTNIGHT_ON),
  play: async ({ canvasElement, args }) => {
    const notices = region(canvasElement, 'notices')
    if (!notices) throw new Error('no notices')
    await userEvent.click(await within(notices).findByRole('button', { expanded: false }))
    const card = notices.querySelector<HTMLElement>('[data-way-back]')
    if (!card) throw new Error('no card')
    await expect(within(notices).queryByRole('button', { name: new RegExp(m.overdue_mark()) })).toBeNull()
    await expect(elementsPainting(card, ['var(--today)', 'var(--today-ink)'])).toEqual([])
    await userEvent.click(within(card).getByRole('button', { name: m.start_again_go() }))
    const side = await waitFor(() => {
      const found = canvasElement.querySelector<HTMLElement>('[data-preview="panel"]')
      if (!found) throw new Error('no preview')
      return found
    })
    await expect(args.plan.changeAll).not.toHaveBeenCalled()
    await userEvent.click(within(side).getByRole('button', { name: m.preview_edit() }))
    const options = await within(canvasElement.ownerDocument.body).findByRole('dialog')
    await waitFor(() => expect(within(options).getByRole('radiogroup')).toBeVisible())
    await userEvent.click(within(options).getByRole('button', { name: m.cancel() }))
    await userEvent.click(within(notices).getByRole('button', { name: m.start_again_go() }))
    const again = await waitFor(() => {
      const found = canvasElement.querySelector<HTMLElement>('[data-preview="panel"]')
      if (!found) throw new Error('no preview')
      return found
    })
    await userEvent.click(within(again).getByRole('button', { name: m.reschedule_apply() }))
    await waitFor(() => expect(args.plan.changeAll).toHaveBeenCalledTimes(1))
  },
}

/** Today links here with `?startAgain`: on a phone the new plan is shown at once, in the sheet, and the link is spent. */
export const StartAgainOpensFromTodayOnAPhone: Story = {
  globals: PHONE,
  beforeEach: clockAt(FORTNIGHT_ON),
  args: { url: urlAt({ week: ymd(fixtureWeek), startAgain: true }) },
  play: async ({ canvasElement, args }) => {
    const sheet = await waitFor(() => {
      const found = canvasElement.querySelector<HTMLElement>('[data-preview="sheet"]')
      if (!found) throw new Error('no sheet')
      return found
    })
    await expect(sheet).toBeVisible()
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth)
    await waitFor(() => expect(args.url.onSearchChange).toHaveBeenCalledWith({ startAgain: undefined }))
  },
}

/** The box a finger can press: the element's own, or the larger hit area a `hit-44` grows around it. */
function hitArea(el: HTMLElement) {
  const box = el.getBoundingClientRect()
  const after = getComputedStyle(el, '::after')
  const grown = after.content !== 'none' && after.position === 'absolute'
  return {
    width: Math.max(box.width, grown ? Number.parseFloat(after.width) : 0),
    height: Math.max(box.height, grown ? Number.parseFloat(after.height) : 0),
  }
}

/**
 * On a phone every control of the attention row takes a finger: its line, and once opened each bar's links and ✕,
 * whose hit area grows to 44 × 44 px around them without moving the text.
 */
export const TheAttentionRowTakesAFinger: Story = {
  globals: PHONE_375,
  beforeEach: clockAt(FORTNIGHT_ON),
  play: async ({ canvasElement }) => {
    const notices = region(canvasElement, 'notices')
    if (!notices) throw new Error('no notices')
    const line = await within(notices).findByRole('button', { expanded: false })
    await userEvent.click(line)
    const open = notices.querySelector<HTMLElement>('[data-attention-open]')
    if (!open) throw new Error('the row did not open')
    const small = [line, ...open.querySelectorAll<HTMLElement>('button')]
      .filter((el) => el.getClientRects().length)
      .map((el) => ({ el, ...hitArea(el) }))
      .filter(({ width, height }) => width < 43.5 || height < 43.5)
      .map(({ el, width, height }) => `${el.getAttribute('aria-label') ?? el.textContent}: ${width}×${height}`)
    await expect(small).toEqual([])
  },
}

/**
 * Everything that waits, warns or reports takes one line until it is opened: Ждут ответа counts the asks and the
 * warnings, the results stand at its end and are not counted. Opened, the results come after what waits, and the
 * chips of the missed sessions show only then.
 */
export const NoticesFoldIntoOneLine: Story = {
  globals: DESKTOP,
  beforeEach: clockAt(FORTNIGHT_ON),
  play: async ({ canvasElement }) => {
    const notices = region(canvasElement, 'notices')
    if (!notices) throw new Error('no notices')
    const fold = await within(notices).findByRole('button', { expanded: false })
    await expect(fold).toHaveTextContent(m.unlogged_bar({ count: unlogged.length }))
    await expect(fold).toHaveTextContent(m.attention_results({ count: 2 }))
    await expect(within(notices).queryByRole('button', { name: m.unlogged_fill() })).toBeNull()
    await expect(within(notices).queryByRole('region', { name: m.results_label() })).toBeNull()
    await expect(notices.querySelector('[data-start-again]')).toBeNull()
    await expect(fold.getBoundingClientRect().height).toBeLessThanOrEqual(44)
    await userEvent.click(fold)
    await expect(fold).toHaveAttribute('aria-expanded', 'true')
    const fill = within(notices).getByRole('button', { name: m.unlogged_fill() })
    await expect(fill).toBeVisible()
    const results = within(notices).getByRole('region', { name: m.results_label() })
    await expect(within(results).getByRole('button', { name: m.week_result_review() })).toBeVisible()
    await expect(fill.compareDocumentPosition(results) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    await expect(within(notices).getByRole('button', { name: m.start_again_go() })).toBeVisible()
    const below = notices.nextElementSibling
    if (below)
      await expect(notices.getBoundingClientRect().bottom).toBeLessThanOrEqual(below.getBoundingClientRect().top + 1)
    await expect(notices).toHaveClass('lc-scroll-fade')
  },
}

/**
 * One tick, one message: the overdue warning is not a live region, so its count changes silently and its buttons are
 * never read with it; the Undo bar says the step, and the day card's close is said in that message, not its own.
 */
export const OneMessagePerTick: Story = {
  globals: DESKTOP,
  beforeEach: clockAt(FORTNIGHT_ON),
  play: async ({ canvasElement }) => {
    const notices = region(canvasElement, 'notices')
    if (!notices) throw new Error('no notices')
    await userEvent.click(await within(notices).findByRole('button', { expanded: false }))
    const mark = within(notices).getByRole('button', { name: m.start_again_mark() })
    await expect(mark.closest('[role="status"]')).toBeNull()
    for (const live of within(notices).queryAllByRole('status'))
      await expect(within(live).queryAllByRole('button')).toEqual([])
    for (const close of canvasElement.querySelectorAll('[data-close-status]')) await expect(close).toBeEmptyDOMElement()
  },
}

/**
 * In the narrowest window with a side column the calendar keeps its room whatever waits: the plan's name with the
 * runway beside it, one line of what waits, a bar of two lines, and the week under them, with six hours and more in
 * sight under the app's bar.
 */
export const TheCalendarKeepsItsRoom: Story = {
  globals: { viewport: { value: 'laptop1024', isRotated: false } },
  beforeEach: clockAt(FORTNIGHT_ON),
  play: async ({ canvasElement }) => {
    const heading = region(canvasElement, 'heading')
    const body = region(canvasElement, 'body')
    if (!heading || !body) throw new Error('a part of the page is missing')
    await within(region(canvasElement, 'notices') ?? canvasElement).findByRole('button', { expanded: false })
    const runway = within(heading).getByRole('region', { name: /./ })
    await expect(Math.abs(top(runway) - top(heading))).toBeLessThanOrEqual(12)
    const page = heading.parentElement
    if (!page) throw new Error('no page')
    await expect(top(body) - top(page)).toBeLessThanOrEqual(240)
    // The app's bar takes 52 px above the page; an hour of the grid is 56 px.
    const sightHours = (window.innerHeight - 52 - top(body) - 60) / 56
    await expect(sightHours).toBeGreaterThanOrEqual(6)
  },
}

/**
 * Progress links to Settings with `?open=settings`. Closing it takes the parameter off, as Catch-up does, so a reload
 * or a step back does not open it again.
 */
export const SettingsFromALinkClosesForGood: Story = {
  args: { url: urlAt({ week: ymd(fixtureWeek), open: 'settings' }) },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const dialog = await body.findByRole('dialog', { name: m.settings() })
    await userEvent.click(within(dialog).getByRole('button', { name: m.close() }))
    await waitFor(() => expect(body.queryByRole('dialog', { name: m.settings() })).toBeNull())
    await expect(args.url.onSearchChange).toHaveBeenCalledWith({ open: undefined })
  },
}

const SEEN_WEEKS = 'learning-curve:week-results-seen'

/** Closing last week's result means seen: it stays closed in this browser, and Ждут ответа is as it was. */
export const WeekResultClosedAsSeen: Story = {
  globals: DESKTOP,
  beforeEach: () => {
    const restore = clockAt(FORTNIGHT_ON)()
    localStorage.removeItem(SEEN_WEEKS)
    return () => {
      restore()
      localStorage.removeItem(SEEN_WEEKS)
    }
  },
  play: async ({ canvasElement }) => {
    const notices = region(canvasElement, 'notices')
    if (!notices) throw new Error('no notices')
    await userEvent.click(await within(notices).findByRole('button', { expanded: false }))
    const results = await within(notices).findByRole('region', { name: m.results_label() })
    await userEvent.click(within(results).getByRole('button', { name: m.week_result_seen() }))
    await expect(within(notices).queryByRole('button', { name: m.week_result_review() })).toBeNull()
    await expect(localStorage.getItem(SEEN_WEEKS)).toBe(JSON.stringify([ymd(mondayOf(FORTNIGHT_ON) - 7 * DAY)]))
  },
}

/** A step in time says which way it goes, so the host can slide the calendar that way. */
export const PeriodChangeNamesItsDirection: Story = {
  globals: DESKTOP,
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: m.next_period() }))
    await expect(args.url.onSearchChange).toHaveBeenLastCalledWith(
      { week: ymd(fixtureWeek + 7 * DAY), day: undefined },
      { slide: 'forward', axis: 'x' },
    )
    await userEvent.click(canvas.getByRole('button', { name: m.previous_period() }))
    await expect(args.url.onSearchChange).toHaveBeenLastCalledWith(
      { week: ymd(fixtureWeek), day: undefined },
      { slide: 'back', axis: 'x' },
    )
  },
}

/** The title opens a month on the week shown; a day picked in it takes the calendar to its week. */
export const TitleJumpsToADate: Story = {
  globals: DESKTOP,
  play: async ({ args, canvasElement }) => {
    const controls = row(canvasElement, 'controls')
    if (!controls) throw new Error('no toolbar')
    await userEvent.click(within(within(controls).getByRole('heading', { level: 2 })).getByRole('button'))
    const month = await within(document.body).findByRole('dialog', { name: m.jump_to_date() })
    await userEvent.click(within(month).getByRole('button', { name: m.date_next_month() }))
    await userEvent.click(within(within(month).getByRole('grid')).getByText('11'))
    const target = startOfMonth(startOfMonth(fixtureWeek) + 40 * DAY) + 10 * DAY
    await expect(args.url.onSearchChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ week: ymd(mondayOf(target)) }),
      expect.anything(),
    )
    await waitFor(() => expect(within(document.body).queryByRole('dialog', { name: m.jump_to_date() })).toBeNull())
  },
}

/**
 * A new event switched to All day is drawn in the all-day row, and its dialog follows it there instead of going back
 * to the middle of the window.
 */
export const AllDayDraftKeepsItsDialogBeside: Story = {
  globals: DESKTOP,
  play: async () => {
    await userEvent.keyboard('n')
    const dlg = await within(document.body).findByRole('dialog')
    await waitFor(() => expect(document.querySelector('[data-draft]')).not.toBeNull())
    await userEvent.click(within(dlg).getByRole('switch', { name: m.field_all_day() }))
    await waitFor(() => expect(document.querySelector('[data-draft]')?.closest('[data-column]')).toBeNull())
    const draft = document.querySelector('[data-draft]')
    await expect(draft).toHaveTextContent(m.new_event())
    // Beside its element the dialog is placed by hand; in the middle of the window its margin centers it.
    await waitFor(() => expect(dlg.style.margin).toBe('0px'))
    const box = dlg.getBoundingClientRect()
    const chip = draft?.getBoundingClientRect()
    await expect(box.left >= (chip?.right ?? 0) || box.right <= (chip?.left ?? 0)).toBe(true)
  },
}

/** The month's weeks are stacked, so its step slides up and down. */
export const MonthStepSlidesVertically: Story = {
  globals: DESKTOP,
  args: { url: urlAt({ week: ymd(fixtureWeek), view: 'month' }) },
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: m.next_period() }))
    await expect(args.url.onSearchChange).toHaveBeenLastCalledWith(expect.anything(), { slide: 'forward', axis: 'y' })
  },
}

const stoppedStart = parseLocal(itemAt(fixturePlan.events.filter((e) => e.uid === STOPPED)).start)

/** An event sent from its card to a day that is not on screen takes the calendar there; the card stays open. */
export const CardMoveTakesTheWeekAlong: Story = {
  globals: DESKTOP,
  args: { url: urlAt({ week: ymd(mondayOf(stoppedStart)), event: STOPPED }) },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const target = mondayOf(stoppedStart) + 9 * DAY
    await typeDateTime(await findDateTimeField(document.body, m.field_date()), ymd(target))
    await userEvent.click(body.getByRole('button', { name: m.move_to() }))
    await expect(args.url.onSearchChange).toHaveBeenCalledWith(
      { week: ymd(mondayOf(target)), day: undefined },
      { slide: 'forward', axis: 'x' },
    )
    await expect(body.getByRole('dialog')).toBeVisible()
  },
}

/** A move inside the week on screen leaves the calendar where it is. */
export const CardMoveInsideTheWeekStays: Story = {
  globals: DESKTOP,
  args: { url: urlAt({ week: ymd(mondayOf(stoppedStart)), event: STOPPED }) },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const other = startOfDay(stoppedStart) === mondayOf(stoppedStart) ? stoppedStart + DAY : stoppedStart - DAY
    await typeDateTime(await findDateTimeField(document.body, m.field_date()), ymd(other))
    await userEvent.click(body.getByRole('button', { name: m.move_to() }))
    await expect(args.url.onSearchChange).not.toHaveBeenCalledWith(expect.anything(), expect.anything())
  },
}

const awayPlan: Plan = {
  ...fixturePlan,
  events: [
    ...fixturePlan.events,
    {
      uid: 'away@learning-curve',
      calendar: itemAt(fixturePlan.calendars).id,
      title: 'Отпуск',
      start: '2026-11-26T00:00',
      end: '2026-12-03T00:00',
      description: '',
      kind: 'personal',
      availability: 'busy',
      allDay: true,
    },
  ],
}

/** Days away that began last week are still on this week's days, and on a single day of them. */
export const AnEventFromLastWeekIsStillShown: Story = {
  args: {
    plan: {
      view: { ...viewOf('owner', fixtureEdited), plan: awayPlan },
      change: fn(async () => {}),
      changeAll: fn(async () => {}),
      travel: fn(async () => 'stored' as const),
      ...historyCalls(),
    },
  },
  play: async ({ canvasElement }) => {
    const days = () =>
      [...canvasElement.querySelectorAll<HTMLElement>('[data-day]:not([data-column])')]
        .filter((cell) => cell.textContent.includes('Отпуск'))
        .map((cell) => cell.dataset.day)
    await waitFor(() => expect(days()).toEqual(['2026-11-30', '2026-12-01', '2026-12-02']))
  },
}

// The fixture plan keeps Christmas off, and a day that is off already is not asked about, so the clock is the fixture's.
const sickMorning = startOfDay(fixtureNow) + 9 * HOUR
const yesterday = ymd(fixtureNow - DAY)

/**
 * The day after a sick leave ended, the page asks whether it goes on: with no open session today, one press adds today
 * to the same entry.
 */
export const AsksAboutASickLeaveThatEnded: Story = {
  beforeEach: clockAt(sickMorning),
  args: {
    plan: {
      view: {
        ...viewOf('owner', []),
        // Through `planWithDay`, as the plan is read: the leave's days are in `holidays` too, so yesterday's sessions
        // are not taken for days the extension newly keeps study off.
        plan: planWithDay(
          { ...fixturePlan, events: fixturePlan.events.filter((e) => !e.start.startsWith(ymd(fixtureNow))) },
          { id: 'day-flu', kind: 'sick', from: yesterday, name: 'Flu' },
        ),
      },
      change: fn(async () => {}),
      changeAll: fn(async () => {}),
      travel: fn(async () => 'stored' as const),
      ...historyCalls(),
    },
  },
  play: async ({ args, canvasElement }) => {
    const page = within(canvasElement)
    // Beside other things that wait for an answer the question is folded into their one line.
    const fold = page.queryByRole('button', { expanded: false, name: new RegExp(m.sick_bar({ name: 'Flu' })) })
    if (fold) await userEvent.click(fold)
    await userEvent.click(await page.findByRole('button', { name: m.sick_bar_still() }))
    await expect(args.plan.changeAll).toHaveBeenCalledWith([
      {
        type: 'day.save',
        entry: { id: 'day-flu', kind: 'sick', from: yesterday, to: ymd(fixtureNow), name: 'Flu' },
      },
    ])
  },
}

/**
 * Three days after a sick leave ended, one calm card offers the next two weeks at a lowered share; Set shows the plan
 * first, and keeping it stores the two lowered weeks with what moves out of them in one step (CAP-return-offer).
 */
export const BackFromSickLeaveOffersALighterStart: Story = {
  globals: DESKTOP,
  beforeEach: () => {
    const restore = clockAt(fixtureNow)()
    try {
      localStorage.removeItem('learning-curve:return-offer')
    } catch {
      // storage unavailable: the card is shown anyway
    }
    return restore
  },
  args: {
    plan: {
      view: {
        ...viewOf('owner', []),
        plan: planWithDay(fixturePlan, {
          id: 'day-flu',
          kind: 'sick',
          from: ymd(fixtureNow - 5 * DAY),
          to: ymd(fixtureNow - 3 * DAY),
          name: 'Flu',
        }),
      },
      change: fn(async () => {}),
      changeAll: fn(async () => {}),
      travel: fn(async () => 'stored' as const),
      ...historyCalls(),
    },
  },
  play: async ({ canvasElement, args }) => {
    const notices = region(canvasElement, 'notices')
    if (!notices) throw new Error('no notices')
    const folded = within(notices).queryByRole('button', { expanded: false })
    if (folded) await userEvent.click(folded)
    const card = notices.querySelector<HTMLElement>('[data-return]')
    if (!card) throw new Error('no card')
    await expect(elementsPainting(card, ['var(--today)', 'var(--today-ink)'])).toEqual([])
    await userEvent.click(within(card).getByRole('button', { name: m.return_set() }))
    const side = await waitFor(() => {
      const found = canvasElement.querySelector<HTMLElement>('[data-preview="panel"]')
      if (!found) throw new Error('no preview')
      return found
    })
    await expect(args.plan.changeAll).not.toHaveBeenCalled()
    await userEvent.click(within(side).getByRole('button', { name: m.reschedule_apply() }))
    await waitFor(() => expect(args.plan.changeAll).toHaveBeenCalledTimes(1))
    await expect(args.plan.changeAll).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ type: 'week.capacity', capacity: { share: 0.5 } }),
        expect.objectContaining({ type: 'week.capacity', capacity: { share: 0.75 } }),
      ]),
    )
  },
}

/** Today links here with `?returnWeeks`: the plan with those shares is shown at once, nothing is stored, the link is spent. */
export const BackFromSickLeaveOpensFromToday: Story = {
  ...BackFromSickLeaveOffersALighterStart,
  args: {
    ...BackFromSickLeaveOffersALighterStart.args,
    url: urlAt({ week: ymd(fixtureWeek), returnWeeks: '0.5,0.75' }),
  },
  play: async ({ canvasElement, args }) => {
    await waitFor(() => {
      if (!canvasElement.querySelector('[data-preview]')) throw new Error('no preview')
    })
    await expect(args.plan.changeAll).not.toHaveBeenCalled()
    await waitFor(() => expect(args.url.onSearchChange).toHaveBeenCalledWith({ returnWeeks: undefined }))
  },
}

const eveningHours = [1, 2, 3, 4, 5].map((day) => ({ day, from: '20:00', to: '23:00' }))

/**
 * Study hours set after the sessions leave them outside: one card says how many, shows them moved in before anything
 * is stored, and once told to leave them does not come back for those hours (PL-hours-card).
 */
export const SessionsOutsideTheStudyHours: Story = {
  globals: DESKTOP,
  beforeEach: () => {
    const restore = clockAt(fixtureNow)()
    localStorage.removeItem('learning-curve:into-hours')
    return restore
  },
  args: {
    plan: {
      view: {
        ...viewOf('owner', []),
        plan: { ...fixturePlan, meta: { ...fixturePlan.meta, studyTime: eveningHours } },
      },
      change: fn(async () => {}),
      changeAll: fn(async () => {}),
      travel: fn(async () => 'stored' as const),
      ...historyCalls(),
    },
  },
  play: async ({ canvasElement, args }) => {
    const notices = region(canvasElement, 'notices')
    if (!notices) throw new Error('no notices')
    const card = await waitFor(async () => {
      const folded = within(notices).queryByRole('button', { expanded: false })
      if (folded) await userEvent.click(folded)
      const found = notices.querySelector<HTMLElement>('[data-into-hours]')
      if (!found) throw new Error('no card')
      return found
    })
    await userEvent.click(within(card).getByRole('button', { name: m.into_hours_go() }))
    const side = await waitFor(() => {
      const found = canvasElement.querySelector<HTMLElement>('[data-preview="panel"]')
      if (!found) throw new Error('no preview')
      return found
    })
    await userEvent.click(within(side).getByRole('button', { name: m.timeline_discard() }))
    await expect(args.plan.changeAll).not.toHaveBeenCalled()
    await userEvent.click(within(notices).getByRole('button', { name: m.into_hours_keep() }))
    await waitFor(() => expect(notices.querySelector('[data-into-hours]')).toBeNull())
  },
}

/** Settings links here with `?intoHours`: on a phone the sessions are shown in the hours at once, and the link is spent. */
export const SessionsIntoTheHoursFromSettingsOnAPhone: Story = {
  ...SessionsOutsideTheStudyHours,
  globals: PHONE,
  args: {
    ...SessionsOutsideTheStudyHours.args,
    url: urlAt({ week: ymd(fixtureWeek), intoHours: true }),
  },
  play: async ({ canvasElement, args }) => {
    await waitFor(() => expect(canvasElement.querySelector('[data-preview="sheet"]')).toBeVisible())
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth)
    await waitFor(() => expect(args.url.onSearchChange).toHaveBeenCalledWith({ intoHours: undefined }))
  },
}

/** Courses that start soon and ask for more than the last weeks held: What if opens with a way out, or the card goes. */
export const CoursesAboutToStartAskForMore: Story = {
  globals: PHONE,
  beforeEach: () => {
    const restore = clockAt(fixtureWorkedNow + 2 * DAY)()
    localStorage.removeItem('learning-curve:start-check')
    return restore
  },
  args: {
    plan: {
      view: { ...viewOf('owner', []), plan: fixtureWorked(0.4) },
      change: fn(async () => {}),
      changeAll: fn(async () => {}),
      travel: fn(async () => 'stored' as const),
      ...historyCalls(),
    },
    abilities: { whatIf: fn() },
  },
  play: async ({ canvasElement, args }) => {
    const notices = region(canvasElement, 'notices')
    if (!notices) throw new Error('no notices')
    const card = await waitFor(async () => {
      const folded = within(notices).queryByRole('button', { expanded: false })
      if (folded) await userEvent.click(folded)
      const found = notices.querySelector<HTMLElement>('[data-start-check]')
      if (!found) throw new Error('no card')
      return found
    })
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth)
    await userEvent.click(within(card).getByRole('button', { name: m.start_check_queue() }))
    await expect(args.abilities?.whatIf).toHaveBeenCalledWith('queue', undefined)
    await userEvent.click(within(card).getByRole('button', { name: m.start_check_both() }))
    await expect(args.abilities?.whatIf).toHaveBeenLastCalledWith('queue', expect.stringMatching(/^hours:/))
    await userEvent.click(within(card).getByRole('button', { name: m.start_check_keep() }))
    await waitFor(() => expect(notices.querySelector('[data-start-check]')).toBeNull())
  },
}

const fixtureDays = occurrences(fixturePlan, fixtureWeek, fixtureWeek + 7 * DAY, new Set())
const sessionAt = (uid: string) => itemAt(fixtureDays.filter((o) => o.uid === uid))
/** Monday's and Tuesday's first session, 12:00–13:00: the group the stories below pick */
const pair = [sessionAt('certs-011@learning-curve'), sessionAt('certs-013@learning-curve')]
/** Wednesday's lab, which is not picked */
const other = sessionAt('certs-015@learning-curve')

const cardAt = (root: HTMLElement, uid: string, s: number) =>
  root.querySelector<HTMLElement>(`[data-key="${CSS.escape(`${uid}-${s}`)}"]`)
const cardOf = async (root: HTMLElement, o: Occurrence) =>
  waitFor(() => {
    const card = cardAt(root, o.uid, o.s)
    if (!card) throw new Error(`no card of ${o.title}`)
    return card
  })
/** Picks each event as the person does: a click with Ctrl held */
async function pickAll(root: HTMLElement, events: readonly Occurrence[]) {
  const user = userEvent.setup()
  await user.keyboard('{Control>}')
  for (const o of events) await user.click(await cardOf(root, o))
  await user.keyboard('{/Control}')
}
const selectionBar = (root: HTMLElement) =>
  within(row(root, 'filters') ?? root).queryByRole('group', { name: m.bulk_actions() })
const findBar = async (root: HTMLElement) =>
  waitFor(() => {
    const bar = selectionBar(root)
    if (!bar) throw new Error('no selection bar')
    return bar
  })
/** The group move of the pair by `days`, as the page sends it */
const pairMoved = (days: number): PlanChange => ({
  type: 'events.move',
  moves: pair.map((o) => ({
    uid: o.uid,
    start: toLocalString(o.s + days * DAY),
    end: toLocalString(o.e + days * DAY),
  })),
})
const liveRegion = (root: HTMLElement) => root.querySelector<HTMLElement>('[data-selection-status]')

/**
 * Picks the pair, checks the bar stands in the calendars line, and lets it go with ✕: the calendar's top is the same
 * before, during and after, whatever the line holds.
 */
async function barStaysInPlace(canvasElement: HTMLElement) {
  const calendar = canvasElement.querySelector<HTMLElement>('.lc-calendar')
  const filters = row(canvasElement, 'filters')
  if (!calendar || !filters) throw new Error('no calendar or calendars line')
  await within(filters).findByRole('button', { name: m.calendars() })
  const before = top(calendar)
  await pickAll(canvasElement, pair)
  const bar = await findBar(canvasElement)
  await expect(bar).toHaveTextContent(m.list_selected({ count: 2 }))
  await expect(within(filters).queryByRole('button', { name: m.calendars() })).toBeNull()
  await expect(within(document.body).queryByRole('dialog')).toBeNull()
  await expect(top(calendar)).toBe(before)
  await userEvent.click(within(bar).getByRole('button', { name: m.bulk_clear() }))
  await waitFor(() => expect(selectionBar(canvasElement)).toBeNull())
  await expect(within(filters).getByRole('button', { name: m.calendars() })).toBeVisible()
  await expect(top(calendar)).toBe(before)
}

/**
 * Events picked with Ctrl + click: no card opens, and the selection bar lies over the calendars line, which keeps its
 * height, so the calendar does not move.
 */
export const PickingShowsTheBarInPlace: Story = {
  globals: DESKTOP,
  play: async ({ canvasElement }) => barStaysInPlace(canvasElement),
}

const labelledPlan: Plan = {
  ...fixturePlan,
  calendars: fixturePlan.calendars.map((c, i) => (i < 2 ? { ...c, labels: ['Сертификаты'] } : c)),
}

/** Labels are picks inside the calendar list, so the line is as tall with them as without: the bar keeps it. */
export const PickingShowsTheBarInPlaceWithLabels: Story = {
  globals: DESKTOP,
  args: {
    plan: {
      view: { ...viewOf('owner', fixtureEdited), plan: labelledPlan },
      change: fn(async () => {}),
      changeAll: fn(async () => {}),
      travel: fn(async () => 'stored' as const),
      ...historyCalls(),
    },
  },
  play: async ({ canvasElement }) => {
    const filters = row(canvasElement, 'filters')
    if (!filters) throw new Error('no calendars line')
    await within(filters).findByRole('button', { name: m.calendars() })
    await expect(within(filters).queryByRole('group', { name: m.labels() })).toBeNull()
    await barStaysInPlace(canvasElement)
  },
}

/** In the expanded week the week's budget stays in sight at the end of the calendars line, beside the bar. */
export const TheBudgetStaysBesideTheBar: Story = {
  globals: DESKTOP,
  args: { url: urlAt({ week: ymd(fixtureWeek), expanded: true }) },
  play: async ({ canvasElement }) => {
    const filters = row(canvasElement, 'filters')
    if (!filters) throw new Error('no calendars line')
    const summary = await waitFor(() => {
      const found = filters.querySelector<HTMLElement>('[data-summary]')
      if (!found) throw new Error('no budget summary')
      return found
    })
    const height = filters.getBoundingClientRect().height
    await pickAll(canvasElement, pair)
    const bar = await findBar(canvasElement)
    await expect(summary).toBeVisible()
    const box = summary.getBoundingClientRect()
    await expect(summary.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2))).toBe(
      true,
    )
    await expect(bar.closest('[data-row="filters"] > *')?.getBoundingClientRect().right).toBeLessThanOrEqual(box.left)
    await expect(filters.getBoundingClientRect().height).toBe(height)
  },
}

/** On a phone the bar keeps to one line inside the calendars line: nothing wraps or reaches past it. */
export const SelectionBarFitsAPhone: Story = {
  globals: PHONE,
  play: async ({ canvasElement }) => {
    const filters = row(canvasElement, 'filters')
    if (!filters) throw new Error('no calendars line')
    await pickAll(canvasElement, pair)
    const bar = await findBar(canvasElement)
    const line = filters.getBoundingClientRect()
    const box = bar.getBoundingClientRect()
    await expect(box.height).toBeLessThanOrEqual(line.height)
    await expect(box.left).toBeGreaterThanOrEqual(line.left)
    await expect(box.right).toBeLessThanOrEqual(line.right)
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth)
  },
}

/** +1 day in the bar moves the group as one change, one step of the history, and the selection follows it. */
export const BarMovesTheGroupADay: Story = {
  globals: DESKTOP,
  play: async ({ args, canvasElement }) => {
    await pickAll(canvasElement, pair)
    await userEvent.click(within(await findBar(canvasElement)).getByRole('button', { name: m.bulk_day_forward() }))
    await expect(args.plan.change).toHaveBeenCalledOnce()
    await expect(args.plan.change).toHaveBeenCalledWith({
      type: 'events.move',
      moves: [
        { uid: 'certs-011@learning-curve', start: '2026-12-01T12:00', end: '2026-12-01T13:00' },
        { uid: 'certs-013@learning-curve', start: '2026-12-02T12:00', end: '2026-12-02T13:00' },
      ],
    })
    const undoBar = await waitFor(() => {
      const found = within(canvasElement)
        .getAllByRole('status')
        .find((el) => el.hasAttribute('data-undo-label'))
      if (!found) throw new Error('no undo bar')
      return found
    })
    await expect(undoBar).toHaveTextContent(m.history_moved_many({ count: 2 }))
    await waitFor(() => expect(selectionBar(canvasElement)).toHaveTextContent(m.list_selected({ count: 2 })))
    for (const o of pair)
      await waitFor(() => expect(cardAt(canvasElement, o.uid, o.s + DAY)).toHaveAttribute('data-picked'))
  },
}

/** Alt + → three times on a member: three changes, and the group is three days on, still picked. */
export const AltRightThreeTimes: Story = {
  globals: DESKTOP,
  play: async ({ args, canvasElement }) => {
    await pickAll(canvasElement, pair)
    const [first, second] = pair
    if (!first || !second) throw new Error('no pair')
    const card = await cardOf(canvasElement, first)
    card.focus()
    for (const days of [1, 2, 3]) {
      await userEvent.keyboard('{Alt>}{ArrowRight}{/Alt}')
      await waitFor(() => expect(document.activeElement).toBe(cardAt(canvasElement, first.uid, first.s + days * DAY)))
    }
    await expect(args.plan.change).toHaveBeenCalledTimes(3)
    await expect(args.plan.change).toHaveBeenNthCalledWith(1, pairMoved(1))
    await expect(args.plan.change).toHaveBeenNthCalledWith(3, pairMoved(3))
    for (const o of pair) {
      await waitFor(() => expect(cardAt(canvasElement, o.uid, o.s + 3 * DAY)).toHaveAttribute('data-picked'))
    }
  },
}

/** Tuesday's gym, a repeat */
const gym = itemAt(fixtureDays.filter((o) => o.rrule && startOfDay(o.s) === fixtureWeek + DAY))
/** A host that answers each change only after a while, as one far away does */
const slowly = fn(async (_change: PlanChange) => {
  await new Promise((resolve) => setTimeout(resolve, 700))
})
const undoBarSays = async (root: HTMLElement, text: string) =>
  waitFor(() =>
    expect(
      within(root)
        .getAllByRole('status')
        .find((el) => el.hasAttribute('data-undo-label')),
    ).toHaveTextContent(text),
  )

/**
 * A repeat moved with the group is an event of its own only once the host has stored it: a second +1 day before that
 * sends nothing, the selection stays, and a press after the save moves the group again.
 */
export const ASecondMoveWaitsForTheSave: Story = {
  globals: DESKTOP,
  args: {
    plan: {
      view: viewOf('owner', fixtureEdited),
      change: slowly,
      changeAll: fn(async () => {}),
      travel: fn(async () => 'stored' as const),
      ...historyCalls(),
    },
  },
  play: async ({ canvasElement }) => {
    slowly.mockClear()
    const [first] = pair
    if (!first) throw new Error('no pair')
    await pickAll(canvasElement, [first, gym])
    const forward = within(await findBar(canvasElement)).getByRole('button', { name: m.bulk_day_forward() })
    await userEvent.click(forward)
    await userEvent.click(forward)
    await expect(slowly).toHaveBeenCalledOnce()
    await undoBarSays(canvasElement, m.history_moved_many({ count: 2 }))
    await expect(within(canvasElement).queryByRole('alert')).toBeNull()
    await expect(selectionBar(canvasElement)).toHaveTextContent(m.list_selected({ count: 2 }))
    await userEvent.click(within(await findBar(canvasElement)).getByRole('button', { name: m.bulk_day_forward() }))
    await expect(slowly).toHaveBeenCalledTimes(2)
    const [second] = slowly.mock.calls[1] ?? []
    if (second?.type !== 'events.move') throw new Error('the second press sent no group move')
    await expect(second.moves.map((move) => move.start)).toEqual([
      toLocalString(first.s + 2 * DAY),
      toLocalString(gym.s + 2 * DAY),
    ])
    await waitFor(() => expect(cardAt(canvasElement, first.uid, first.s + 2 * DAY)).toHaveAttribute('data-picked'))
    await new Promise((resolve) => setTimeout(resolve, 800))
    await expect(within(canvasElement).queryByRole('alert')).toBeNull()
    await expect(selectionBar(canvasElement)).toHaveTextContent(m.list_selected({ count: 2 }))
  },
}

/** +7 days leaves no member in the week on screen: the calendar goes to the next week, and the group stays picked. */
export const PlusSevenFollowsTheGroup: Story = {
  globals: DESKTOP,
  play: async ({ args, canvasElement }) => {
    await pickAll(canvasElement, pair)
    await userEvent.click(within(await findBar(canvasElement)).getByRole('button', { name: m.bulk_week_forward() }))
    await expect(args.url.onSearchChange).toHaveBeenLastCalledWith(
      { week: ymd(fixtureWeek + 7 * DAY), day: undefined },
      { slide: 'forward', axis: 'x' },
    )
    await waitFor(() =>
      expect(canvasElement.querySelector(`[data-column][data-day="${ymd(fixtureWeek + 7 * DAY)}"]`)).not.toBeNull(),
    )
    await waitFor(() => expect(selectionBar(canvasElement)).toHaveTextContent(m.list_selected({ count: 2 })))
  },
}

/** Esc clears the selection; with a card open, Esc closes the card only. */
export const EscClearsTheSelection: Story = {
  globals: DESKTOP,
  play: async ({ canvasElement }) => {
    await pickAll(canvasElement, pair)
    await findBar(canvasElement)
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(selectionBar(canvasElement)).toBeNull())
    await pickAll(canvasElement, pair)
    await findBar(canvasElement)
    await userEvent.keyboard('n')
    const card = await within(document.body).findByRole('dialog')
    if (!(card instanceof HTMLDialogElement)) throw new Error('the card is not a dialog')
    await userEvent.keyboard('{Escape}')
    await expect(selectionBar(canvasElement)).not.toBeNull()
    // A scripted Escape is not trusted, so the browser does not close the card for it: this is the close request Esc makes.
    card.requestClose()
    await waitFor(() => expect(within(document.body).queryByRole('dialog')).toBeNull())
    await expect(selectionBar(canvasElement)).not.toBeNull()
  },
}

/** Another week by hand ends the selection: it would be out of sight. */
export const TurningByHandClears: Story = {
  globals: DESKTOP,
  play: async ({ canvasElement }) => {
    await pickAll(canvasElement, pair)
    await findBar(canvasElement)
    await userEvent.click(within(canvasElement).getByRole('button', { name: m.next_period() }))
    await waitFor(() => expect(selectionBar(canvasElement)).toBeNull())
  },
}

const saturday = itemAt(fixtureDays.filter((o) => !o.allDay && startOfDay(o.s) === fixtureWeek + 5 * DAY))

/** Work week on, by its key, ends the selection: a member on the weekend would be out of sight and still move. */
export const WorkWeekClears: Story = {
  globals: DESKTOP,
  play: async ({ canvasElement }) => {
    await pickAll(canvasElement, [saturday, itemAt(pair)])
    await waitFor(() => expect(selectionBar(canvasElement)).toHaveTextContent(m.list_selected({ count: 2 })))
    await userEvent.keyboard('5')
    await waitFor(() =>
      expect(canvasElement.querySelector(`[data-column][data-day="${ymd(fixtureWeek + 5 * DAY)}"]`)).toBeNull(),
    )
    await expect(selectionBar(canvasElement)).toBeNull()
  },
}

/** Undo puts the group back where it was and ends the selection. */
export const UndoClearsTheSelection: Story = {
  globals: DESKTOP,
  play: async ({ args, canvasElement }) => {
    await pickAll(canvasElement, pair)
    await userEvent.click(within(await findBar(canvasElement)).getByRole('button', { name: m.bulk_day_forward() }))
    const history = within(canvasElement).getByRole('group', { name: m.history() })
    const undo = within(history).getByRole('button', { name: m.undo() })
    await waitFor(() => expect(undo).toBeEnabled())
    await userEvent.click(undo)
    await expect(args.plan.travel).toHaveBeenCalledWith(0)
    await waitFor(() => expect(selectionBar(canvasElement)).toBeNull())
  },
}

/**
 * Undo of a step that holds another asks once in the undo bar, from the toolbar's arrow and from Ctrl+Z alike, and
 * Cancel leaves the plan where it is. Redo of it asks the same way. Undo and redo of a plain step are made at once (R6).
 */
export const UndoOfAFoldAsks: Story = {
  globals: DESKTOP,
  render: (args) => (
    <Host
      {...args}
      seed={[
        { type: 'plan.budget', hours: 10 },
        { type: 'plan.budget', hours: 11 },
        { type: 'plan.budget', hours: 12 },
      ]}
      fold={1}
    />
  ),
  play: async ({ args, canvasElement }) => {
    const page = within(canvasElement)
    const asks = m.undo_asks({ count: 2 })
    const toolbar = page.getByRole('group', { name: m.history() })
    await userEvent.click(within(toolbar).getByRole('button', { name: m.undo() }))
    const asked = await page.findByText(asks)
    const bar = asked.parentElement
    if (!bar) throw new Error('no undo bar')
    await userEvent.click(within(bar).getByRole('button', { name: m.cancel() }))
    await waitFor(() => expect(page.queryByText(asks)).toBeNull())
    await userEvent.keyboard('{Control>}z{/Control}')
    const askedAgain = await page.findByText(asks)
    const again = askedAgain.parentElement
    if (!again) throw new Error('no undo bar')
    await expect(args.plan.travel).not.toHaveBeenCalled()
    await userEvent.click(within(again).getByRole('button', { name: m.undo() }))
    await expect(args.plan.travel).toHaveBeenCalledWith(1)
    await waitFor(() => expect(page.queryByText(asks)).toBeNull())
    await userEvent.keyboard('{Control>}z{/Control}')
    await expect(args.plan.travel).toHaveBeenLastCalledWith(0)
    await expect(page.queryByText(asks)).toBeNull()

    await userEvent.keyboard('{Control>}{Shift>}z{/Shift}{/Control}')
    await expect(args.plan.travel).toHaveBeenLastCalledWith(1)
    await userEvent.click(within(toolbar).getByRole('button', { name: m.redo() }))
    const redoAsked = await page.findByText(m.redo_asks({ count: 2 }))
    const redoBar = redoAsked.parentElement
    if (!redoBar) throw new Error('no undo bar')
    await expect(args.plan.travel).toHaveBeenCalledTimes(3)
    await userEvent.click(within(redoBar).getByRole('button', { name: m.redo() }))
    await expect(args.plan.travel).toHaveBeenLastCalledWith(2)
  },
}

/** Redo brings the group to where it was moved and ends a selection made after the undo. */
export const RedoClearsTheSelection: Story = {
  globals: DESKTOP,
  play: async ({ args, canvasElement }) => {
    await pickAll(canvasElement, pair)
    await userEvent.click(within(await findBar(canvasElement)).getByRole('button', { name: m.bulk_day_forward() }))
    const history = within(canvasElement).getByRole('group', { name: m.history() })
    const undo = within(history).getByRole('button', { name: m.undo() })
    await waitFor(() => expect(undo).toBeEnabled())
    await userEvent.click(undo)
    await waitFor(() => expect(selectionBar(canvasElement)).toBeNull())
    await pickAll(canvasElement, pair)
    await findBar(canvasElement)
    const redo = within(history).getByRole('button', { name: m.redo() })
    await waitFor(() => expect(redo).toBeEnabled())
    await userEvent.click(redo)
    await expect(args.plan.travel).toHaveBeenLastCalledWith(1)
    await waitFor(() => expect(selectionBar(canvasElement)).toBeNull())
  },
}

/** Another view ends the selection: the month shows the same events, but the picks were made in the week. */
export const SwitchingViewClears: Story = {
  globals: DESKTOP,
  play: async ({ canvasElement }) => {
    await pickAll(canvasElement, pair)
    await findBar(canvasElement)
    const controls = row(canvasElement, 'controls')
    if (!controls) throw new Error('no controls row')
    await userEvent.click(within(controls).getByRole('button', { name: m.view_month() }))
    await waitFor(() => expect(canvasElement.querySelector('[data-month-day]')).not.toBeNull())
    await expect(selectionBar(canvasElement)).toBeNull()
  },
}

/** A plain click on an event that is not picked ends the selection and opens that event's card. */
export const APlainClickClearsAndOpens: Story = {
  globals: DESKTOP,
  play: async ({ canvasElement }) => {
    await pickAll(canvasElement, pair)
    await findBar(canvasElement)
    await userEvent.click(await cardOf(canvasElement, other))
    const card = await within(document.body).findByRole('dialog')
    await expect(within(card).getByRole('heading', { level: 2 })).toHaveTextContent(other.title)
    await expect(selectionBar(canvasElement)).toBeNull()
  },
}

/** One live region, there from the start, says the count after a pick and how many moved after a move. */
export const TheSelectionIsAnnounced: Story = {
  globals: DESKTOP,
  play: async ({ canvasElement }) => {
    const live = liveRegion(canvasElement)
    if (!live) throw new Error('no live region')
    await expect(live).toHaveTextContent('')
    await pickAll(canvasElement, pair)
    await waitFor(() => expect(live).toHaveTextContent(m.list_selected({ count: 2 })))
    await userEvent.click(within(await findBar(canvasElement)).getByRole('button', { name: m.bulk_day_back() }))
    await waitFor(() => expect(live).toHaveTextContent(m.history_moved_many({ count: 2 })))
    await expect(liveRegion(canvasElement)).toBe(live)
  },
}

/** The list of keys has the selection's rows: picking, the box, Shift + Enter, moving the group and Esc. */
export const ShortcutsListTheSelection: Story = {
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('button', { name: m.more_actions() })
    await userEvent.keyboard('?')
    const dialog = await within(document.body).findByRole('dialog', { name: m.shortcuts() })
    for (const label of [
      m.shortcut_pick(),
      m.shortcut_pick_box(),
      m.shortcut_pick_key(),
      m.shortcut_move_group(),
      m.shortcut_clear_picks(),
    ]) {
      await expect(within(dialog).getByText(label)).toBeInTheDocument()
    }
  },
}

/** A reader picks nothing: the calendars line stays. */
export const ReadOnlyPicksNothing: Story = {
  ...ReadOnly,
  play: async ({ canvasElement }) => {
    await pickAll(canvasElement, [itemAt(pair)])
    await expect(selectionBar(canvasElement)).toBeNull()
  },
}

/** The month picks with the same click and moves the group with the same bar. */
export const MonthPicksAndMoves: Story = {
  globals: DESKTOP,
  args: { url: urlAt({ week: ymd(fixtureWeek), view: 'month' }) },
  play: async ({ args, canvasElement }) => {
    await pickAll(canvasElement, pair)
    await userEvent.click(within(await findBar(canvasElement)).getByRole('button', { name: m.bulk_day_forward() }))
    await expect(args.plan.change).toHaveBeenCalledWith(pairMoved(1))
    await waitFor(() => expect(selectionBar(canvasElement)).toHaveTextContent(m.list_selected({ count: 2 })))
  },
}

// Time away that newly keeps study off days with open sessions, changed without a form: the page asks first.
const weekDays = Array.from({ length: 7 }, (_, i) => ymd(fixtureWeek + i * DAY))
const openOn = (day: string) =>
  fixturePlan.events.some((e) => isSession(e) && !e.done && !e.rrule && e.start.startsWith(day))
const dropDay = itemAt(weekDays.filter((day) => !openOn(day) && openOn(addDays(day, 1)) && day < (weekDays[6] ?? '')))
const landing = addDays(dropDay, 1)
const wholeDay = (uid: string, day: string, more: Partial<PlanEvent> = {}): PlanEvent => ({
  uid,
  calendar: PERSONAL_CALENDAR,
  title: 'Dacha',
  start: `${day}T00:00`,
  end: `${addDays(day, 1)}T00:00`,
  description: '',
  kind: 'personal',
  availability: 'busy',
  allDay: true,
  ...more,
})
/** A host of `plan` with its own spies, so a story reads what reached it */
const asking = (plan: Plan) => {
  const change = fn(async (_change: PlanChange) => {})
  const changeAll = fn(async (_changes: readonly PlanChange[]) => {})
  const host = {
    view: { ...viewOf('owner', fixtureEdited), plan },
    change,
    changeAll,
    travel: fn(async () => 'stored' as const),
    ...historyCalls(),
  }
  return { host, change, changeAll }
}
const keptWith = async (changeAll: { mock: { lastCall?: [readonly PlanChange[]] | undefined } }) => {
  await waitFor(() => expect(changeAll.mock.lastCall).toBeDefined())
  return changeAll.mock.lastCall?.[0] ?? []
}
const dragged = wholeDay('dacha@learning-curve', dropDay)

const moved = asking({ ...fixturePlan, events: [...fixturePlan.events, dragged] })
/**
 * A busy whole day moved onto open sessions, here with Alt+→, stores nothing yet: the ask opens as it lands, and Save
 * keeps the move with what was chosen, as one change.
 */
export const ADayMovedOntoSessionsAsks: Story = {
  args: { plan: moved.host },
  play: async ({ canvasElement }) => {
    const slot = `[data-slot="${CSS.escape(`${dragged.title}@${parseLocal(dragged.start)}`)}"]`
    const card = await waitFor(() => {
      const found = canvasElement.querySelector<HTMLElement>(slot)
      if (!found) throw new Error('The day is not in the grid')
      return found
    })
    card.focus()
    await userEvent.keyboard('{Alt>}{ArrowRight}{/Alt}')
    const body = within(canvasElement.ownerDocument.body)
    await body.findByText(m.day_off_ask_title())
    await expect(moved.change).not.toHaveBeenCalled()
    await expect(body.getByRole('radio', { name: new RegExp(m.days_off_slide()) })).toBeChecked()
    await userEvent.click(body.getByRole('button', { name: m.save() }))
    const [change] = await keptWith(moved.changeAll)
    await expect(change).toMatchObject({
      type: 'event.patch',
      uid: dragged.uid,
      patch: { start: `${landing}T00:00` },
      slide: true,
    })
  },
}

const studying = wholeDay('studying@learning-curve', landing, { study: true })

const switched = asking({ ...fixturePlan, events: [...fixturePlan.events, studying] })
/** Turning «Можно учиться» off on a whole day over open sessions asks before it is stored. */
export const StudyTurnedOffAsks: Story = {
  args: {
    plan: switched.host,
    url: urlAt({ week: ymd(fixtureWeek), event: studying.uid }),
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await body.findByRole('checkbox', { name: m.away_study() }))
    await body.findByText(m.day_off_ask_title())
    await expect(switched.change).not.toHaveBeenCalled()
    await userEvent.click(body.getByRole('button', { name: m.save() }))
    const [change] = await keptWith(switched.changeAll)
    await expect(change).toMatchObject({ type: 'event.patch', uid: studying.uid, patch: { study: false }, slide: true })
  },
}

const keeping = asking(fixturePlan)
/** Keeping a whole day of the connected calendar over open sessions opens its form filled in, with the ask. */
export const KeepingADayOverSessionsOpensItsForm: Story = {
  args: {
    plan: keeping.host,
    abilities: {
      busy: {
        host: 'calendar.google.com',
        load: () =>
          Promise.resolve([
            {
              title: 'Trip',
              s: parseLocal(`${landing}T00:00`),
              e: parseLocal(`${addDays(landing, 1)}T00:00`),
              allDay: true,
            },
          ]),
      },
    },
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await body.findByRole('button', { name: m.away_keep({ title: 'Trip' }) }))
    await expect(await body.findByRole('radio', { name: new RegExp(m.days_off_slide()) })).toBeChecked()
    await expect(body.getByLabelText(m.field_title())).toHaveValue('Trip')
    await expect(keeping.changeAll).not.toHaveBeenCalled()
    await userEvent.click(body.getByRole('button', { name: m.save() }))
    await waitFor(() => expect(keeping.change).toHaveBeenCalled())
    await expect(keeping.change).toHaveBeenCalledWith(expect.objectContaining({ type: 'event.add', slide: true }))
  },
}

const sickToday = ymd(fixtureNow)
const sickFrom = addDays(sickToday, -1)
const sickYesterday: Plan = planWithDay(
  {
    ...fixturePlan,
    events: [
      ...fixturePlan.events,
      {
        uid: 'today@learning-curve',
        calendar: 'certs',
        title: 'Today',
        start: `${sickToday}T10:00`,
        end: `${sickToday}T11:00`,
        description: '',
        kind: 'study',
        availability: 'busy',
      },
    ],
  },
  { id: 'flu', kind: 'sick', from: sickFrom },
)

const stillSick = asking(sickYesterday)
/** «Ещё болею» over today's open sessions says what it moves first: the ask opens, and Save adds the day with it. */
export const StillSickAsks: Story = {
  beforeEach: clockAt(sickMorning),
  args: { plan: stillSick.host },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const fold = body.queryByRole('button', {
      expanded: false,
      name: new RegExp(m.sick_bar({ name: m.day_kind_sick() })),
    })
    if (fold) await userEvent.click(fold)
    await userEvent.click(await body.findByRole('button', { name: m.sick_bar_still() }))
    await body.findByText(m.day_off_ask_title())
    await expect(stillSick.changeAll).not.toHaveBeenCalled()
    await userEvent.click(body.getByRole('button', { name: m.save() }))
    const [change] = await keptWith(stillSick.changeAll)
    await expect(change).toEqual({
      type: 'day.save',
      entry: { id: 'flu', kind: 'sick', from: sickFrom, to: sickToday },
      slide: true,
    })
  },
}

// A label keeps no day from study, so it is in the days and not in the holidays.
const labelled: Plan = {
  ...fixturePlan,
  meta: {
    ...fixturePlan.meta,
    days: [...(fixturePlan.meta.days ?? []), { id: 'payday', kind: 'note', from: landing, name: 'Payday' }],
  },
}

const settled = asking(labelled)
/** A kind's default changed in Settings so that its days newly keep study off asks before it is stored. */
export const AKindKeptOffInSettingsAsks: Story = {
  args: { plan: settled.host, url: urlAt({ open: 'settings' }) },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(
      await body.findByRole('checkbox', { name: m.settings_away_study({ kind: awayKindName('note') }) }),
    )
    await userEvent.click(body.getByRole('button', { name: m.save() }))
    // Settings is still fading out under it, with a Save of its own.
    const ask = within(await body.findByRole('dialog', { name: m.day_off_ask_title() }))
    await expect(settled.changeAll).not.toHaveBeenCalled()
    await userEvent.click(ask.getByRole('button', { name: m.save() }))
    const [change] = await keptWith(settled.changeAll)
    await expect(change).toMatchObject({ type: 'plan.away', kind: 'note', slide: true })
  },
}

/**
 * No mark paints a calendar's stored colour as it is: every calendar is given a colour the theme in use changes, and
 * the week, the month, the list and the year are searched for it.
 */
export const NoMarkPaintsTheStoredColour: Story = {
  globals: DESKTOP,
  render: (args) => {
    const color = changedInThisTheme()
    const shown = args.plan.view.plan
    const plan = { ...shown, calendars: shown.calendars.map((c) => ({ ...c, color })) }
    return <Host {...args} plan={{ ...args.plan, view: { ...args.plan.view, plan } }} />
  },
  play: async ({ canvasElement }) => {
    const controls = row(canvasElement, 'controls')
    if (!controls) throw new Error('no controls row')
    for (const view of [m.view_week(), m.view_month(), m.view_list(), m.view_year()]) {
      await userEvent.click(within(controls).getByRole('button', { name: view }))
      await waitFor(() => expect(canvasElement.querySelector('.bg-cal')).not.toBeNull())
      await expect(paintingStored(canvasElement, changedInThisTheme()), view).toEqual([])
    }
  },
}

/**
 * Red means now, late and missed, and nothing else: in the week, the month, the list and the year, every element
 * painted in either red is, or is inside, a mark that names its role in `data-red`. Today, done and skipped are never
 * red.
 */
export const RedOnlyForNowLateAndMissed: Story = {
  globals: DESKTOP,
  play: async ({ canvasElement }) => {
    const controls = row(canvasElement, 'controls')
    if (!controls) throw new Error('no controls row')
    for (const view of [m.view_week(), m.view_month(), m.view_list(), m.view_year()]) {
      await userEvent.click(within(controls).getByRole('button', { name: view }))
      await waitFor(() => expect(canvasElement.querySelector('.bg-cal')).not.toBeNull())
      const strays = elementsPainting(canvasElement, ['var(--today)', 'var(--today-ink)']).filter(
        // An error or a warning is late's: it says something must be done.
        (el) => !el.closest('[data-red="now"], [data-red="late"], [data-red="missed"], [role="alert"]'),
      )
      await expect(strays.map(describeElement), view).toEqual([])
    }
  },
}

/** Reschedule open on the fixture's week, an hour later asked and shown on the calendar. */
async function showAnHourLater(canvasElement: HTMLElement) {
  const body = within(canvasElement.ownerDocument.body)
  await userEvent.click(await body.findByRole('button', { name: m.reschedule_hour_later() }))
  await userEvent.click(body.getByRole('button', { name: m.reschedule_show() }))
  await waitFor(() => expect(body.queryByRole('dialog')).toBeNull())
}

/**
 * A change shown from Reschedule stands beside the grid in place of the side panels, the dialog parked: choosing a
 * row of a later week turns the calendar to it and lights its block, pointing at a block lights its row, **Изменить**
 * opens the dialog again as it was, and **Отбросить** drops the change and the dialog.
 */
export const AShownChangeStandsBesideTheGrid: Story = {
  globals: DESKTOP,
  args: { url: urlAt({ week: ymd(fixtureWeek), reschedule: ymd(fixtureWeek) }) },
  play: async ({ canvasElement, args }) => {
    const body = within(canvasElement.ownerDocument.body)
    await showAnHourLater(canvasElement)
    const side = await waitFor(() => {
      const found = canvasElement.querySelector<HTMLElement>('[data-preview="panel"]')
      if (!found) throw new Error('no side')
      return found
    })
    await expect(side).toBeVisible()
    await expect(canvasElement.querySelector('[data-panel="insights"]')).toBeNull()
    const rows = [...side.querySelectorAll<HTMLElement>('button[data-change-row]')]
    const later = rows.at(-1)
    if (!later) throw new Error('no rows')
    const uid = later.dataset.changeRow ?? ''
    await userEvent.click(later)
    const block = await waitFor(() => {
      const found = canvasElement.querySelector<HTMLElement>(`[data-proposed="${CSS.escape(uid)}"]`)
      if (!found) throw new Error('the week did not turn')
      return found
    })
    await expect(block).toHaveAttribute('data-lit')
    // Chosen, it stays lit when the pointer leaves its row, and again once a block pointed at is left.
    await userEvent.unhover(later)
    await expect(block).toHaveAttribute('data-lit')
    await expect(later).toHaveAttribute('data-lit')
    const another = [...canvasElement.querySelectorAll<HTMLElement>('[data-proposed]')].find((b) => b !== block)
    if (another) {
      await userEvent.hover(another)
      await waitFor(() =>
        expect(side.querySelector(`[data-change-row="${CSS.escape(another.dataset.proposed ?? '')}"]`)).toHaveAttribute(
          'data-lit',
        ),
      )
      await userEvent.unhover(another)
      await waitFor(() => expect(later).toHaveAttribute('data-lit'))
    }
    await userEvent.click(within(side).getByRole('button', { name: m.preview_edit() }))
    const again = await body.findByRole('dialog')
    await waitFor(() => expect(again).toBeVisible())
    await userEvent.click(body.getByRole('button', { name: m.reschedule_show() }))
    await waitFor(() => expect(canvasElement.querySelector('[data-preview="panel"]')).not.toBeNull())
    const shown = canvasElement.querySelector<HTMLElement>('[data-preview="panel"]')
    if (!shown) throw new Error('no side')
    await userEvent.click(within(shown).getByRole('button', { name: m.timeline_discard() }))
    await waitFor(() => expect(canvasElement.querySelector('[data-preview]')).toBeNull())
    await waitFor(() => expect(body.queryByRole('dialog')).toBeNull())
    await expect(args.plan.changeAll).not.toHaveBeenCalled()
  },
}

const [goesBack, goesToo] = fixturePlan.events.filter(
  (e) => isSession(e) && !e.rrule && e.start >= ymd(fixtureWeek + DAY) && e.start < ymd(fixtureWeek + 5 * DAY),
)
const hoursLater = (e: PlanEvent | undefined, hours: number): PlanChange => ({
  type: 'event.patch',
  uid: e?.uid ?? '',
  patch: {
    start: toLocalString(parseLocal(e?.start ?? '') + hours * HOUR),
    end: toLocalString(parseLocal(e?.end ?? '') + hours * HOUR),
  },
})

/**
 * A move along the history of more than one change is shown before it is made: from the History window it stands
 * beside the grid as a change from a form does, with the sessions it moves and the event it takes away. Discard goes
 * back to the window with the point still picked; Apply moves the plan there and stores nothing else. A move over two
 * changes of settings moves no event: nothing is shown, and the strip says so.
 */
export const AMoveAlongTheHistoryIsShownFirst: Story = {
  globals: DESKTOP,
  render: (args) => (
    <Host
      {...args}
      seed={[
        hoursLater(goesBack, 1),
        hoursLater(goesToo, 2),
        {
          type: 'event.add',
          event: {
            calendar: PERSONAL_CALENDAR,
            title: 'Call',
            description: '',
            start: `${ymd(fixtureWeek + 2 * DAY)}T19:00`,
            end: `${ymd(fixtureWeek + 2 * DAY)}T20:00`,
            availability: 'busy',
          },
        },
        hoursLater(goesBack, 3),
        { type: 'plan.budget', hours: 10 },
        { type: 'plan.budget', hours: 11 },
      ]}
    />
  ),
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.keyboard('h')
    const dialog = await body.findByRole('dialog', { name: m.history() })
    const beforeSettings = dialog.querySelector<HTMLElement>('[data-step="3"] button')
    if (!beforeSettings) throw new Error('no step before the settings')
    await userEvent.click(beforeSettings)
    await userEvent.click(within(dialog).getByRole('button', { name: m.reschedule_show() }))
    await expect(args.plan.previewTravel).toHaveBeenCalledWith(4)
    const said = () => canvasElement.ownerDocument.querySelector('[data-strip] [role="status"]')
    await waitFor(() => expect(said()).toHaveTextContent(m.history_show_nothing()))
    await expect(within(dialog).queryByRole('button', { name: m.reschedule_show() })).toBeNull()
    await expect(canvasElement.querySelector('[data-preview]')).toBeNull()

    const first = dialog.querySelector<HTMLElement>('[data-step="0"] button')
    if (!first) throw new Error('no first step')
    await userEvent.click(first)
    await userEvent.click(within(dialog).getByRole('button', { name: m.reschedule_show() }))
    await expect(args.plan.previewTravel).toHaveBeenCalledWith(1)
    const side = await waitFor(() => {
      const found = canvasElement.querySelector<HTMLElement>('[data-preview="panel"]')
      if (!found) throw new Error('no side')
      return found
    })
    await waitFor(() => expect(body.queryByRole('dialog')).toBeNull())
    await expect(side.querySelector(`[data-change-row="${CSS.escape(goesToo?.uid ?? '')}"]`)).not.toBeNull()
    await expect(within(side).getByText('Call')).toBeVisible()
    await expect(canvasElement.querySelector(`[data-proposed="${CSS.escape(goesToo?.uid ?? '')}"]`)).not.toBeNull()
    await expect(within(side).queryByRole('button', { name: m.preview_edit() })).toBeNull()

    await userEvent.click(within(side).getByRole('button', { name: m.timeline_discard() }))
    const again = await body.findByRole('dialog', { name: m.history() })
    await expect(again.querySelector('[data-strip]')).not.toBeNull()
    await userEvent.click(within(again).getByRole('button', { name: m.reschedule_show() }))
    const shown = await waitFor(() => {
      const found = canvasElement.querySelector<HTMLElement>('[data-preview="panel"]')
      if (!found) throw new Error('no side')
      return found
    })
    await expect(args.plan.travel).not.toHaveBeenCalled()
    await userEvent.click(within(shown).getByRole('button', { name: m.reschedule_apply() }))
    await expect(args.plan.travel).toHaveBeenCalledWith(1)
    await waitFor(() => expect(canvasElement.querySelector('[data-preview]')).toBeNull())
    await waitFor(() => expect(body.queryByRole('dialog')).toBeNull())
    await expect(args.plan.changeAll).not.toHaveBeenCalled()
  },
}

/**
 * Stored, the change is not worked out again on the plan it made: from **Применить** until the stored plan is on the
 * page, a session shown an hour later stays an hour later, never two.
 */
export const AStoredChangeIsNotWorkedOutAgain: Story = {
  globals: DESKTOP,
  args: {
    url: urlAt({ week: ymd(fixtureWeek), reschedule: ymd(fixtureWeek) }),
    plan: { ...meta.args.plan, changeOver: fn(async () => 'stored' as const) },
  },
  render: (args) => <Host {...args} keeps />,
  play: async ({ canvasElement, args }) => {
    await showAnHourLater(canvasElement)
    const side = await waitFor(() => {
      const found = canvasElement.querySelector<HTMLElement>('[data-preview="panel"]')
      if (!found) throw new Error('no side')
      return found
    })
    const block = canvasElement.querySelector<HTMLElement>('[data-proposed]')
    if (!block) throw new Error('no moved block')
    const uid = block.dataset.proposed ?? ''
    const shownAt = block.style.top
    const seen: string[] = []
    let watching = true
    const watch = () => {
      for (const found of canvasElement.querySelectorAll<HTMLElement>(`[data-proposed="${CSS.escape(uid)}"]`)) {
        seen.push(found.style.top)
      }
      if (watching) requestAnimationFrame(watch)
    }
    watch()
    await userEvent.click(within(side).getByRole('button', { name: m.reschedule_apply() }))
    await waitFor(() => expect(canvasElement.querySelector('[data-preview]')).toBeNull())
    watching = false
    await expect(new Set(seen)).toEqual(new Set([shownAt]))
    await expect(args.plan.changeOver).toHaveBeenCalledWith(expect.anything(), 'r0')
  },
}

/**
 * A change shown over a plan that was written since, as the Mac app marks a session done, is not stored: the panel
 * says the plan changed and **Пересчитать** brings back the form, worked out again on the plan as it is now. When
 * the page has not seen the write yet, the server refuses it and the panel says the same.
 */
const rename = (title: string): PlanChange => ({ type: 'plan.rename', title })

export const AChangeOverAnOlderPlanIsWorkedOutAgain: Story = {
  globals: DESKTOP,
  args: {
    url: urlAt({ week: ymd(fixtureWeek), reschedule: ymd(fixtureWeek) }),
    plan: { ...meta.args.plan, changeOver: fn(async () => 'stored' as const) },
  },
  render: (args) => <Host {...args} keeps />,
  play: async ({ canvasElement, args }) => {
    const body = within(canvasElement.ownerDocument.body)
    const sidePanel = async () =>
      waitFor(() => {
        const found = canvasElement.querySelector<HTMLElement>('[data-preview="panel"]')
        if (!found) throw new Error('no side')
        return found
      })
    const apply = async () =>
      userEvent.click(within(await sidePanel()).getByRole('button', { name: m.reschedule_apply() }))
    const sayStale = async () => {
      await waitFor(async () => expect(within(await sidePanel()).getByText(m.preview_stale())).toBeVisible())
      await expect(within(await sidePanel()).queryByRole('button', { name: m.reschedule_apply() })).toBeNull()
    }
    const workOutAgain = async () => {
      await userEvent.click(within(await sidePanel()).getByRole('button', { name: m.preview_recompute() }))
      await waitFor(() => expect(canvasElement.querySelector('[data-preview]')).toBeNull())
      await waitFor(() => expect(body.getByRole('dialog')).toBeVisible())
    }
    await showAnHourLater(canvasElement)
    // Not seen by the page yet: the server refuses it.
    elsewhere.write?.(rename('Marked elsewhere'), true)
    await apply()
    await sayStale()
    await expect(args.plan.changeOver).toHaveBeenCalledTimes(1)
    await workOutAgain()

    // Seen by the page while shown: the panel says so before anything is sent.
    elsewhere.write?.(rename('Read again'))
    await userEvent.click(body.getByRole('button', { name: m.reschedule_show() }))
    await sidePanel()
    elsewhere.write?.(rename('Marked elsewhere again'))
    await sayStale()
    await expect(args.plan.changeOver).toHaveBeenCalledTimes(1)
    await workOutAgain()

    await userEvent.click(body.getByRole('button', { name: m.reschedule_show() }))
    await apply()
    await waitFor(() => expect(canvasElement.querySelector('[data-preview]')).toBeNull())
    await expect(args.plan.changeOver).toHaveBeenLastCalledWith(expect.anything(), 'r3')
    await expect(args.plan.changeAll).not.toHaveBeenCalled()
  },
}

/**
 * The preview keeps its price in sight: a block that comes under a still pointer as the change is drawn lights
 * nothing, so the list stays at its top; at 1024×768 the price and the three answers are on screen, and the list alone
 * scrolls. A pointer that moves lights the pair as before.
 */
export const APreviewKeepsItsPriceInSight: Story = {
  globals: { viewport: { value: 'laptop1024', isRotated: false } },
  args: { url: urlAt({ week: ymd(fixtureWeek), reschedule: ymd(fixtureWeek) }) },
  play: async ({ canvasElement }) => {
    await showAnHourLater(canvasElement)
    const side = await waitFor(() => {
      const found = canvasElement.querySelector<HTMLElement>('[data-preview="panel"]')
      if (!found) throw new Error('no panel')
      return found
    })
    const blocks = [...canvasElement.querySelectorAll<HTMLElement>('[data-proposed]')]
    const [still, pointed] = blocks
    if (!still || !pointed) throw new Error('two pointed blocks are needed')
    still.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' }))
    // A render's time for the light to come, if it were to.
    await new Promise((resolve) => setTimeout(resolve, 100))
    await expect(side.querySelector('[data-lit]')).toBeNull()
    await expect(side.querySelector<HTMLElement>('[data-preview-list]')?.scrollTop).toBe(0)
    const head = side.querySelector<HTMLElement>('[data-preview-head]')
    await expect(head?.querySelector('[data-preview-price]')?.textContent).not.toBe('')
    await expect(head?.getBoundingClientRect().top).toBeGreaterThanOrEqual(0)
    const apply = within(side).getByRole('button', { name: m.reschedule_apply() })
    await expect(apply.getBoundingClientRect().bottom).toBeLessThanOrEqual(window.innerHeight)
    // The pointer moves onto another block: a move with a place, which the test pointer's own events lack.
    const box = pointed.getBoundingClientRect()
    const at = { bubbles: true, pointerType: 'mouse', clientX: box.x + 8, clientY: box.y + 8 }
    pointed.dispatchEvent(new PointerEvent('pointermove', at))
    await userEvent.hover(pointed)
    const uid = pointed.dataset.proposed ?? ''
    await waitFor(() =>
      expect(side.querySelector(`[data-change-row="${CSS.escape(uid)}"]`)).toHaveAttribute('data-lit'),
    )
  },
}

/** In the narrowest window with a side column, 1024 px, the whole week stands beside the preview, Monday included. */
export const AShownChangeKeepsTheWholeWeek: Story = {
  globals: { viewport: { value: 'laptop1024', isRotated: false } },
  args: { url: urlAt({ week: ymd(fixtureWeek), reschedule: ymd(fixtureWeek) }) },
  play: async ({ canvasElement }) => {
    await showAnHourLater(canvasElement)
    await waitFor(() => expect(canvasElement.querySelector('[data-preview="panel"]')).toBeVisible())
    const scroller = canvasElement.querySelector<HTMLElement>('.lc-calendar .snap-x')
    if (!scroller) throw new Error('no grid')
    await expect(scroller.scrollWidth).toBeLessThanOrEqual(scroller.clientWidth)
  },
}

/**
 * At 1024 px the side column stands beside the week with no change shown too: the columns narrow so that Monday is in
 * sight with Thursday, today, rather than the grid scrolling to today and cutting off the start of the week.
 */
export const TheWholeWeekAt1024: Story = {
  globals: { viewport: { value: 'laptop1024', isRotated: false } },
  beforeEach: clockAt(fixtureWeek + 3 * DAY + 10 * HOUR),
  play: async ({ canvasElement }) => {
    const scroller = canvasElement.querySelector<HTMLElement>('.lc-calendar .snap-x')
    const monday = scroller?.querySelector<HTMLElement>(`[data-day="${ymd(fixtureWeek)}"]`)
    if (!scroller || !monday) throw new Error('no grid or no Monday')
    await expect(scroller.scrollWidth).toBeLessThanOrEqual(scroller.clientWidth)
    await expect(monday.getBoundingClientRect().left).toBeGreaterThanOrEqual(scroller.getBoundingClientRect().left)
  },
}

/** On a phone the change is a sheet under the calendar; **Применить** stores it and the sheet goes. */
export const AShownChangeOnAPhone: Story = {
  globals: PHONE,
  args: { url: urlAt({ week: ymd(fixtureWeek), reschedule: ymd(fixtureWeek) }) },
  play: async ({ canvasElement, args }) => {
    await showAnHourLater(canvasElement)
    const sheet = await waitFor(() => {
      const found = canvasElement.querySelector<HTMLElement>('[data-preview="sheet"]')
      if (!found) throw new Error('no sheet')
      return found
    })
    await expect(sheet).toBeVisible()
    // The calendar comes into sight above the sheet, past the phone's home card.
    await waitFor(async () => {
      const grid = canvasElement.querySelector<HTMLElement>('.lc-calendar')?.getBoundingClientRect()
      await expect(grid?.top).toBeGreaterThanOrEqual(0)
      await expect(grid?.top ?? Infinity).toBeLessThan(sheet.getBoundingClientRect().top - 120)
    })
    await expect(canvasElement.querySelector<HTMLElement>('[data-preview="panel"]')).not.toBeVisible()
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth)
    await userEvent.click(within(sheet).getByRole('button', { name: m.reschedule_apply() }))
    await waitFor(() => expect(args.plan.changeAll).toHaveBeenCalled())
    await waitFor(() => expect(canvasElement.querySelector('[data-preview]')).toBeNull())
    // The old slots in the week on screen fade out where the sessions were.
    await expect(canvasElement.querySelector('[data-afterglow]')).not.toBeNull()
  },
}

/** The phone's home without its countdown, which ticks on its own. */
const homeText = (home: HTMLElement) => home.textContent.replaceAll(/\d+\s*(ч|мин)/g, '')

/**
 * On a phone the day at the top stays the day as stored while a change is shown, out of reach like the bars: a shown
 * change has moved nothing yet, so it neither moves what is next nor closes the day, and reminders keep their times.
 */
export const TheHomeKeepsTheStoredDayWhileAChangeIsShown: Story = {
  globals: PHONE,
  args: { url: urlAt({ week: ymd(fixtureWeek), reschedule: ymd(startOfDay(nowMinsk())) }) },
  play: async ({ canvasElement }) => {
    const home = canvasElement.querySelector<HTMLElement>('[data-region="home"]')
    if (!home) throw new Error('no home')
    const before = homeText(home)
    const height = Math.round(home.getBoundingClientRect().height)
    await showAnHourLater(canvasElement)
    await waitFor(() => expect(canvasElement.querySelector('[data-preview="sheet"]')).not.toBeNull())
    await expect(home.closest('[inert]')).not.toBeNull()
    await expect(homeText(home)).toBe(before)
    await expect(Math.round(home.getBoundingClientRect().height)).toBe(height)
  },
}

/** A course with three sessions from the day after tomorrow on, whatever day the stand is opened. */
// By eight in the evening at the latest: a session taken later runs past midnight, and an hour later leaves its day.
const takenAt = Math.min(nowMinsk(), startOfDay(nowMinsk()) + 20 * HOUR)
const aheadAt = (days: number, hour: number) => toLocalString(startOfDay(takenAt) + days * DAY + hour * HOUR)
const withAhead: Plan = {
  ...fixturePlan,
  events: [
    ...fixturePlan.events,
    ...[2, 3, 4].map((days, i) => ({
      uid: `ahead-${i + 1}@story`,
      calendar: 'hfllm',
      title: `Ahead (${i + 1}/3)`,
      start: aheadAt(days, 11),
      end: aheadAt(days, 12),
      description: '',
      kind: 'study' as const,
      availability: 'busy' as const,
    })),
  ],
}
const takenAhead = pullStep(withAhead, 'ahead-1@story', takenAt)
const neverAnswers = fn(async (_plan: Plan, _request: RebalanceRequest) => new Promise<RebalanceAnswer>(() => {}))

/**
 * The Mac app took «Ahead (1/3)» ahead: the planner offers, above the calendar, to re-balance the rest of its course.
 * It moves nothing by itself; its button opens Перепланировать in Re-balance mode on that course, whose preview asks
 * the solver (PL-pull-offer).
 */
export const OfferAfterTakeAhead: Story = {
  args: {
    plan: { ...meta.args.plan, view: { ...viewOf('owner', fixtureEdited), plan: withAhead } },
    abilities: { rebalance: neverAnswers },
  },
  render: (args) => <Host {...args} seed={takenAhead ? [takenAhead] : []} />,
  play: async ({ args, canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body)
    const title = m.pull_offer_title({ title: 'Ahead (1/3)' })
    const course = fixturePlan.calendars.find((c) => c.id === 'hfllm')?.name ?? ''
    await waitFor(() => expect(canvasElement.textContent).toContain(title))
    const fold = [...canvasElement.querySelectorAll<HTMLButtonElement>('button[aria-expanded="false"]')].find((b) =>
      b.textContent.includes(title),
    )
    if (fold) await userEvent.click(fold)
    await expect(args.plan.change).not.toHaveBeenCalled()
    await userEvent.click(await page.findByRole('button', { name: m.pull_offer_rebalance_course({ course }) }))
    await page.findByRole('dialog')
    await waitFor(() =>
      expect(neverAnswers).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ calendar: 'hfllm' })),
    )
  },
}

// A weekday no holiday of the fixture keeps closed: taking the day off away has to open it, whatever day the stand runs.
const freedDay = ymd(
  [2, 3, 4, 5, 6, 7, 8]
    .map((days) => startOfDay(takenAt) + days * DAY)
    .find((t) => weekday(t) % 6 !== 0 && !blockedDays(withAhead).has(ymd(t))) ?? takenAt,
)
const freedAsks = fn(async (_plan: Plan, _request: RebalanceRequest) => new Promise<RebalanceAnswer>(() => {}))

/**
 * A day off taken away opens its day for study, and no session moves onto it by itself: the planner says which day
 * opened and offers the re-balance from today, with nothing left as it is (TA-opened-offer).
 */
export const OfferAfterADayIsOpened: Story = {
  args: {
    plan: { ...meta.args.plan, view: { ...viewOf('owner', fixtureEdited), plan: withAhead } },
    abilities: { rebalance: freedAsks },
  },
  render: (args) => (
    <Host {...args} keeps seed={[{ type: 'day.save', entry: { id: 'day-freed', kind: 'off', from: freedDay } }]} />
  ),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body)
    const offer = m.opened_offer({ days: daysText([freedDay]), count: 1 })
    await waitFor(() => expect(elsewhere.write).not.toBeNull())
    await expect(canvasElement.textContent).not.toContain(offer)
    elsewhere.write?.({ type: 'day.remove', id: 'day-freed' })
    await waitFor(() => expect(canvasElement.textContent).toContain(offer))
    const fold = [...canvasElement.querySelectorAll<HTMLButtonElement>('button[aria-expanded="false"]')].find((b) =>
      b.textContent.includes(offer),
    )
    if (fold) await userEvent.click(fold)
    await userEvent.click(await page.findByRole('button', { name: m.opened_offer_rebalance() }))
    await page.findByRole('dialog')
    await waitFor(() =>
      expect(freedAsks).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ from: ymd(takenAt) })),
    )
    await expect(freedAsks).not.toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ freeze: 'week' }))
  },
}

/**
 * The bars that wait for an answer above the calendar stay where they are from the change shown to its landing, only
 * out of reach while it is shown: the calendar never moves under the preview or its fading rings.
 */
export const TheCalendarStaysPutFromShowToLanded: Story = {
  globals: DESKTOP,
  args: {
    url: urlAt({ week: ymd(fixtureWeek), reschedule: ymd(fixtureWeek) }),
    plan: {
      ...meta.args.plan,
      view: { ...viewOf('owner', fixtureEdited), plan: withAhead },
      changeOver: fn(async () => 'stored' as const),
    },
    abilities: { rebalance: neverAnswers },
  },
  render: (args) => <Host {...args} keeps seed={takenAhead ? [takenAhead] : []} />,
  play: async ({ canvasElement }) => {
    const calendar = canvasElement.querySelector<HTMLElement>('.lc-calendar')
    if (!calendar) throw new Error('no calendar')
    const offer = m.pull_offer_title({ title: 'Ahead (1/3)' })
    await waitFor(() => expect(canvasElement.textContent).toContain(offer))
    const before = Math.round(calendar.getBoundingClientRect().top)
    await showAnHourLater(canvasElement)
    const side = await waitFor(() => {
      const found = canvasElement.querySelector<HTMLElement>('[data-preview="panel"]')
      if (!found) throw new Error('no side')
      return found
    })
    await expect(Math.round(calendar.getBoundingClientRect().top)).toBe(before)
    await expect(canvasElement.textContent).toContain(offer)
    await expect(canvasElement.querySelector('[data-notices]')?.closest('[inert]')).not.toBeNull()
    const tops: number[] = []
    let watching = true
    const watch = () => {
      if (canvasElement.querySelector('[data-landed]')) tops.push(Math.round(calendar.getBoundingClientRect().top))
      if (watching) requestAnimationFrame(watch)
    }
    watch()
    await userEvent.click(within(side).getByRole('button', { name: m.reschedule_apply() }))
    await waitFor(() => expect(canvasElement.querySelector('[data-landed]')).not.toBeNull())
    await waitFor(() => expect(canvasElement.querySelector('[data-landed]')).toBeNull(), { timeout: 3000 })
    watching = false
    await expect(tops.length).toBeGreaterThan(0)
    await expect(new Set(tops)).toEqual(new Set([before]))
    await expect(Math.round(calendar.getBoundingClientRect().top)).toBe(before)
    await expect(canvasElement.querySelector('[data-notices]')?.closest('[inert]')).toBeNull()
  },
}

/**
 * The focus follows a shown change: to the panel's heading once the form steps aside, back to the button the form was
 * opened from after **Отбросить**, and to the first block that moved after **Применить**. A polite status says the
 * change is shown, dropped or stored.
 */
export const FocusFollowsAShownChange: Story = {
  globals: DESKTOP,
  beforeEach: () => clockAt(fixtureNow)(),
  args: {
    url: urlAt({}),
    plan: {
      ...meta.args.plan,
      view: { ...viewOf('owner', fixtureEdited), plan: withAhead },
      changeOver: fn(async () => 'stored' as const),
    },
  },
  render: (args) => <Host {...args} keeps />,
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body)
    const said = () => canvasElement.querySelector('[data-announce="preview"]')?.textContent ?? ''
    const showFromMenu = async () => {
      const more = await page.findByRole('button', { name: m.reschedule() })
      await userEvent.click(more)
      await userEvent.click(await page.findByRole('button', { name: m.reschedule_hour_later() }))
      await userEvent.click(page.getByRole('button', { name: m.reschedule_show() }))
      const shown = await waitFor(() => {
        const found = canvasElement.querySelector<HTMLElement>('[data-preview="panel"]')
        if (!found) throw new Error('no side')
        return found
      })
      return { more, shown }
    }
    const { more, shown } = await showFromMenu()
    const heading = shown.querySelector('h2')
    const count = shown.querySelectorAll('[data-change-row]').length
    await waitFor(() => expect(document.activeElement).toBe(heading))
    await waitFor(() => expect(said()).toBe(m.preview_said_shown({ count })))

    await userEvent.click(within(shown).getByRole('button', { name: m.timeline_discard() }))
    await waitFor(() => expect(document.activeElement).toBe(more))
    await waitFor(() => expect(said()).toBe(m.preview_said_dropped()))

    const again = await showFromMenu()
    await userEvent.click(within(again.shown).getByRole('button', { name: m.reschedule_apply() }))
    await waitFor(() => expect(document.activeElement?.hasAttribute('data-landed')).toBe(true))
    await waitFor(() => expect(said()).toBe(m.preview_said_stored({ count })))
  },
}

/** Every course with a deadline has its last two open sessions three days after it, so the runway says it is late. */
const lateEverywhere: Plan = (() => {
  const late = new Map<string, string>()
  for (const calendar of fixturePlan.calendars) {
    const day = deadlineOf(fixturePlan, calendar.id)
    if (!day) continue
    const open = fixturePlan.events.filter((e) => e.calendar === calendar.id && isSession(e) && !e.done)
    for (const e of open.slice(-2)) late.set(e.uid, addDays(day, 3))
  }
  return {
    ...fixturePlan,
    events: fixturePlan.events.map((e) => {
      const day = late.get(e.uid)
      return day ? { ...e, start: `${day}T${e.start.slice(11)}`, end: `${day}T${e.end.slice(11)}` } : e
    }),
  }
})()

/**
 * A late plan beside the page title: the line says how late and offers **Перепланировать**; when the line is narrow
 * its words go under the days, and the page never scrolls sideways, so the way to fix it and the chevron stay on screen.
 */
const lateLineAt = (viewport: string): Story => ({
  globals: { viewport: { value: viewport, isRotated: false } },
  args: { plan: { ...meta.args.plan, view: { ...viewOf('owner', fixtureEdited), plan: lateEverywhere } } },
  beforeEach: () => {
    localStorage.removeItem(RUNWAY_KEY)
    return clockAt(fixtureNow)()
  },
  play: async ({ canvasElement }) => {
    const heading = region(canvasElement, 'heading')
    if (!heading) throw new Error('no heading')
    const line = await within(heading).findByRole('region', { name: (name) => name.length > 0 })
    const reschedule = within(line)
      .getAllByRole('button')
      .find((button) => button.textContent === m.reschedule())
    if (!reschedule) throw new Error('no way to reschedule on the line')
    const chevron = within(line).getByRole('button', { name: m.runway_expand() })
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(document.documentElement.clientWidth)
    for (const button of [reschedule, chevron]) {
      const box = button.getBoundingClientRect()
      await expect(box.left).toBeGreaterThanOrEqual(0)
      await expect(box.right).toBeLessThanOrEqual(document.documentElement.clientWidth)
    }
  },
})

export const ALateLineFitsAt1024: Story = lateLineAt('laptop1024')

export const ALateLineFitsAt1440: Story = lateLineAt('laptop1440')

const conflictDay = (n: number) => `2026-12-${String(7 + n).padStart(2, '0')}`
const conflictSession = (n: number): PlanEvent => ({
  ...openSession,
  uid: `adk-${n}@learning-curve`,
  title: `ADK: tools (${n}/3)`,
  calendar: 'certs',
  start: `${conflictDay(n)}T14:00`,
  end: `${conflictDay(n)}T15:00`,
  kind: 'study',
  availability: 'busy',
})
/** Monday ten in the morning, three sessions of one course on Tuesday to Thursday, a week with room to spare */
const CONFLICT_NOW = parseLocal('2026-12-07T10:00')
const conflictPlan: Plan = {
  ...fixturePlan,
  meta: { ...fixturePlan.meta, weeklyBudgetHours: 12, holidays: [] },
  events: [conflictSession(1), conflictSession(2), conflictSession(3)],
}
const landedMeeting = { title: 'Budget review', s: parseLocal('2026-12-09T14:30'), e: parseLocal('2026-12-09T15:30') }
const conflictsAccepted = fn(async (_changes: readonly PlanChange[]) => {})
const conflictsKept = fn(async (_key: string) => {})

/**
 * A meeting of another calendar landed on an open session: the notices say so in one line, and opened they hold one
 * calm question with the nearest place. Another time steps to the next place, and Accept stores an ordinary edit of
 * the session, so the question is gone and Undo has a step to take back (CF-offer, CF-accept).
 */
export const AMeetingLandedOnASession: Story = {
  globals: DESKTOP,
  beforeEach: () => {
    conflictsAccepted.mockClear()
    return clockAt(CONFLICT_NOW)()
  },
  args: {
    plan: { ...keepingIn(conflictsAccepted), view: { ...viewOf('owner', fixtureEdited), plan: conflictPlan } },
    abilities: {
      conflicts: {
        load: async () =>
          conflictsAccepted.mock.calls.length > 0 ? [] : conflictOffers(conflictPlan, [landedMeeting], CONFLICT_NOW),
        keep: conflictsKept,
      },
    },
    url: urlAt({ week: '2026-12-07', view: 'week' }),
  },
  render: (args) => <Host {...args} keeps />,
  play: async ({ canvasElement }) => {
    const notices = region(canvasElement, 'notices')
    if (!notices) throw new Error('no notices')
    const [first, second] = conflictOffers(conflictPlan, [landedMeeting], CONFLICT_NOW).flatMap((o) => o.slots)
    if (!first || !second) throw new Error('the plan offers fewer than two places')
    const fold = await within(notices).findByRole('button', { expanded: false })
    await expect(fold).toHaveTextContent(m.conflict_title_one({ session: 'ADK: tools (2/3)' }))
    await userEvent.click(fold)
    const question = await waitFor(() => {
      const found = notices.querySelector<HTMLElement>('[data-conflict]')
      if (!found) throw new Error('no question')
      return found
    })
    const asks = (slot: { s: number }) =>
      m.conflict_move({
        meeting: landedMeeting.title,
        session: 'ADK: tools (2/3)',
        when: `${fmtDay(slot.s)} ${hm(slot.s)}`,
      })
    await expect(question).toHaveTextContent(asks(first))
    await userEvent.click(within(question).getByRole('button', { name: m.conflict_other() }))
    await expect(question).toHaveTextContent(asks(second))
    await userEvent.click(within(question).getByRole('button', { name: m.conflict_accept() }))
    await waitFor(() =>
      expect(conflictsAccepted).toHaveBeenCalledWith([
        {
          type: 'event.patch',
          uid: 'adk-2@learning-curve',
          patch: { start: toLocalString(second.s), end: toLocalString(second.e) },
        },
      ]),
    )
    await waitFor(() => expect(notices.querySelector('[data-conflict]')).toBeNull())
  },
}

const BRIEFED = 'certs-016@learning-curve'
const noteWritten = (key: string, markdown: string, updated: string): SessionNote => ({
  key,
  markdown,
  created: updated,
  updated,
  revision: 1,
})
/** The part before the briefed one left where to start, and the lab before it left a question with its answer. */
const briefNotes = (): NotesSource => ({
  notes: [
    noteWritten('certs-014@learning-curve', '## Дальше\n\n- начать с деплоя в Cloud Run\n', '2026-12-01T12:00:00.000Z'),
    noteWritten(
      'certs-015@learning-curve',
      '## Вопросы\n\n- Зачем отдельный сервисный аккаунт?\n  → Права ограничены его ролью.\n',
      '2026-12-02T10:00:00.000Z',
    ),
  ],
  canWrite: true,
  save: async (key, markdown) =>
    Promise.resolve({ ok: true, note: noteWritten(key, markdown, '2026-12-02T14:00:00.000Z') }),
  append: fn(async (uid: string) => Promise.resolve(noteWritten(uid, '', '2026-12-02T14:00:00.000Z'))),
  recall: fn(async (_uid: string, key: string) => Promise.resolve(noteWritten(key, '', '2026-12-02T14:00:00.000Z'))),
  previewImport: async () => Promise.resolve([]),
  applyImport: async () => Promise.resolve([]),
})

/**
 * Before the next session the card shows what to start with: the module's link, the part before it, and the person's
 * own question; Start is the button under it. Marking the session done asks one question, which the answer fills
 * into the session's note, under Next. A skipped question is not asked again for that session.
 */
export const TodayBriefsThenAsksOnce: Story = {
  globals: DESKTOP,
  args: { abilities: { notes: briefNotes(), focus: fn() } },
  beforeEach: () => {
    localStorage.removeItem(DEBRIEF_SETTLED_KEY)
    const restore = clockAt(parseLocal('2026-12-03T11:00'))()
    return () => {
      restore()
      localStorage.removeItem(DEBRIEF_SETTLED_KEY)
    }
  },
  play: async ({ args, canvasElement }) => {
    const card = within(canvasElement.querySelector<HTMLElement>('[data-panel="next"]') ?? canvasElement)
    await expect(await card.findByRole('link', { name: m.open_module() }, { timeout: 5000 })).toBeVisible()
    const last = within(canvasElement).getByRole('region', { name: m.notes_from_last_time() })
    await expect(last).toHaveTextContent('начать с деплоя в Cloud Run')
    const asked = within(canvasElement).getByRole('region', { name: m.recall_title() })
    await expect(asked).toHaveTextContent('Зачем отдельный сервисный аккаунт?')
    await userEvent.click(
      within(canvasElement).getAllByRole('button', { name: m.focus_start_this() })[0] ?? canvasElement,
    )
    await expect(args.abilities?.focus).toHaveBeenCalledWith(BRIEFED, true)

    await userEvent.click(within(canvasElement).getAllByRole('button', { name: m.mark_done() })[0] ?? canvasElement)
    const dialog = within(canvasElement.ownerDocument.body).getByRole('dialog')
    await userEvent.click(await within(dialog).findByRole('button', { name: m.mark_done() }))
    const field = await within(canvasElement).findByRole('textbox', { name: m.debrief_hardest() })
    await userEvent.type(field, 'про роль аккаунта{Enter}')
    await expect(args.abilities?.notes?.append).toHaveBeenCalledWith(
      BRIEFED,
      'next',
      'про роль аккаунта',
      expect.any(String),
    )
    await waitFor(() => expect(within(canvasElement).queryByRole('textbox', { name: m.debrief_hardest() })).toBeNull())
  },
}
