import { fmtDay, fmtHours, fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { DAY, HOUR, mondayOf, parseLocal, shownPlan, toLocalString, type Plan, type PlanEvent } from '@lc/plan-domain'
import { fixtureNow, fixturePlan } from '@lc/plan-domain/fixtures'
import { spentReport, studyHoursOffer } from '@lc/plan-domain/insights'
import { knowledgeMap } from '@lc/plan-domain/notes'
import { asRead, changedInThisTheme, clearIconsOnly, fakeFullscreen, paintingStored } from '@lc/ui/testing'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState, type ComponentProps } from 'react'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import { planSummary } from '../../../shared/lib'
import { CARD_ID } from '../../../shared/ui'
import { DashboardPage } from './DashboardPage'

/** Keeps `expanded` and the open card the way the app keeps them in the URL. */
function Host(props: ComponentProps<typeof DashboardPage>) {
  const [expanded, setExpanded] = useState(props.expanded ?? false)
  const [card, setCard] = useState(props.card)
  return (
    <DashboardPage
      {...props}
      expanded={expanded}
      onExpandedChange={(next) => {
        props.onExpandedChange?.(next)
        setExpanded(next)
      }}
      card={card}
      onCardChange={(next) => setCard(next ?? undefined)}
    />
  )
}

const DETAIL_KEY = 'learning-curve:progress-detail'

/** Keeps Подробно as the story needs it for the story's time, and the browser's own as it was after. */
const detailIs = (open: boolean) => () => {
  const was = localStorage.getItem(DETAIL_KEY)
  if (open) localStorage.setItem(DETAIL_KEY, '1')
  else localStorage.removeItem(DETAIL_KEY)
  return () => {
    if (was === null) localStorage.removeItem(DETAIL_KEY)
    else localStorage.setItem(DETAIL_KEY, was)
  }
}

/** A message told with the count 77 as a pattern for any count. */
const counted = (phrase: string) => new RegExp(phrase.replaceAll(/[.*+?^${}()|[\]\\]/g, '\\$&').replace('77', '\\d+'))

/** The first deadline brought to 20 December, before the last of the course's sessions */
const tightPlan: Plan = {
  ...fixturePlan,
  events: fixturePlan.events.map((e) =>
    e.calendar === 'certs' && e.kind === 'milestone' ? { ...e, start: '2026-12-20T00:00', end: '2026-12-20T00:00' } : e,
  ),
}

const meta = {
  title: 'Dashboard/Page/DashboardPage',
  component: DashboardPage,
  parameters: { layout: 'fullscreen' },
  args: { plan: fixturePlan, now: fixtureNow, onExpandedChange: fn() },
  argTypes: { plan: { control: false } },
  render: (args) => <Host {...args} />,
  beforeEach: detailIs(true),
} satisfies Meta<typeof DashboardPage>

export default meta
type Story = StoryObj<typeof meta>

/**
 * The page as the app renders it at `/dashboard`. The app leaves `now` out and the page follows the clock; the
 * story pins it so the picture does not depend on the day it is opened.
 */
export const Default: Story = {}

/**
 * The page opens on one plain statement of how the week stands with the course's finish, and the charts wait under
 * Подробно, closed; opening them is remembered by the browser, and a link to a card opens them (PRG-answer, PRG-detail).
 */
export const OpensOnTheAnswer: Story = {
  beforeEach: detailIs(false),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement)
    const answer = await page.findByRole('group', { name: m.dash_answer() })
    await expect(answer).toBeVisible()
    await expect(answer.querySelectorAll('p').length).toBeGreaterThan(1)
    // The plan-wide distance is on its tile under Detail, never in the answer.
    await expect(answer.textContent).not.toMatch(counted(m.gap_late({ count: 77 })))
    await expect(answer.textContent).not.toContain(m.dash_in_hours({ hours: '' }).trim())
    const detail = page.getByText(m.dash_detail()).closest('details')
    await expect(detail).not.toHaveAttribute('open')
    await expect(page.getByRole('heading', { level: 3, name: m.dash_streak() })).not.toBeVisible()
    await userEvent.click(page.getByText(m.dash_detail()))
    await expect(page.getByRole('heading', { level: 3, name: m.dash_streak() })).toBeVisible()
    await expect(localStorage.getItem(DETAIL_KEY)).toBe('1')
  },
}

/**
 * A week on track in a course that will not make its deadline: the answer names the course, the day it ends and the
 * last day it may, so it never says less than the forecast under it (PRG-answer).
 */
export const OnTrackThisWeekButLateForTheDeadline: Story = {
  args: { plan: tightPlan, now: fixtureNow },
  play: async ({ canvasElement }) => {
    const answer = await within(canvasElement).findByRole('group', { name: m.dash_answer() })
    await expect(answer).toHaveTextContent(m.dash_answer_on_track())
    await expect(answer).toHaveTextContent(asRead(fmtDay(parseLocal('2026-12-19T00:00'))))
  },
}

/**
 * With quiet mode on nothing on the page reads as a verdict: no lateness word, no ▲ or ▼, no red text, no Catch up, and
 * the answer states the week's hours alone; the dates behind them stay, said as distances from the target (PRG-quiet).
 */
export const Quiet: Story = {
  args: { plan: { ...fixturePlan, meta: { ...fixturePlan.meta, quiet: true } } },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement)
    await expect(await page.findByRole('group', { name: m.dash_answer() })).toHaveTextContent(/\d/)
    const text = canvasElement.textContent
    for (const phrase of [m.gap_late({ count: 77 }), m.forecast_late({ count: 77 })]) {
      await expect(text).not.toMatch(counted(phrase))
    }
    await expect(text).not.toMatch(/[▲▼]/)
    await expect(canvasElement.querySelectorAll('.text-today-ink')).toHaveLength(0)
    await expect(page.queryByRole('button', { name: m.catchup() })).toBeNull()
    const distance = [m.gap_quiet_after({ count: 77 }), m.gap_quiet_before({ count: 77 })].map(counted)
    await expect(distance.some((pattern) => pattern.test(text)) || text.includes(m.gap_quiet_on())).toBe(true)
  },
}

/**
 * With the streak turned off in Settings its card is gone from Habits, the Sessions tile links to the courses instead,
 * and the weeks card stands alone (REW-streak-off).
 */
export const StreakOff: Story = {
  args: { plan: { ...fixturePlan, meta: { ...fixturePlan.meta, streak: { off: true } } } },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement)
    await expect(await page.findByRole('heading', { level: 3, name: m.dash_outcomes() })).toBeVisible()
    await expect(page.queryByRole('heading', { level: 3, name: m.dash_streak() })).toBeNull()
    await expect(canvasElement.querySelector(`a[href="#${CARD_ID.streak}"]`)).toBeNull()
  },
}

/**
 * The weekly numbers as a table: the week on screen today is marked, and a week that has not come shows no "0 h
 * done".
 */
export const DataTableMarksThisWeek: Story = {
  play: async ({ canvasElement }) => {
    const summary = await within(canvasElement).findByText(m.dash_table())
    await userEvent.click(summary)
    const table = summary.closest('details')?.querySelector('table')
    const current = table?.querySelectorAll('tr[aria-current="date"]') ?? []
    await expect(current).toHaveLength(1)
    await expect(current[0]).toHaveTextContent(m.dash_today())
    const last = table?.querySelector('tbody tr:last-child td:nth-of-type(3)')
    await expect(last).toHaveTextContent('—')
  },
}

/**
 * The cards stand under four headings, each a region of its own: **Сейчас**, the tiles and the hours spent; **Темп и сроки**, the
 * forecast, the burn-up, the courses, the module overruns and the sessions against the plan; **Что я знаю**, the
 * topics by how solid they stand; **Привычки**, the streak, the weeks, the weekly load, where you study and the table
 * of weeks. Each card is a heading a level below.
 */
export const SectionsUnderHeadings: Story = {
  args: { knowledge: knowledgeMap(fixturePlan, [], fixtureNow) },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement)
    const sections = [m.dash_section_now(), m.dash_section_pace(), m.dash_section_know(), m.dash_section_habits()]
    const titles = page.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)
    await expect(titles).toEqual([fixturePlan.meta.title, ...sections])
    const region = (name: string) => within(page.getByRole('region', { name }))
    await expect(region(m.dash_section_now()).getByText(m.dash_progress())).toBeVisible()
    const cards = {
      [m.dash_section_now()]: [m.dash_spent()],
      [m.dash_section_pace()]: [
        m.dash_odds_title(),
        m.dash_forecast_title(),
        m.dash_burnup(),
        m.dash_courses(),
        m.dash_strip_title(),
        m.dash_trend_title(),
      ],
      [m.dash_section_know()]: [m.know_title()],
      [m.dash_section_habits()]: [m.dash_streak(), m.dash_outcomes(), m.dash_weekly(), m.dash_hours_title()],
    }
    for (const [section, names] of Object.entries(cards)) {
      for (const name of names) {
        await expect(region(section).getByRole('heading', { level: 3, name })).toBeInTheDocument()
      }
    }
    await expect(region(m.dash_section_pace()).getByText(m.dash_modules_title())).toBeInTheDocument()
    await expect(region(m.dash_section_habits()).getByText(m.dash_table())).toBeInTheDocument()
  },
}

/**
 * From 1500 px the cards of a section stand two to a row where they pair, each pair one height; the tiles keep the
 * whole width. A narrower window keeps one column.
 */
export const CardsPairUpOnAWideWindow: Story = {
  globals: { viewport: { value: 'desktop', isRotated: false } },
  play: async ({ canvasElement }) => {
    const page = pageOf(canvasElement)
    const card = (title: string) => {
      const section = within(page).getByRole('heading', { level: 3, name: title }).closest('section')
      if (!section) throw new Error(`No card is titled ${title}`)
      return section.getBoundingClientRect()
    }
    const pairs = [
      [m.dash_forecast_title(), m.dash_burnup()],
      [m.dash_strip_title(), m.dash_trend_title()],
      [m.dash_streak(), m.dash_outcomes()],
    ]
    for (const [first = '', second = ''] of pairs) {
      const [left, right] = [card(first), card(second)]
      if (window.innerWidth >= 1500) {
        await expect(right.top, second).toBe(left.top)
        await expect(right.height, second).toBe(left.height)
        await expect(right.left, second).toBeGreaterThan(left.right)
      } else {
        await expect(right.top, second).toBeGreaterThanOrEqual(left.bottom)
      }
    }
    if (window.innerWidth >= 1500) {
      const drawing = await within(page).findByRole('img', { name: m.dash_burnup() })
      const below = card(m.dash_burnup()).bottom - drawing.getBoundingClientRect().bottom
      await expect(below, 'the burn-up fills its card').toBeLessThan(40)
    }
    const tiles = within(page).getAllByText(m.dash_progress()).at(0)?.closest('.grid')
    const padding =
      Number.parseFloat(getComputedStyle(page).paddingLeft) + Number.parseFloat(getComputedStyle(page).paddingRight)
    await expect(tiles?.getBoundingClientRect().width).toBeCloseTo(page.getBoundingClientRect().width - padding, 0)
  },
}

const heightOf = (svg: HTMLElement) => svg.getBoundingClientRect().height

/**
 * A chart opens across the window from the button in its corner, drawn taller than on the page, with its table open
 * under it; Esc closes it and the focus is back on the button (PRG-card-large).
 */
export const ACardOpensLarge: Story = {
  play: async ({ canvasElement }) => {
    const page = within(canvasElement)
    const small = heightOf(await page.findByRole('img', { name: m.dash_weekly() }))
    const open = page.getByRole('button', { name: m.dash_card_expand({ title: m.dash_weekly() }) })
    await userEvent.click(open)
    const dialog = within(await page.findByRole('dialog', { name: m.dash_weekly() }))
    const large = await dialog.findByRole('img', { name: m.dash_weekly() })
    await waitFor(() => expect(heightOf(large)).toBeGreaterThan(small))
    // It fades in.
    await waitFor(() => expect(dialog.getByRole('table')).toBeVisible())
    // The first Esc puts the readout of the chart away, the next one closes the card.
    large.focus()
    await userEvent.keyboard('{Escape}')
    await expect(dialog.getByRole('table')).toBeVisible()
    await userEvent.click(dialog.getByRole('button', { name: m.close() }))
    await waitFor(() => expect(page.queryByRole('dialog')).toBeNull())
    await waitFor(() => expect(open).toHaveFocus())
  },
}

/** Every card under Подробно has the button; the tiles lead to the cards instead (PRG-card-every). */
export const EveryCardOpensLarge: Story = {
  args: { knowledge: knowledgeMap(fixturePlan, [], fixtureNow) },
  play: async ({ canvasElement }) => {
    const titles = await within(canvasElement).findAllByRole('heading', { level: 3 })
    const missing = titles.filter((title) => !title.closest('section')?.querySelector('[data-card]'))
    await expect(missing.map((title) => title.textContent)).toEqual([])
    await expect(titles.length).toBeGreaterThan(8)
  },
}

const PERIOD_KEY = 'learning-curve:progress-period'

/** The period of the hours spent is one choice for the page and the card opened large, and the browser keeps it (PRG-spent-period). */
export const KeepsThePeriod: Story = {
  beforeEach: () => {
    const opened = detailIs(true)()
    const was = localStorage.getItem(PERIOD_KEY)
    localStorage.setItem(PERIOD_KEY, 'year')
    return () => {
      opened()
      if (was === null) localStorage.removeItem(PERIOD_KEY)
      else localStorage.setItem(PERIOD_KEY, was)
    }
  },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement)
    const year = await page.findByRole('button', { name: m.dash_spent_year() })
    await waitFor(() => expect(year).toHaveAttribute('aria-pressed', 'true'))
    await userEvent.click(page.getByRole('button', { name: m.dash_card_expand({ title: m.dash_spent() }) }))
    const dialog = within(await page.findByRole('dialog', { name: m.dash_spent() }))
    await userEvent.click(dialog.getByRole('button', { name: m.dash_spent_month() }))
    await expect(year).toHaveAttribute('aria-pressed', 'false')
    await expect(localStorage.getItem(PERIOD_KEY)).toBe('month')
  },
}

/**
 * The count beside the hours spent opens the sessions they were counted from, and a week of the table opens all of its
 * own, over the card where that is opened large; a session leads to the planner (PRG-sessions-behind).
 */
export const ANumberOpensItsSessions: Story = {
  args: { onOpenSession: fn() },
  play: async ({ args, canvasElement }) => {
    const page = within(canvasElement)
    await userEvent.click(await page.findByRole('button', { name: m.dash_spent_all() }))
    const all = spentReport(fixturePlan, fixtureNow, 'all')
    const [count] = page.getAllByRole('button', {
      name: new RegExp(`^${m.dash_spent_sessions({ count: all.sessions })}`),
    })
    if (!count) throw new Error('The total does not open its sessions')
    await userEvent.click(count)
    const list = await page.findByRole('dialog')
    await expect(within(list).getAllByRole('listitem')).toHaveLength(all.sessions)
    await expect(list).toHaveTextContent(asRead(fmtHours(all.spent)))
    await userEvent.click(within(list).getByRole('button', { name: m.close() }))
    await waitFor(() => expect(count).toHaveFocus())

    await userEvent.click(page.getByRole('button', { name: m.dash_card_expand({ title: m.dash_table() }) }))
    const card = within(await page.findByRole('dialog', { name: m.dash_table() }))
    const week = `${fmtShort(mondayOf(fixtureNow))} – ${fmtShort(mondayOf(fixtureNow) + 6 * DAY)}`
    const title = m.dash_list_title({ dates: week })
    await userEvent.click(card.getByRole('button', { name: title }))
    const sessions = within(await page.findByRole('dialog', { name: title }))
    await expect(sessions.getAllByText(m.dash_list_ahead()).length).toBeGreaterThan(0)
    const [first] = within(sessions.getByRole('list')).getAllByRole('button')
    if (!first) throw new Error('The week lists no session')
    await userEvent.click(first)
    await expect(args.onOpenSession).toHaveBeenCalledOnce()
  },
}

/** The address can name the card, and a table that is folded on the page is open in it (PRG-card-address). */
export const ACardOpensFromTheAddress: Story = {
  args: { card: 'table' },
  beforeEach: detailIs(false),
  play: async ({ canvasElement }) => {
    const dialog = await within(canvasElement).findByRole('dialog', { name: m.dash_table() })
    await waitFor(() => expect(within(dialog).getByRole('table')).toBeVisible())
  },
}

// The browser's full screen as the story sees it; set up anew before each story that uses it.
let screen: ReturnType<typeof fakeFullscreen> | null = null
const withScreen = () => {
  screen = fakeFullscreen()
  return screen.restore
}

const pageOf = (canvasElement: HTMLElement) => {
  const page = canvasElement.firstElementChild
  if (!(page instanceof HTMLElement)) throw new Error('The page is not rendered')
  return page
}

/**
 * The page has no header of its own: the app's bar names it and holds Expand and Full screen. It still says what it
 * is to a screen reader.
 */
export const NoHeaderOfItsOwn: Story = {
  play: async ({ canvasElement }) => {
    const page = within(canvasElement)
    await expect(page.queryByRole('banner')).toBeNull()
    await expect(page.getByRole('heading', { level: 1, name: m.dashboard() })).toBeInTheDocument()
    await expect(page.queryByRole('button', { name: m.expand() })).toBeNull()
    await expect(page.queryByRole('button', { name: m.fullscreen() })).toBeNull()
  },
}

/** The page starts with the plan's name and the line about it, as the other top pages do. */
export const ShowsThePlanHeading: Story = {
  play: async ({ canvasElement }) => {
    const page = within(canvasElement)
    await expect(page.getByRole('heading', { level: 2, name: fixturePlan.meta.title })).toBeVisible()
    await expect(page.getByText(planSummary(fixturePlan))).toBeVisible()
  },
}

/**
 * Expand gives the charts the whole window: the page is no longer held to a column in the middle, and the plan's
 * name and end stay above the charts, beside Collapse, which brings the page back.
 */
export const ExpandSpreadsTheCharts: Story = {
  play: async ({ args, canvasElement }) => {
    const page = within(canvasElement)
    await page.findByText(fixturePlan.meta.title, { exact: false })
    await userEvent.keyboard('e')
    await expect(args.onExpandedChange).toHaveBeenCalledWith(true)
    await waitFor(() => expect(getComputedStyle(pageOf(canvasElement)).maxWidth).toBe('none'))
    await expect(page.getByText(fixturePlan.meta.title, { exact: false })).toBeVisible()
    await userEvent.click(page.getByRole('button', { name: m.collapse() }))
    await expect(args.onExpandedChange).toHaveBeenLastCalledWith(false)
    await waitFor(() => expect(page.queryByRole('button', { name: m.collapse() })).toBeNull())
  },
}

/** Expanded, the bar with the plan's name and Collapse stays at the top while the charts scroll under it. */
export const ExpandedKeepsItsBar: Story = {
  args: { expanded: true },
  play: async ({ canvasElement }) => {
    const collapse = within(canvasElement).getByRole('button', { name: m.collapse() })
    window.scrollTo(0, document.documentElement.scrollHeight)
    await waitFor(() => expect(window.scrollY).toBeGreaterThan(200))
    await expect(collapse.getBoundingClientRect().top).toBeGreaterThanOrEqual(0)
    await expect(collapse.getBoundingClientRect().bottom).toBeLessThan(80)
    window.scrollTo(0, 0)
  },
}

/** Full screen lays the page out as Expand does, across the whole screen; leaving it brings the page back. */
export const FullScreen: Story = {
  beforeEach: withScreen,
  play: async ({ canvasElement }) => {
    const page = within(canvasElement)
    await page.findByText(fixturePlan.meta.title, { exact: false })
    await userEvent.keyboard('{Shift>}F{/Shift}')
    await expect(screen?.calls.requests).toBe(1)
    await expect(page.queryByRole('button', { name: m.expand() })).toBeNull()
    await userEvent.click(await page.findByRole('button', { name: m.fullscreen_exit() }))
    await expect(screen?.calls.exits).toBe(1)
    await waitFor(() => expect(page.queryByRole('button', { name: m.fullscreen_exit() })).toBeNull())
  },
}

/** The planner's keys work here too: E expands, Shift + F fills the screen. */
export const ExpandAndFullScreenByKeys: Story = {
  beforeEach: withScreen,
  play: async ({ args, canvasElement }) => {
    await within(canvasElement).findByText(fixturePlan.meta.title, { exact: false })
    await userEvent.keyboard('e')
    await expect(args.onExpandedChange).toHaveBeenCalledWith(true)
    await userEvent.keyboard('{Shift>}F{/Shift}')
    await expect(screen?.calls.requests).toBe(1)
  },
}

/** In the icons-only mode Collapse and Exit full screen keep their icons, named in their tooltips. */
export const IconsOnly: Story = {
  args: { expanded: true },
  // As the app's head script sets it.
  beforeEach: () => {
    document.documentElement.setAttribute('data-icons', 'only')
    return clearIconsOnly
  },
  play: async ({ canvasElement }) => {
    const collapse = within(canvasElement).getByRole('button', { name: m.collapse() })
    await expect(within(collapse).getByText(m.collapse()).getBoundingClientRect().width).toBeLessThanOrEqual(1)
  },
}

/** No chart, legend or tip paints a calendar's stored colour as it is, in the theme in use. */
export const NoMarkPaintsTheStoredColour: Story = {
  render: (args) => {
    const color = changedInThisTheme()
    return <Host {...args} plan={{ ...args.plan, calendars: args.plan.calendars.map((c) => ({ ...c, color })) }} />
  },
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(canvasElement.querySelector('svg')).not.toBeNull())
    await expect(paintingStored(canvasElement, changedInThisTheme())).toEqual([])
  },
}

/** A done session the stopwatch measured from `began` in `calendar`, planned at an hour */
const measuredIn = (calendar: string, began: string): PlanEvent => ({
  uid: `measured-${calendar}-${began}@learning-curve`,
  calendar,
  title: `Measured ${began.slice(5)}`,
  start: began,
  end: toLocalString(parseLocal(began) + HOUR),
  description: '',
  kind: 'study',
  availability: 'busy',
  done: true,
  measured: true,
  began,
  actual: 50,
})
const hiddenMeasured: Plan = {
  ...fixturePlan,
  calendars: fixturePlan.calendars.map((c) => (c.id === 'hfllm' ? { ...c, hidden: true } : c)),
  events: [
    ...fixturePlan.events,
    measuredIn('certs', '2026-11-16T09:40'),
    measuredIn('certs', '2026-11-17T20:30'),
    measuredIn('hfllm', '2026-11-18T07:10'),
    measuredIn('hfllm', '2026-11-19T22:00'),
  ],
}

/**
 * Where you study counts a hidden course's measured sessions too, as Settings does: the study windows hold every
 * course, so the two say the same numbers while the charts leave the hidden course out.
 */
export const StudyHoursCountHiddenCourses: Story = {
  args: { plan: hiddenMeasured },
  play: async ({ canvasElement }) => {
    const whole = studyHoursOffer(hiddenMeasured, fixtureNow)
    await expect(whole.measured).toBeGreaterThan(studyHoursOffer(shownPlan(hiddenMeasured), fixtureNow).measured)
    const heading = await within(canvasElement).findByRole('heading', { name: m.dash_hours_title() })
    const card = heading.closest('section')
    if (!card) throw new Error('No card around the heading')
    await expect(
      within(card).getByText(m.study_hours_outside({ outside: whole.outside, measured: whole.measured }), {
        exact: false,
      }),
    ).toBeInTheDocument()
  },
}
