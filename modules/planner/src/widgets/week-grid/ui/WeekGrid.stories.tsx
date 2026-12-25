import { fmtDuration } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import {
  DAY,
  groupOf,
  isSession,
  mondayOf,
  occurrences,
  parseLocal,
  startOfDay,
  toLocalString,
  ymd,
  type EventKind,
  type GroupShift,
  type Occurrence,
  type Plan,
  type PlanEvent,
} from '@lc/plan-domain'
import { fixtureNow, fixturePlan, fixtureWeek, itemAt } from '@lc/plan-domain/fixtures'
import type { OtherEvent } from '@lc/plan-domain/sync'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState, type ComponentProps } from 'react'
import { expect, fireEvent, fn, userEvent, waitFor, within } from 'storybook/test'

import { sittingLabel } from '../../../shared/ui'
import { SNAP } from '../model/group'
import { WeekGrid } from './WeekGrid'

const week = (monday: number) => occurrences(fixturePlan, monday, monday + 7 * DAY, new Set())
const coursesWeek = mondayOf(parseLocal('2027-01-11'))

const meta = {
  title: 'Planner/Widgets/WeekGrid',
  component: WeekGrid,
  args: {
    plan: fixturePlan,
    weekStart: fixtureWeek,
    items: week(fixtureWeek),
    now: fixtureNow,
    onSelect: fn(),
    onMove: fn(),
    onRemove: fn(),
    onCreate: fn(),
  },
  argTypes: { plan: { control: false }, items: { control: false } },
} satisfies Meta<typeof WeekGrid>

export default meta
type Story = StoryObj<typeof meta>

/** Only the hours around the week's events are drawn. */
export const Default: Story = {}

/** All 24 hours in a box that scrolls, opened at the first event. */
export const FullDay: Story = { args: { fullDay: true } }

const weekItems = week(fixtureWeek)
const firstOf = (kind: string) => weekItems.find((o) => o.kind === kind && !o.done)
const [quizAt, examAt] = weekItems.filter((o) => o.kind === 'study' && !o.done)
const retyped = (o: Occurrence, kind: EventKind): Occurrence => ({ ...o, kind })
const asTests = weekItems.map((o) => (o === quizAt ? retyped(o, 'quiz') : o === examAt ? retyped(o, 'exam') : o))

/** A quiz and an exam wear the ring of a lab. */
export const CheckpointsAreRinged: Story = {
  args: { items: asTests },
  play: async ({ canvasElement }) => {
    const lab = firstOf('lab')
    if (!lab || !quizAt || !examAt) throw new Error('the week has no lab or no two open sessions')
    const cards = [lab, quizAt, examAt].map((o) => cardOf(canvasElement, `${o.uid}-${o.s}`))
    // The ring is drawn in each course's colour, so it is the inset shadow that is compared, not the colour.
    const rings = cards.map((card) => (card ? getComputedStyle(card).boxShadow.endsWith('inset') : false))
    await expect(rings).toEqual([true, true, true])
  },
}

const HOUR_MS = 3_600_000
const HOUR_PX = 56
const firstHour = Math.min(8, ...week(fixtureWeek).map((o) => new Date(o.s).getUTCHours()))
const scrollerOf = (root: HTMLElement) =>
  [...root.querySelectorAll<HTMLElement>('div')].find((el) => getComputedStyle(el).overflowY === 'auto')
/** A card shorter than its hours, as next to the side panel: the grid scrolls inside it. */
const inShortCard: Story['decorators'] = [
  (Story) => (
    <div style={{ height: 200 }}>
      <Story />
    </div>
  ),
]

/** A week that holds today opens with the hour before now at the top, so what is next is on screen. */
export const OpensAtNow: Story = {
  globals: { viewport: { value: 'desktop', isRotated: false } },
  decorators: inShortCard,
  args: { now: fixtureWeek + 2 * DAY + 11.5 * HOUR_MS },
  play: async ({ canvasElement }) => {
    const scroller = scrollerOf(canvasElement)
    await waitFor(() => expect(scroller?.scrollTop).toBeGreaterThan(0))
    // 10:00 is the top hour: the hour before now.
    await expect(scroller?.scrollTop).toBe((10 - firstHour) * HOUR_PX)
  },
}

/** Another week has no now to open at: it starts at its first hour. */
export const AnotherWeekOpensAtItsFirstHour: Story = {
  globals: { viewport: { value: 'desktop', isRotated: false } },
  decorators: inShortCard,
  args: { now: fixtureWeek + 16 * DAY + 11.5 * HOUR_MS },
  play: async ({ canvasElement }) => {
    const scroller = scrollerOf(canvasElement)
    await expect(scroller?.scrollHeight).toBeGreaterThan(scroller?.clientHeight ?? 0)
    await expect(scroller?.scrollTop).toBe(0)
  },
}

/** Stands in for the page's week buttons: the same grid is shown the next week. */
function WeekAfter(props: ComponentProps<typeof WeekGrid>) {
  const [weekStart, setWeekStart] = useState(props.weekStart)
  return (
    <>
      <button type="button" data-next aria-label={m.next_period()} onClick={() => setWeekStart(weekStart + 7 * DAY)} />
      <div style={{ height: 200 }}>
        <WeekGrid {...props} weekStart={weekStart} items={week(weekStart)} />
      </div>
    </>
  )
}

/** Going from the week with now to the next one starts that week at its first hour, not at this week's hour. */
export const NextWeekStartsAtItsFirstHour: Story = {
  globals: { viewport: { value: 'desktop', isRotated: false } },
  args: { now: fixtureWeek + 2 * DAY + 11.5 * HOUR_MS },
  render: (args) => <WeekAfter {...args} />,
  play: async ({ canvasElement }) => {
    const scroller = scrollerOf(canvasElement)
    await waitFor(() => expect(scroller?.scrollTop).toBeGreaterThan(0))
    const next = canvasElement.querySelector<HTMLElement>('[data-next]')
    if (!next) throw new Error('No button to the next week')
    await userEvent.click(next)
    await waitFor(() => expect(scrollerOf(canvasElement)?.scrollTop).toBe(0))
  },
}

/** A busier week in January with sessions of three courses. */
export const ThreeCourses: Story = {
  args: { weekStart: coursesWeek, items: week(coursesWeek), now: coursesWeek + 2 * DAY },
}

/** Without the three edit callbacks an event can only be opened. */
export const ReadOnly: StoryObj<typeof WeekGrid> = {
  args: { onMove: undefined, onRemove: undefined, onCreate: undefined },
}

/**
 * An event that is being created: pressing on an empty part of a day and dragging draws it, and while its form is
 * open the page passes it back as `draft`, so the dashed block follows the title and the times typed there.
 */
export const Drafting: Story = {
  args: {
    draft: {
      s: fixtureWeek + 2 * DAY + 15 * 3_600_000,
      e: fixtureWeek + 2 * DAY + 17 * 3_600_000,
      title: 'Deep work',
      calendar: 'personal',
    },
  },
}

/** A new event of whole days is drawn in the all-day row, once on each of its days, and never in the hours. */
export const DraftingAllDay: Story = {
  args: {
    draft: { s: fixtureWeek + 2 * DAY, e: fixtureWeek + 5 * DAY, title: 'Поездка', calendar: 'personal', allDay: true },
  },
  play: async ({ canvasElement }) => {
    const drawn = [...canvasElement.querySelectorAll('[data-draft]')]
    await expect(drawn.map((chip) => chip.closest('[data-day]')?.getAttribute('data-day'))).toEqual(
      [2, 3, 4].map((n) => ymd(fixtureWeek + n * DAY)),
    )
    for (const chip of drawn) {
      await expect(chip).toHaveTextContent('Поездка')
      await expect(chip.closest('[data-column]')).toBeNull()
    }
  },
}

/** The event whose dialog is open carries a ring, so it can be found next to the docked dialog. */
export const SelectedEvent: Story = {
  args: {
    selectedKey: week(fixtureWeek)
      .filter((o) => !o.allDay)
      .map((o) => `${o.uid}-${o.s}`)[0],
  },
}

/** One day as a single wide column: `weekStart` is that day and `dayCount` is 1. */
export const OneDay: Story = {
  args: {
    weekStart: fixtureWeek + DAY,
    dayCount: 1,
    items: week(fixtureWeek).filter((o) => o.s >= fixtureWeek + DAY && o.s < fixtureWeek + 2 * DAY),
  },
}

/** Monday to Friday on a larger time scale: 84 px to the hour instead of 56. */
export const WorkWeekZoomed: Story = {
  args: { dayCount: 5, hourHeight: 84, items: week(fixtureWeek).filter((o) => o.s < fixtureWeek + 5 * DAY) },
}

/** A second clock in the hour column: here Warsaw, two hours behind the plan's Minsk time. */
export const SecondZone: Story = { args: { secondZone: { label: 'Warsaw', shift: -2 * 3_600_000 } } }

/**
 * Busy time of the person's own calendar, passed as `busy`: grey hatched blocks behind the events, with a strip at
 * the edge of the day where an event covers one, and a chip in the all-day row for a day that is taken whole.
 */
export const OwnCalendar: Story = {
  args: {
    fullDay: true,
    busy: [
      { title: 'Standup', s: fixtureWeek + 9.5 * 3_600_000, e: fixtureWeek + 10 * 3_600_000 },
      { title: 'Planning', s: fixtureWeek + DAY + 18 * 3_600_000, e: fixtureWeek + DAY + 20 * 3_600_000 },
      { title: '', s: fixtureWeek + 2 * DAY + 13 * 3_600_000, e: fixtureWeek + 2 * DAY + 14.5 * 3_600_000 },
      { title: 'Day off', s: fixtureWeek + 3 * DAY, e: fixtureWeek + 4 * DAY, allDay: true },
    ],
  },
}

/** Where the plan can be changed, a whole busy day of the person's calendar is a button that keeps it as time away. */
export const AWholeBusyDayIsKeptAsTimeAway: Story = {
  args: {
    busy: [{ title: 'Day off', s: fixtureWeek + 3 * DAY, e: fixtureWeek + 4 * DAY, allDay: true }],
    onKeepAway: fn(),
  },
  play: async ({ args, canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: m.away_keep({ title: 'Day off' }) }))
    await expect(args.onKeepAway).toHaveBeenCalledWith(expect.objectContaining({ title: 'Day off', allDay: true }))
  },
}

/** An Outlook calendar shown beside the plan: its events in its own colour, read-only */
const otherLayer = (onOpen: (event: OtherEvent) => void) => ({
  events: [
    { title: 'Стендап', s: fixtureWeek + 9.5 * HOUR_MS, e: fixtureWeek + 10 * HOUR_MS, calendar: 'outlook/main' },
    {
      title: 'Обед',
      s: fixtureWeek + DAY + 13 * HOUR_MS,
      e: fixtureWeek + DAY + 14 * HOUR_MS,
      free: true,
      calendar: 'outlook/main',
    },
    {
      title: 'Конференция',
      s: fixtureWeek + 4 * DAY,
      e: fixtureWeek + 5 * DAY,
      allDay: true,
      calendar: 'outlook/main',
    },
  ],
  colorOf: () => '#e3008c',
  nameOf: () => 'Calendar',
  onOpen,
})

/**
 * Events of an account calendar shown beside the plan: a light block in the calendar's colour behind the plan's events,
 * with a bar at its start; a free one only outlined; a whole day as a chip in the all-day row. Each opens its
 * read-only card; none is moved, picked or drawn over.
 */
export const OtherCalendars: Story = {
  args: { fullDay: true, others: otherLayer(fn()) },
  play: async ({ args, canvasElement }) => {
    const grid = within(canvasElement)
    const standup = grid.getByRole('button', {
      name: m.others_event({ title: 'Стендап', time: '09:30–10:00', calendar: 'Calendar' }),
    })
    await userEvent.click(standup)
    await expect(args.others?.onOpen).toHaveBeenCalledWith(expect.objectContaining({ title: 'Стендап' }))
    await expect(args.onCreate).not.toHaveBeenCalled()
    await expect(
      grid.getByRole('button', {
        name: m.others_event({ title: 'Конференция', time: m.all_day(), calendar: 'Calendar' }),
      }),
    ).toBeVisible()
    await expect(canvasElement.querySelectorAll('[data-other]')).toHaveLength(3)
  },
}

/** The hours drawn reach an evening event of an other calendar, as they reach the plan's own. */
export const OtherCalendarsReachTheHours: Story = {
  args: {
    others: {
      ...otherLayer(fn()),
      events: [
        {
          title: 'Ужин',
          s: fixtureWeek + 2 * DAY + 21 * HOUR_MS,
          e: fixtureWeek + 2 * DAY + 22 * HOUR_MS,
          calendar: 'outlook/main',
        },
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const dinner = m.others_event({ title: 'Ужин', time: '21:00–22:00', calendar: 'Calendar' })
    await expect(within(canvasElement).getByRole('button', { name: dinner })).toBeInTheDocument()
  },
}

/**
 * A night flight reaches the hours only by its start on its first day and its end on its last, so the week does not
 * open from midnight to midnight for it; a free event at night reaches nothing.
 */
export const OtherCalendarsReachOnlyTheirEnds: Story = {
  args: {
    others: {
      ...otherLayer(fn()),
      events: [
        {
          title: 'Рейс',
          s: fixtureWeek + 2 * DAY + 22 * HOUR_MS,
          e: fixtureWeek + 3 * DAY + 6 * HOUR_MS,
          calendar: 'outlook/main',
        },
        {
          title: 'Будильник',
          s: fixtureWeek + 2 * HOUR_MS,
          e: fixtureWeek + 3 * HOUR_MS,
          free: true,
          calendar: 'outlook/main',
        },
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const grid = within(canvasElement)
    const flight = m.others_event({ title: 'Рейс', time: '22:00–06:00', calendar: 'Calendar' })
    // Its evening on Wednesday and its morning on Thursday.
    await expect(grid.getAllByRole('button', { name: flight })).toHaveLength(2)
    await expect(grid.getByText('06:00')).toBeInTheDocument()
    await expect(grid.queryByText('01:00')).toBeNull()
    await expect(grid.queryByText('03:00')).toBeNull()
  },
}

/** Minutes logged for two finished sessions of the fixture week: one ended early, one ran over. */
const LOGGED: Record<string, number> = { 'certs-011@learning-curve': 40, 'certs-014@learning-curve': 90 }
const loggedPlan: Plan = {
  ...fixturePlan,
  events: fixturePlan.events.map((e) => {
    const actual = LOGGED[e.uid]
    return actual === undefined ? e : { ...e, actual }
  }),
}

/**
 * A finished session with its real time logged shows what happened: one that ended 15 minutes or more early is drawn
 * to its real end with the slot it left outlined (PL-early-end), a session that ran over gets a hatched tail, and a
 * timer next to the times says how long it took.
 */
export const RealTime: Story = {
  args: { plan: loggedPlan, items: occurrences(loggedPlan, fixtureWeek, fixtureWeek + 7 * DAY, new Set()) },
  play: async ({ canvasElement }) => {
    const times = within(canvasElement)
      .getAllByRole('button')
      .map((button) => button.textContent)
    await expect(times.filter((text) => text.includes(`12:00–12:40${fmtDuration(40 * 60_000)}`))).toHaveLength(1)
    await expect(canvasElement.querySelectorAll('[data-freed]')).toHaveLength(1)
    await expect(times.filter((text) => text.includes(`13:00–14:00${fmtDuration(90 * 60_000)}`))).toHaveLength(1)
  },
}

/** A grid whose events turn done when clicked, as they do from the event dialog. */
function DoneOnClick(props: ComponentProps<typeof WeekGrid>) {
  const [plan, setPlan] = useState(fixturePlan)
  return (
    <WeekGrid
      {...props}
      plan={plan}
      items={occurrences(plan, fixtureWeek, fixtureWeek + 7 * DAY, new Set())}
      onSelect={(o) =>
        setPlan({ ...plan, events: plan.events.map((e) => (e.uid === o.uid ? { ...e, done: true } : e)) })
      }
    />
  )
}
const open = itemAt(week(fixtureWeek).filter((o) => isSession(o) && !o.done && !o.allDay))

/**
 * An event marked done gets its check with a spring and a glow that fades, once: events that were done already stay
 * still. With reduced motion neither moves.
 */
export const JustDone: Story = {
  render: (args) => <DoneOnClick {...args} />,
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('.lc-done-pop')).toBeNull()
    const card = canvasElement.querySelector<HTMLElement>(`[data-key="${open.uid}-${open.s}"]`)
    await expect(card).not.toBeNull()
    if (!card) return
    await userEvent.click(card)
    await expect(card.querySelector('.lc-done-pop')).not.toBeNull()
    await expect(card.querySelector('.lc-done-glow')).not.toBeNull()
    await expect(canvasElement.querySelectorAll('.lc-done-pop')).toHaveLength(1)
    await waitFor(() => expect(card.querySelector('.lc-done-pop')).toBeNull(), { timeout: 2500 })
  },
}

const carried = itemAt(fixturePlan.events.filter((e) => isSession(e) && parseLocal(e.end) < fixtureWeek))
const dropIn = fn<(start: number) => void>()

/**
 * A missed session dragged in from the backlog: the slot under the pointer shows where it lands, with its title and
 * its length, and letting go gives that start.
 */
export const DropIn: Story = {
  args: { carried, onDropIn: dropIn },
  play: async ({ canvasElement }) => {
    const wednesday = ymd(fixtureWeek + 2 * DAY)
    const column = canvasElement.querySelector<HTMLElement>(`[data-day="${wednesday}"]`)
    await expect(column).not.toBeNull()
    if (!column) return
    const clientY = column.getBoundingClientRect().y + 120
    await fireEvent.dragOver(column, { clientY, dataTransfer: new DataTransfer() })
    const preview = canvasElement.querySelector('[data-draft]')
    await expect(preview?.textContent).toContain(carried.title.slice(0, 12))
    await fireEvent.drop(column, { clientY, dataTransfer: new DataTransfer() })
    await expect(dropIn).toHaveBeenCalledOnce()
    const [start] = dropIn.mock.calls[0] ?? []
    await expect(start === undefined ? '' : ymd(start)).toBe(wednesday)
    await expect(canvasElement.querySelector('[data-draft]')).toBeNull()
  },
}

const moved = fn<NonNullable<ComponentProps<typeof WeekGrid>['onMove']>>()

/**
 * An event held above the first hour drawn makes the day longer, an hour at a time, so it can be moved to an early
 * morning without the full day.
 */
export const PastTheHours: Story = {
  args: { onMove: moved },
  play: async ({ canvasElement }) => {
    const firstLabel = () => canvasElement.querySelector('.rounded-bl-2xl > span')?.textContent ?? ''
    const before = firstLabel()
    const cards = [...canvasElement.querySelectorAll<HTMLElement>('[data-day] button[data-key]')].filter(
      (card) => card.closest<HTMLElement>('[data-day]')?.style.height,
    )
    const card = cards.toSorted((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).at(0)
    await expect(card).toBeDefined()
    if (!card) return
    const { x, y } = card.getBoundingClientRect()
    const pointer = { pointerId: 1, pointerType: 'mouse', button: 0, clientX: x + 20 }
    await fireEvent.pointerDown(card, { ...pointer, clientY: y + 10 })
    await fireEvent.pointerMove(card, { ...pointer, clientY: y })
    await fireEvent.pointerMove(card, { ...pointer, clientY: 0 })
    // The labels name every hour after the first one drawn: the earliest is earlier now.
    await waitFor(() => expect(firstLabel() < before).toBe(true), { timeout: 2000 })
    await fireEvent.pointerUp(card, { ...pointer, clientY: 0 })
    await expect(moved).toHaveBeenCalledOnce()
    const [occurrence, slot] = moved.mock.calls[0] ?? []
    await expect(slot && occurrence && slot.s < occurrence.s && slot.e - slot.s === occurrence.e - occurrence.s).toBe(
      true,
    )
    await expect(firstLabel() < before).toBe(true)
  },
}

const MINUTE = 60_000
const ROOT = 'certs-011@learning-curve'
const SECOND = 'sitting-2@learning-curve'
const THIRD = 'sitting-3@learning-curve'
/** An ordinary session of the fixture week, Monday 13:00 */
const ORDINARY = 'certs-012@learning-curve'

/**
 * The fixture plan where the session `root` stopped unfinished after 25 minutes, went on for 20 more in a second
 * sitting and has a third of 15 minutes booked: "45 of 60 min".
 */
function sittingsOf(root: string, second: string, third: string): Plan {
  const first = itemAt(fixturePlan.events.filter((e) => e.uid === root))
  const sitting = (uid: string, start: string, minutes: number, fields: Partial<PlanEvent>): PlanEvent => ({
    ...first,
    uid,
    start,
    end: toLocalString(parseLocal(start) + minutes * MINUTE),
    from: root,
    done: false,
    ...fields,
  })
  return {
    ...fixturePlan,
    events: [
      ...fixturePlan.events.map((e) => (e.uid === root ? { ...e, done: true, actual: 25, unfinished: true } : e)),
      sitting(SECOND, second, 30, { done: true, actual: 20 }),
      sitting(THIRD, third, 15, {}),
    ],
  }
}
const keyAt = (plan: Plan, uid: string) => {
  const event = itemAt(plan.events.filter((e) => e.uid === uid))
  return `${uid}-${parseLocal(event.start)}`
}
const cardOf = (canvas: HTMLElement, key: string) => canvas.querySelector<HTMLElement>(`[data-key="${key}"]`)
/** "Part 2 of 3" with any numbers */
const partText = () => new RegExp(m.sitting_part({ index: 0, count: 0 }).replaceAll('0', String.raw`\d+`))

/** Monday's session, a second sitting on Tuesday evening, a third booked on Thursday. */
const linked = sittingsOf(ROOT, '2026-12-01T18:00', '2026-12-03T16:00')
const linkedGroup = groupOf(linked, SECOND)
const cardsOf = (canvas: HTMLElement, plan: Plan, uids: string[]) => uids.map((uid) => cardOf(canvas, keyAt(plan, uid)))

/**
 * The sittings of one session carry a strip across the top, the bar of the whole session with their own stretch
 * strongest, and say which part they are where a repeat shows its icon. An ordinary session looks as it always did.
 */
export const SittingsLinked: Story = {
  args: { plan: linked, items: occurrences(linked, fixtureWeek, fixtureWeek + 7 * DAY, new Set()) },
  play: async ({ canvasElement }) => {
    await expect(linkedGroup).not.toBeNull()
    if (!linkedGroup) return
    const cards = cardsOf(canvasElement, linked, [ROOT, SECOND, THIRD])
    const strips = cards.map((card) => card?.querySelector('[role="img"]')?.getAttribute('aria-label'))
    await expect(strips).toEqual([1, 2, 3].map(() => sittingLabel(linkedGroup)))
    const parts = cards.map((card) => card?.textContent.match(partText())?.[0])
    await expect(parts).toEqual([1, 2, 3].map((index) => m.sitting_part({ index, count: 3 })))
    const ordinary = cardOf(canvasElement, keyAt(linked, ORDINARY))
    await expect(ordinary?.querySelector('[role="img"]')).toBeNull()
    await expect(ordinary?.textContent).not.toMatch(partText())
  },
}

/**
 * A selected sitting draws the thread of its session: its other sittings outlined and numbered in order, a dashed
 * line through them in the calendar's colour, and every other event faded.
 */
export const SittingsThread: Story = {
  args: { ...SittingsLinked.args, selectedKey: keyAt(linked, SECOND) },
  play: async ({ canvasElement }) => {
    const sisters = cardsOf(canvasElement, linked, [ROOT, THIRD]).map((card) => card?.dataset.thread)
    await expect(sisters).toEqual(['sister', 'sister'])
    await expect(cardOf(canvasElement, keyAt(linked, SECOND))).not.toHaveAttribute('data-thread')
    const ordinary = cardOf(canvasElement, keyAt(linked, ORDINARY))
    await expect(ordinary).toHaveAttribute('data-thread', 'faded')
    await expect(ordinary?.querySelector('[role="img"]')).toBeNull()
    // The thread reads where the cards are once the grid is laid out, a frame after it is mounted.
    await waitFor(() =>
      expect([...canvasElement.querySelectorAll('[data-sitting-thread] text')].map((t) => t.textContent)).toEqual([
        '1',
        '2',
        '3',
      ]),
    )
  },
}

/**
 * The session began on the Friday before, and it is the second part of its topic (Friday 12:00 is the first): Monday's
 * sitting is `2b`, and the edge says two more are earlier.
 */
const acrossWeeks = sittingsOf('certs-010@learning-curve', '2026-11-30T18:00', '2026-12-03T16:00')

/**
 * Hovering a sitting draws the thread, and the events outside the shown days are a marker at the edge of the grid,
 * joined to `2b` by the dashed link of its session. Focus from the keyboard draws it the same way.
 */
export const SittingsAcrossWeeks: Story = {
  args: { plan: acrossWeeks, items: occurrences(acrossWeeks, fixtureWeek, fixtureWeek + 7 * DAY, new Set()) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const third = cardOf(canvasElement, keyAt(acrossWeeks, THIRD))
    await expect(third).not.toBeNull()
    if (!third) return
    const earlier = m.sitting_earlier({ count: 2 })
    await expect(canvas.queryByText(earlier)).toBeNull()
    await userEvent.hover(third)
    await expect(await canvas.findByText(earlier)).toBeInTheDocument()
    await expect(canvas.queryByText(m.sitting_later({ count: 1 }))).toBeNull()
    const markers = [...canvasElement.querySelectorAll('[data-sitting-thread] text')].map((t) => t.textContent)
    await expect(markers).toEqual(['2b', '2c'])
    const links = [...canvasElement.querySelectorAll('[data-sitting-thread] [data-thread-link]')]
    await expect(links.map((link) => link.hasAttribute('stroke-dasharray'))).toEqual([true, true])
    await userEvent.unhover(third)
    await waitFor(() => expect(canvas.queryByText(earlier)).toBeNull())
    third.focus()
    await expect(await canvas.findByText(earlier)).toBeInTheDocument()
  },
}

/**
 * A sitting clicked with the mouse gets the focus back when its dialog is closed with the mouse, and keeps it after
 * the pointer leaves: that focus does not hold the thread, only focus from the keyboard does.
 */
export const SittingClicked: Story = {
  args: { ...SittingsAcrossWeeks.args },
  play: async ({ canvasElement }) => {
    const third = cardOf(canvasElement, keyAt(acrossWeeks, THIRD))
    await expect(third).not.toBeNull()
    if (!third) return
    const thread = () => canvasElement.querySelector('[data-sitting-thread]')
    await userEvent.click(third)
    await waitFor(() => expect(thread()).not.toBeNull())
    // The dialog takes the focus, then gives it back as a browser does after a mouse click: not focus-visible. A
    // simulated click cannot say so, the browser takes its events for script.
    third.blur()
    third.focus({ focusVisible: false })
    await expect(third).toHaveFocus()
    await userEvent.unhover(third)
    await waitFor(() => expect(thread()).toBeNull())
  },
}

/** Monday's session, a second sitting beside Tuesday's 12:00 session and a short third on Thursday */
const crowded = sittingsOf(ROOT, '2026-12-01T12:15', '2026-12-03T16:00')
/** The words of a card's part mark */
function partWords(card: HTMLElement | null): HTMLElement {
  if (!card) throw new Error('No card')
  return within(card).getByText(partText())
}
/** How far below the top of its card the first line of a card's title starts, px */
function titleDrop(card: HTMLElement | null): number {
  const title = card?.querySelector('b')
  if (!card || !title) throw new Error('No card or no title')
  const range = document.createRange()
  range.selectNodeContents(title)
  const [line] = range.getClientRects()
  if (!line) throw new Error('The title has no line')
  return line.top - card.getBoundingClientRect().top
}

/**
 * Columns of 130 px, the width of a week beside the side panel, and two sittings in a lane of half of one: the part
 * mark is the link icon alone, its words left to a screen reader, so the title keeps the first line.
 */
export const SittingsInNarrowCards: Story = {
  args: { plan: crowded, items: occurrences(crowded, fixtureWeek, fixtureWeek + 7 * DAY, new Set()) },
  decorators: [
    (Story) => (
      <div style={{ width: 52 + 7 * 130 }}>
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const cards = cardsOf(canvasElement, crowded, [ROOT, SECOND, THIRD])
    const all = [true, true, true]
    await expect(cards.map((card) => card?.querySelector('svg') !== null)).toEqual(all)
    await expect(cards.map((card) => partWords(card).getBoundingClientRect().width <= 1)).toEqual(all)
    await expect(cards.map((card) => titleDrop(card) < 10)).toEqual(all)
  },
}

/** Where a card has the room, the part mark says which part it is. */
export const SittingsInWideCards: Story = {
  args: {
    plan: crowded,
    weekStart: fixtureWeek + DAY,
    dayCount: 1,
    items: occurrences(crowded, fixtureWeek + DAY, fixtureWeek + 2 * DAY, new Set()),
  },
  decorators: [
    (Story) => (
      <div style={{ width: 640 }}>
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const words = partWords(cardOf(canvasElement, keyAt(crowded, SECOND)))
    await expect(words.getBoundingClientRect().width).toBeGreaterThan(40)
    await expect(words).toHaveTextContent(m.sitting_part({ index: 2, count: 3 }))
  },
}

/** Monday's session stopped unfinished, nothing booked: a session of one sitting */
const lone: Plan = {
  ...fixturePlan,
  events: fixturePlan.events.map((e) => (e.uid === ROOT ? { ...e, actual: 25, unfinished: true } : e)),
}

/**
 * A session of one sitting, selected, keeps its strip and its mark, and draws no thread: there is no other sitting to
 * join it to, so the rest of the week is not faded for it.
 */
export const LoneSittingSelected: Story = {
  args: {
    plan: lone,
    items: occurrences(lone, fixtureWeek, fixtureWeek + 7 * DAY, new Set()),
    selectedKey: keyAt(lone, ROOT),
  },
  play: async ({ canvasElement }) => {
    const card = cardOf(canvasElement, keyAt(lone, ROOT))
    await expect(card?.querySelector('[role="img"]')).not.toBeNull()
    await expect(card?.textContent).toMatch(partText())
    await expect(canvasElement.querySelector('[data-thread]')).toBeNull()
    await expect(canvasElement.querySelector('[data-sitting-thread]')).toBeNull()
  },
}

/** The three parts of one topic in the fixture week: Tuesday 13:00, then Thursday 12:00 and 13:00 */
const TOPIC = ['certs-014@learning-curve', 'certs-016@learning-curve', 'certs-017@learning-curve']
/** The course's session before the topic, the lab between its parts and the lab after it */
const TOPIC_BEFORE = 'certs-013@learning-curve'
const TOPIC_BETWEEN = 'certs-015@learning-curve'
const TOPIC_AFTER = 'certs-018@learning-curve'
/** Saturday's buffer, of another calendar */
const ELSEWHERE = 'journey-002@learning-curve'
const threadOf = (canvas: HTMLElement) => canvas.querySelector('[data-sitting-thread]')

/**
 * The parts of one topic differ only in their counter, so a card keeps it whole at any width and cuts the topic: at
 * 130 px a column, the mark of each part is inside its card. A session that is the whole of its topic has none.
 */
export const APartKeepsItsMark: Story = {
  decorators: [
    (Story) => (
      <div style={{ width: 52 + 7 * 130 }}>
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const cards = cardsOf(canvasElement, fixturePlan, TOPIC)
    const marks = cards.map((card) => card?.querySelector<HTMLElement>('[data-part]') ?? null)
    await expect(marks.map((mark) => mark?.textContent)).toEqual(['1/3', '2/3', '3/3'])
    const inside = marks.map((mark, i) => {
      const card = cards[i]?.getBoundingClientRect()
      const box = mark?.getBoundingClientRect()
      return (
        card !== undefined && box !== undefined && box.width > 0 && box.right <= card.right && box.left >= card.left
      )
    })
    await expect(inside).toEqual([true, true, true])
    // A screen reader still hears the title as it is written.
    await expect(cards.map((card) => card?.querySelector('b')?.textContent.endsWith('/3)'))).toEqual([true, true, true])
    await expect(cardOf(canvasElement, keyAt(fixturePlan, ROOT))?.querySelector('[data-part]')).toBeNull()
  },
}

/**
 * A selected part draws the thread of its topic: the other parts ringed and numbered in order on a whole line, a
 * hairline to the course's session before the topic and after it, the rest of the course at full strength and every
 * other calendar faded.
 */
export const TopicThread: Story = {
  args: { selectedKey: keyAt(fixturePlan, itemAt(TOPIC.slice(1))) },
  play: async ({ canvasElement }) => {
    const states = (uids: string[]) => cardsOf(canvasElement, fixturePlan, uids).map((card) => card?.dataset.thread)
    await expect(states(TOPIC)).toEqual(['sister', undefined, 'sister'])
    await expect(states([TOPIC_BEFORE, TOPIC_BETWEEN, TOPIC_AFTER])).toEqual([undefined, undefined, undefined])
    await expect(states([ELSEWHERE])).toEqual(['faded'])
    await waitFor(() =>
      expect([...(threadOf(canvasElement)?.querySelectorAll('text') ?? [])].map((t) => t.textContent)).toEqual([
        '1',
        '2',
        '3',
      ]),
    )
    await waitFor(() => expect(threadOf(canvasElement)?.querySelectorAll('[data-thread-lead]')).toHaveLength(2))
    const links = [...(threadOf(canvasElement)?.querySelectorAll('[data-thread-link]') ?? [])]
    await expect(links).toHaveLength(2)
    await expect(links.map((link) => link.hasAttribute('stroke-dasharray'))).toEqual([false, false])
    // The first part is left by its right edge for Thursday; the second and third are stacked, joined down the edge.
    const first = cardOf(canvasElement, keyAt(fixturePlan, itemAt(TOPIC)))?.getBoundingClientRect()
    const exit = threadOf(canvasElement)?.querySelector('[data-thread-exit]')?.getBoundingClientRect()
    await expect(threadOf(canvasElement)?.querySelectorAll('[data-thread-exit]')).toHaveLength(1)
    await expect(Math.abs((exit?.left ?? 0) + (exit?.width ?? 0) / 2 - (first?.right ?? -99))).toBeLessThan(1.5)
  },
}

/** The second half of the topic's second part, split in two on Thursday: 12:00–12:30 and 12:30–13:00 */
const SPLIT = 'split-2b@learning-curve'
const splitTopic: Plan = (() => {
  const second = itemAt(fixturePlan.events.filter((e) => e.uid === itemAt(TOPIC.slice(1))))
  return {
    ...fixturePlan,
    events: [
      ...fixturePlan.events.map((e) => (e.uid === second.uid ? { ...e, end: '2026-12-03T12:30' } : e)),
      { ...second, uid: SPLIT, start: '2026-12-03T12:30', from: second.uid },
    ],
  }
})()

/**
 * A part split in two stays in its topic's thread: a selected half rings the other parts and its sister half, the
 * circles name the part (`2a`, `2b`), the halves are joined by a dashed link and the parts by the whole line.
 */
export const SplitPartInItsTopic: Story = {
  args: {
    plan: splitTopic,
    items: occurrences(splitTopic, fixtureWeek, fixtureWeek + 7 * DAY, new Set()),
    selectedKey: keyAt(splitTopic, SPLIT),
  },
  play: async ({ canvasElement }) => {
    const states = (uids: string[]) => cardsOf(canvasElement, splitTopic, uids).map((card) => card?.dataset.thread)
    await expect(states([...TOPIC, SPLIT])).toEqual(['sister', 'sister', 'sister', undefined])
    await expect(states([TOPIC_BEFORE, TOPIC_BETWEEN, TOPIC_AFTER])).toEqual([undefined, undefined, undefined])
    await expect(states([ELSEWHERE])).toEqual(['faded'])
    await waitFor(() =>
      expect([...(threadOf(canvasElement)?.querySelectorAll('text') ?? [])].map((t) => t.textContent)).toEqual([
        '1',
        '2a',
        '2b',
        '3',
      ]),
    )
    const links = [...(threadOf(canvasElement)?.querySelectorAll<SVGPathElement>('[data-thread-link]') ?? [])]
    await expect(links.map((link) => link.hasAttribute('stroke-dasharray'))).toEqual([false, true, false])
    // 2a, 2b and 3 are back to back in one column, their links on the cards' coloured edge: a casing keeps them seen.
    const cased = links.map((link) => link.previousElementSibling?.hasAttribute('data-thread-casing') === true)
    await expect(cased).toEqual([false, true, true])
  },
}

/** With the threads switched off in the display menu, a selected part draws none and fades nothing. */
export const ThreadsSwitchedOff: Story = {
  args: { ...TopicThread.args, threads: false },
  play: async ({ canvasElement }) => {
    await expect(cardOf(canvasElement, keyAt(fixturePlan, itemAt(TOPIC)))).not.toBeNull()
    await new Promise((resolve) => setTimeout(resolve, 100))
    await expect(threadOf(canvasElement)).toBeNull()
    await expect(canvasElement.querySelector('[data-thread]')).toBeNull()
    await expect(cardOf(canvasElement, keyAt(fixturePlan, itemAt(TOPIC)))?.querySelector('[data-part]')).not.toBeNull()
  },
}

/** A pointer that only crosses a card draws nothing; one that rests on it draws the thread. */
export const AThreadWaitsForARestingPointer: Story = {
  play: async ({ canvasElement }) => {
    const card = cardOf(canvasElement, keyAt(fixturePlan, itemAt(TOPIC)))
    await expect(card).not.toBeNull()
    if (!card) return
    await userEvent.hover(card)
    await userEvent.unhover(card)
    await new Promise((resolve) => setTimeout(resolve, 250))
    await expect(threadOf(canvasElement)).toBeNull()
    await userEvent.hover(card)
    await waitFor(() => expect(threadOf(canvasElement)).not.toBeNull())
  },
}

const turned = fn<(day: number) => void>()
const movedAway = fn<NonNullable<ComponentProps<typeof WeekGrid>['onMove']>>()

/** Stands in for the page: the grid shows the period it asks for. */
function Turning(props: ComponentProps<typeof WeekGrid>) {
  const [weekStart, setWeekStart] = useState(props.weekStart)
  return (
    <WeekGrid
      {...props}
      weekStart={weekStart}
      items={week(weekStart)}
      onTurn={(day) => {
        turned(day)
        setWeekStart(mondayOf(day))
      }}
    />
  )
}

const MOUSE = { pointerId: 1, pointerType: 'mouse', button: 0 }
const timedCard = (root: HTMLElement) => root.querySelector<HTMLElement>('[data-column] button[data-key]')
const lastColumn = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>('[data-column]')].at(-1)
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * An event held at the right edge of the days turns the week, and the drop lands in the week that came: one move,
 * on the day under the pointer, with the event's own length.
 */
export const DragHeldAtTheEdgeTurns: Story = {
  args: { onMove: movedAway },
  render: (args) => <Turning {...args} />,
  play: async ({ canvasElement }) => {
    turned.mockClear()
    movedAway.mockClear()
    const card = timedCard(canvasElement)
    const edge = lastColumn(canvasElement)?.getBoundingClientRect()
    await expect(card && edge).toBeTruthy()
    if (!card || !edge) return
    const { x, y } = card.getBoundingClientRect()
    await fireEvent.pointerDown(card, { ...MOUSE, clientX: x + 20, clientY: y + 10 })
    await fireEvent.pointerMove(window, { ...MOUSE, clientX: x + 40, clientY: y + 10 })
    await fireEvent.pointerMove(window, { ...MOUSE, clientX: edge.right - 6, clientY: y + 10 })
    // Only swung past the edge so far: nothing turns at once.
    await pause(150)
    await expect(turned).not.toHaveBeenCalled()
    await waitFor(() => expect(canvasElement.querySelector('[data-turn="forward"]')).not.toBeNull())
    await waitFor(() => expect(turned).toHaveBeenCalledOnce(), { timeout: 1500 })
    // Out of the turn zone, still over the last day: a second turn cannot come while the checks below wait.
    await fireEvent.pointerMove(window, { ...MOUSE, clientX: edge.right - 60, clientY: y + 10 })
    await expect(turned).toHaveBeenCalledWith(fixtureWeek + 7 * DAY)
    // The event is not among the next week's: it is drawn from the drag, on the day it is held over.
    await waitFor(() => expect(canvasElement.querySelector('[data-carried]')).not.toBeNull())
    await fireEvent.pointerUp(window, { ...MOUSE, clientX: edge.right - 60, clientY: y + 10 })
    await expect(movedAway).toHaveBeenCalledOnce()
    const [occurrence, slot] = movedAway.mock.calls[0] ?? []
    await expect(slot && startOfDay(slot.s)).toBe(fixtureWeek + 13 * DAY)
    await expect(slot && occurrence && slot.e - slot.s).toBe(occurrence && occurrence.e - occurrence.s)
    await expect(slot && occurrence && (slot.s - occurrence.s) % DAY).toBe(0)
    await expect(canvasElement.querySelector('[data-turn]')).toBeNull()
  },
}

/**
 * In the week that came the event still follows the pointer: moved up or down there it changes its time, and stays
 * under the hand.
 */
export const ATurnedDragFollowsThePointer: Story = {
  args: { onMove: movedAway },
  render: (args) => <Turning {...args} />,
  play: async ({ canvasElement }) => {
    turned.mockClear()
    movedAway.mockClear()
    const card = timedCard(canvasElement)
    const edge = lastColumn(canvasElement)?.getBoundingClientRect()
    if (!card || !edge) throw new Error('no card to drag')
    const { x, y, height } = card.getBoundingClientRect()
    await fireEvent.pointerDown(card, { ...MOUSE, clientX: x + 20, clientY: y + 10 })
    await fireEvent.pointerMove(window, { ...MOUSE, clientX: x + 40, clientY: y + 10 })
    await fireEvent.pointerMove(window, { ...MOUSE, clientX: edge.right - 6, clientY: y + 10 })
    await waitFor(() => expect(turned).toHaveBeenCalledOnce(), { timeout: 1500 })
    await waitFor(() => expect(canvasElement.querySelector('[data-carried]')).not.toBeNull())
    const down = y + 10 + height
    await fireEvent.pointerMove(window, { ...MOUSE, clientX: edge.right - 60, clientY: down })
    await waitFor(() => {
      const held = canvasElement.querySelector('[data-carried]')?.getBoundingClientRect()
      if (!held) throw new Error('the event is not drawn')
      return expect(held.top <= down && down <= held.bottom).toBe(true)
    })
    await fireEvent.pointerUp(window, { ...MOUSE, clientX: edge.right - 60, clientY: down })
    const [occurrence, slot] = movedAway.mock.calls[0] ?? []
    await expect(slot && occurrence && (slot.s - occurrence.s) % DAY).toBe(occurrence && occurrence.e - occurrence.s)
  },
}

/** Escape gives the drag up: nothing moves, and the week it was picked up in is shown again. */
export const EscapeReturnsToTheStart: Story = {
  args: { onMove: movedAway },
  render: (args) => <Turning {...args} />,
  play: async ({ canvasElement }) => {
    turned.mockClear()
    movedAway.mockClear()
    const card = timedCard(canvasElement)
    const edge = lastColumn(canvasElement)?.getBoundingClientRect()
    if (!card || !edge) throw new Error('no card to drag')
    const { x, y } = card.getBoundingClientRect()
    await fireEvent.pointerDown(card, { ...MOUSE, clientX: x + 20, clientY: y + 10 })
    await fireEvent.pointerMove(window, { ...MOUSE, clientX: x + 40, clientY: y + 10 })
    await fireEvent.pointerMove(window, { ...MOUSE, clientX: edge.right - 6, clientY: y + 10 })
    await waitFor(() => expect(turned).toHaveBeenCalledOnce(), { timeout: 1500 })
    await fireEvent.keyDown(window, { key: 'Escape' })
    await expect(mondayOf(turned.mock.calls.at(-1)?.[0] ?? 0)).toBe(fixtureWeek)
    await fireEvent.pointerUp(window, MOUSE)
    await expect(movedAway).not.toHaveBeenCalled()
  },
}

/** Changing an event's length never turns the week, however long its edge is held at the side. */
export const ResizeNeverTurns: Story = {
  args: { onMove: movedAway },
  render: (args) => <Turning {...args} />,
  play: async ({ canvasElement }) => {
    turned.mockClear()
    const handle = canvasElement.querySelector<HTMLElement>(
      '[data-column] button[data-key] > span.bottom-0.cursor-ns-resize',
    )
    const edge = lastColumn(canvasElement)?.getBoundingClientRect()
    if (!handle || !edge) throw new Error('no edge to drag')
    const { x, y } = handle.getBoundingClientRect()
    await fireEvent.pointerDown(handle, { ...MOUSE, clientX: x + 5, clientY: y + 1 })
    await fireEvent.pointerMove(window, { ...MOUSE, clientX: edge.right - 6, clientY: y + 30 })
    await pause(700)
    await expect(turned).not.toHaveBeenCalled()
    await fireEvent.pointerUp(window, MOUSE)
  },
}

/**
 * An event of the first or the last day is next to the edge as it is picked up: moved up and down there, it changes
 * its time and the week stays.
 */
export const DragAlongTheEdgeDoesNotTurn: Story = {
  args: { onMove: movedAway },
  render: (args) => <Turning {...args} />,
  play: async ({ canvasElement }) => {
    turned.mockClear()
    const columns = [...canvasElement.querySelectorAll<HTMLElement>('[data-column]')]
    const first = columns.at(0)?.querySelector<HTMLElement>('button[data-key]')
    const last = columns.at(-1)?.querySelector<HTMLElement>('button[data-key]')
    const card = last ?? first
    if (!card) throw new Error('no event on the first or the last day')
    const box = card.getBoundingClientRect()
    const x = last ? box.right - 8 : box.left + 8
    await fireEvent.pointerDown(card, { ...MOUSE, clientX: x, clientY: box.y + 10 })
    await fireEvent.pointerMove(window, { ...MOUSE, clientX: x, clientY: box.y + 30 })
    await fireEvent.pointerMove(window, { ...MOUSE, clientX: x, clientY: box.y + 60 })
    await pause(700)
    await expect(turned).not.toHaveBeenCalled()
    await expect(canvasElement.querySelector('[data-turn]')).toBeNull()
    await fireEvent.pointerUp(window, MOUSE)
  },
}

const extra = (fields: Partial<PlanEvent>): PlanEvent => ({
  uid: 'extra@learning-curve',
  calendar: itemAt(fixturePlan.calendars).id,
  title: 'Поездка',
  start: '2026-12-01T00:00',
  end: '2026-12-04T00:00',
  description: '',
  kind: 'personal',
  availability: 'busy',
  ...fields,
})
const weekWith = (event: PlanEvent) =>
  occurrences({ ...fixturePlan, events: [...fixturePlan.events, event] }, fixtureWeek, fixtureWeek + 7 * DAY, new Set())
const daysWith = (canvasElement: HTMLElement, selector: string, title: string) =>
  [...canvasElement.querySelectorAll<HTMLElement>(selector)]
    .filter((cell) => cell.textContent.includes(title))
    .map((cell) => cell.dataset.day)

/** Time away with hours is a quiet block, not a course's session: no bar at its edge, a grey title, and still a button. */
export const TimeAwayIsQuiet: Story = {
  args: { items: weekWith(extra({ title: 'Врач', start: '2026-12-01T12:00', end: '2026-12-01T13:30' })) },
  play: async ({ canvas, canvasElement }) => {
    const away = await canvas.findByRole('button', { name: /Врач/ })
    const session = weekItems.find((o) => isSession(o) && !o.done && o.s > fixtureNow)
    if (!session) throw new Error('no session ahead in the week')
    const study = cardFor(canvasElement, session)
    await expect(getComputedStyle(away).borderLeftWidth).toBe('0px')
    await expect(getComputedStyle(study).borderLeftWidth).toBe('4px')
    await expect(getComputedStyle(away).color).not.toBe(getComputedStyle(study).color)
  },
}

/** An all-day event of three days is shown on each of them. */
export const AMultiDayEventFillsItsDays: Story = {
  args: { items: weekWith(extra({ allDay: true })) },
  play: async ({ canvasElement }) => {
    await expect(daysWith(canvasElement, '[data-day]:not([data-column])', 'Поездка')).toEqual([
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
    ])
  },
}

/** Scrolled down the hours, the all-day row stays under the day names, as they stay at the top. */
export const TheAllDayRowStaysOnTop: Story = {
  globals: { viewport: { value: 'desktop', isRotated: false } },
  decorators: inShortCard,
  args: { items: weekWith(extra({ allDay: true })), now: null },
  play: async ({ canvasElement }) => {
    const scroller = scrollerOf(canvasElement)
    const chip = [...canvasElement.querySelectorAll<HTMLElement>('[data-day]:not([data-column]) button')].find((b) =>
      b.textContent.includes('Поездка'),
    )
    if (!scroller || !chip) throw new Error('No scrolling grid or no all-day chip')
    const before = chip.getBoundingClientRect().top
    scroller.scrollTop = 3 * HOUR_PX
    await waitFor(() => expect(scroller.scrollTop).toBe(3 * HOUR_PX))
    const r = chip.getBoundingClientRect()
    await expect(r.top).toBe(before)
    // On top of the hours that went under it, not behind them.
    await expect(chip.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))).toBe(true)
  },
}

/** An event that crosses midnight is drawn on both days: to the end of the first, and from the top of the second. */
export const AnOvernightEventShowsOnBothDays: Story = {
  args: {
    items: weekWith(extra({ title: 'Ночной деплой', start: '2026-12-01T22:00', end: '2026-12-02T01:00' })),
  },
  play: async ({ args, canvasElement }) => {
    await expect(daysWith(canvasElement, '[data-column]', 'Ночной деплой')).toEqual(['2026-12-01', '2026-12-02'])
    const rest = canvasElement.querySelector<HTMLElement>('[data-continued]')
    const column = rest?.closest<HTMLElement>('[data-column]')
    if (!rest || !column) throw new Error('the second day has no part of the event')
    // A card sits a few pixels inside its slot.
    await expect(rest.getBoundingClientRect().top - column.getBoundingClientRect().top).toBeLessThan(8)
    const first = [...canvasElement.querySelectorAll<HTMLElement>('[data-day="2026-12-01"][data-column] button')].find(
      (button) => button.textContent.includes('Ночной деплой'),
    )
    const firstColumn = first?.closest<HTMLElement>('[data-column]')
    if (!first || !firstColumn) throw new Error('the first day has no part of the event')
    // A card rises a few pixels into place: the part may not run on into the hours of the next day.
    await expect(first.getBoundingClientRect().bottom).toBeLessThan(firstColumn.getBoundingClientRect().bottom + 8)
    await userEvent.click(rest)
    await expect(args.onSelect).toHaveBeenCalledWith(expect.objectContaining({ uid: 'extra@learning-curve' }))
  },
}

const columnOf = (root: HTMLElement, day: string) => {
  const column = root.querySelector<HTMLElement>(`[data-day="${day}"][data-column]`)
  if (!column) throw new Error(`no column for ${day}`)
  return column
}
const cardIn = (cell: HTMLElement | null, title: string) => {
  const card = [...(cell?.querySelectorAll<HTMLElement>('button') ?? [])].find((button) =>
    button.textContent.includes(title),
  )
  if (!card) throw new Error(`no card of ${title}`)
  return card
}
/** Picks `card` up 10 px under its top and carries it into the column of `day`, `dy` px lower. */
const carryTo = async (
  root: HTMLElement,
  card: HTMLElement,
  to: { day: string; dy: number },
  check?: () => Promise<void>,
) => {
  const { x, y } = card.getBoundingClientRect()
  const column = columnOf(root, to.day).getBoundingClientRect()
  const over = { ...MOUSE, clientX: column.x + column.width / 2, clientY: y + 10 + to.dy }
  await fireEvent.pointerDown(card, { ...MOUSE, clientX: x + 10, clientY: y + 10 })
  await fireEvent.pointerMove(window, { ...MOUSE, clientX: x + 20, clientY: y + 10 })
  await fireEvent.pointerMove(window, over)
  await check?.()
  await fireEvent.pointerUp(window, over)
}
/** Picks `card` up 10 px under its top and carries it to the same height in the column of `day`. */
const carry = (root: HTMLElement, card: HTMLElement, day: string, check?: () => Promise<void>) =>
  carryTo(root, card, { day, dy: 0 }, check)
const movedTo = async (onMove: unknown, start: string, end: string) => {
  await expect(onMove).toHaveBeenCalledOnce()
  await expect(onMove).toHaveBeenCalledWith(expect.objectContaining({ uid: 'extra@learning-curve' }), {
    s: parseLocal(start),
    e: parseLocal(end),
  })
}
const overnight = extra({ title: 'Ночной деплой', start: '2026-12-01T22:00', end: '2026-12-02T01:00' })

/** A multi-day event goes by any of its chips: pulled two days on by the second one, it starts two days later. */
export const ALaterDayChipCarriesTheWholeEvent: Story = {
  args: { items: weekWith(extra({ allDay: true })) },
  play: async ({ args, canvasElement }) => {
    const chip = cardIn(canvasElement.querySelector('[data-day="2026-12-02"]:not([data-column])'), 'Поездка')
    await carry(canvasElement, chip, '2026-12-04')
    await movedTo(args.onMove, '2026-12-03T00:00', '2026-12-06T00:00')
  },
}

/**
 * An event that crosses midnight is carried whole by its first part: it keeps its hours and its length, and while
 * it is held it is drawn on both days it would cover.
 */
export const AnOvernightEventMovesByItsFirstPart: Story = {
  args: { items: weekWith(overnight) },
  play: async ({ args, canvasElement }) => {
    await carry(
      canvasElement,
      cardIn(columnOf(canvasElement, '2026-12-01'), 'Ночной деплой'),
      '2026-12-03',
      async () => {
        const held = [...canvasElement.querySelectorAll<HTMLElement>('[data-carried]')]
        await expect(held.map((part) => part.closest<HTMLElement>('[data-column]')?.dataset.day)).toEqual([
          '2026-12-03',
          '2026-12-04',
        ])
        await expect(held.map((part) => part.textContent.includes('22:00–01:00'))).toEqual([true, true])
      },
    )
    await movedTo(args.onMove, '2026-12-03T22:00', '2026-12-04T01:00')
  },
}

/** Held by the part after midnight, it lands with that part under the pointer: the event starts the day before. */
export const AnOvernightEventMovesByItsSecondPart: Story = {
  args: { items: weekWith(overnight) },
  play: async ({ args, canvasElement }) => {
    const rest = canvasElement.querySelector<HTMLElement>('[data-continued]')
    if (!rest) throw new Error('the second day has no part of the event')
    await carry(canvasElement, rest, '2026-12-05')
    await movedTo(args.onMove, '2026-12-04T22:00', '2026-12-05T01:00')
    // The click that ends the drag does not open the event.
    await expect(args.onSelect).not.toHaveBeenCalled()
  },
}

/** Alt + an arrow moves it from either part, over midnight as well. */
export const AnOvernightEventMovesWithTheKeyboard: Story = {
  args: { items: weekWith(overnight) },
  play: async ({ args, canvasElement }) => {
    const rest = canvasElement.querySelector<HTMLElement>('[data-continued]')
    if (!rest) throw new Error('the second day has no part of the event')
    rest.focus()
    await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}')
    await movedTo(args.onMove, '2026-12-01T22:30', '2026-12-02T01:30')
  },
}

const lateHour = extra({ title: 'Ночная сессия', start: '2026-12-01T23:00', end: '2026-12-02T00:00' })

/** An hour that ends at midnight, dragged half an hour later, runs to 00:30: a drag carries an event over midnight. */
export const AnEventIsDraggedOverMidnight: Story = {
  args: { items: weekWith(lateHour) },
  play: async ({ args, canvasElement }) => {
    const card = cardIn(columnOf(canvasElement, '2026-12-01'), 'Ночная сессия')
    const { x, y, height } = card.getBoundingClientRect()
    const below = { ...MOUSE, clientX: x + 10, clientY: y + 10 + height / 2 }
    await fireEvent.pointerDown(card, { ...MOUSE, clientX: x + 10, clientY: y + 10 })
    await fireEvent.pointerMove(window, { ...MOUSE, clientX: x + 10, clientY: y + 20 })
    await fireEvent.pointerMove(window, below)
    await fireEvent.pointerUp(window, below)
    await movedTo(args.onMove, '2026-12-01T23:30', '2026-12-02T00:30')
  },
}

/** Alt + ↓ takes it half an hour on as well, over midnight. */
export const AnEventIsMovedOverMidnightWithTheKeyboard: Story = {
  args: { items: weekWith(lateHour) },
  play: async ({ args, canvasElement }) => {
    cardIn(columnOf(canvasElement, '2026-12-01'), 'Ночная сессия').focus()
    await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}')
    await movedTo(args.onMove, '2026-12-01T23:30', '2026-12-02T00:30')
  },
}

/** The grid with the card of a clicked event counted as open. */
function Opening(args: ComponentProps<typeof WeekGrid>) {
  const [opened, setOpened] = useState<string | null>(null)
  return (
    <WeekGrid
      {...args}
      selectedKey={opened}
      onSelect={(event) => setOpened(`${event.uid}-${parseLocal(event.start)}`)}
    />
  )
}
/** Which ends of a card are rounded */
const corners = (card: HTMLElement) => {
  const { borderTopLeftRadius: top, borderBottomLeftRadius: bottom } = getComputedStyle(card)
  return { top: top !== '0px', bottom: bottom !== '0px' }
}

/**
 * The two parts read as one event: flat where midnight cuts it, rounded where it really starts and ends, lit
 * together under the pointer and ringed together while its card is open.
 */
export const AnOvernightEventReadsAsOne: Story = {
  args: { items: weekWith(overnight), selectedKey: null },
  render: (args) => <Opening {...args} />,
  play: async ({ canvasElement }) => {
    const first = cardIn(columnOf(canvasElement, '2026-12-01'), 'Ночной деплой')
    const rest = cardIn(columnOf(canvasElement, '2026-12-02'), 'Ночной деплой')
    await expect(corners(first)).toEqual({ top: true, bottom: false })
    await expect(corners(rest)).toEqual({ top: false, bottom: true })
    // Nothing between the first part and midnight.
    const column = columnOf(canvasElement, '2026-12-01').getBoundingClientRect()
    await waitFor(() => expect(column.bottom - first.getBoundingClientRect().bottom).toBeLessThan(2))
    await userEvent.hover(first)
    await waitFor(() => expect(getComputedStyle(rest).boxShadow).not.toBe('none'))
    await userEvent.click(rest)
    await waitFor(() => expect(first.className).toContain('ring-focus'))
    await expect(rest.className).toContain('ring-focus')
  },
}

/** Pulls the edge of `card` at `side` by `hours`, down when positive. */
const pullEdge = async (card: HTMLElement, side: 'top' | 'bottom', hours: number) => {
  const handle = card.querySelector<HTMLElement>(`span.${side}-0.cursor-ns-resize`)
  const column = card.closest<HTMLElement>('[data-column]')
  if (!handle || !column) throw new Error(`no ${side} edge to pull`)
  const { x, y } = handle.getBoundingClientRect()
  // An event that crosses midnight opens all 24 hours.
  const hour = column.getBoundingClientRect().height / 24
  const to = { ...MOUSE, clientX: x + 10, clientY: y + 2 + hours * hour }
  await fireEvent.pointerDown(handle, { ...MOUSE, clientX: x + 10, clientY: y + 2 })
  await fireEvent.pointerMove(window, { ...MOUSE, clientX: x + 10, clientY: y + 2 + Math.sign(hours) * 8 })
  await fireEvent.pointerMove(window, to)
  await fireEvent.pointerUp(window, to)
}

/**
 * Each part has the edge the event really has: the first one its start, the last one its end. An edge is pulled
 * inside its own day, and the other end stays where it was.
 */
export const AnOvernightEventIsResizedByItsOwnEdges: Story = {
  args: { items: weekWith(overnight) },
  play: async ({ args, canvasElement }) => {
    const first = cardIn(columnOf(canvasElement, '2026-12-01'), 'Ночной деплой')
    const rest = cardIn(columnOf(canvasElement, '2026-12-02'), 'Ночной деплой')
    await expect(first.querySelector('span.bottom-0.cursor-ns-resize')).toBeNull()
    await expect(rest.querySelector('span.top-0.cursor-ns-resize')).toBeNull()
    await pullEdge(rest, 'bottom', 1)
    await movedTo(args.onMove, '2026-12-01T22:00', '2026-12-02T02:00')
  },
}

/** The start is pulled by the top of the first part. */
export const AnOvernightEventStartsEarlierByItsFirstPart: Story = {
  args: { items: weekWith(overnight) },
  play: async ({ args, canvasElement }) => {
    await pullEdge(cardIn(columnOf(canvasElement, '2026-12-01'), 'Ночной деплой'), 'top', -2)
    await movedTo(args.onMove, '2026-12-01T20:00', '2026-12-02T01:00')
  },
}

const HOUR_LATER = 3_600_000
const proposedOpen = itemAt(week(fixtureWeek).filter((o) => isSession(o) && !o.done && !o.allDay))
const afterProposal: Plan = {
  ...fixturePlan,
  events: fixturePlan.events.map((e) =>
    e.uid === proposedOpen.uid
      ? {
          ...e,
          start: toLocalString(parseLocal(e.start) + 2 * HOUR_LATER),
          end: toLocalString(parseLocal(e.end) + 2 * HOUR_LATER),
        }
      : e,
  ),
}

/**
 * A change shown before it is stored: the session stands ringed where it would go, and a dashed outline at its old
 * slot says where it went.
 */
export const AProposalShowsWhereASessionWas: Story = {
  args: {
    plan: afterProposal,
    items: occurrences(afterProposal, fixtureWeek, fixtureWeek + 7 * DAY, new Set()),
    proposed: new Map([[proposedOpen.uid, { s: proposedOpen.s, e: proposedOpen.e }]]),
  },
  play: async ({ canvasElement }) => {
    const ghost = canvasElement.querySelector<HTMLElement>('[data-ghost]')
    const block = canvasElement.querySelector<HTMLElement>('[data-proposed]')
    await expect(ghost).not.toBeNull()
    await expect(block).not.toBeNull()
    if (!ghost || !block) return
    await expect(ghost).toHaveTextContent(proposedOpen.title)
    // Two hours further down, whatever height the grid gives an hour.
    const down = block.getBoundingClientRect().top - ghost.getBoundingClientRect().top
    await expect(down).toBeGreaterThan(90)
    await expect(down).toBeLessThan(140)
    await expect(canvasElement.querySelectorAll('[data-ghost]')).toHaveLength(1)
  },
}

/**
 * The moved session lit with its row: its ring is thicker and its ghost solid. A dashed line joins the two only when
 * they stand apart (AMovedBlockSaysWhereItCameFrom); an hour later they touch, and a line would cross words. The ghost
 * says why the session left when it was not pace, the block names its old slot to a screen reader, a day's header
 * carries the words of what bound it, and pointing at the block lights its row.
 */
export const ALitMoveIsJoinedToItsGhost: Story = {
  args: {
    plan: afterProposal,
    items: occurrences(afterProposal, fixtureWeek, fixtureWeek + 7 * DAY, new Set()),
    proposed: new Map([[proposedOpen.uid, { s: proposedOpen.s, e: proposedOpen.e, cause: 'taken' as const }]]),
    lit: proposedOpen.uid,
    onLight: fn(),
    dayMarks: new Map([[ymd(proposedOpen.s), [m.preview_mark_limit({ hours: '3 ч' })]]]),
  },
  play: async ({ canvasElement, args }) => {
    const ghost = canvasElement.querySelector<HTMLElement>(`[data-ghost="${proposedOpen.uid}"]`)
    const block = canvasElement.querySelector<HTMLElement>(`[data-proposed="${proposedOpen.uid}"]`)
    if (!ghost || !block) throw new Error('no pair')
    await expect(ghost).toHaveAttribute('data-lit')
    await expect(block).toHaveAttribute('data-lit')
    await expect(ghost).toHaveTextContent(m.reschedule_cause_taken())
    await expect(block.getAttribute('aria-description') ?? '').toMatch(/\d{2}:\d{2}/)
    await expect(canvasElement.querySelector('[data-lit-line] line')).toBeNull()
    await expect(within(canvasElement).getByText(m.preview_mark_limit({ hours: '3 ч' }))).toBeVisible()
    await userEvent.unhover(block)
    await userEvent.hover(block)
    await expect(args.onLight).toHaveBeenLastCalledWith(proposedOpen.uid)
  },
}

const chainItems = occurrences(afterProposal, fixtureWeek, fixtureWeek + 7 * DAY, new Set())
const taker = itemAt(chainItems.filter((o) => isSession(o) && !o.allDay && o.uid !== proposedOpen.uid))

/**
 * A change that shifts a chain of sessions puts the next one's block on each old slot. The lit ghost is drawn again
 * above that block, so where the lit session was stays in sight; the copy takes no pointer.
 */
export const ALitGhostStandsOverTheBlockOnItsSlot: Story = {
  args: {
    plan: afterProposal,
    items: chainItems,
    proposed: new Map([
      [proposedOpen.uid, { s: taker.s, e: taker.e }],
      [taker.uid, { s: taker.s - 2 * HOUR_LATER, e: taker.e - 2 * HOUR_LATER }],
    ]),
    lit: proposedOpen.uid,
    onLight: fn(),
  },
  play: async ({ canvasElement }) => {
    const over = canvasElement.querySelector<HTMLElement>(`[data-ghost-over="${proposedOpen.uid}"]`)
    const block = canvasElement.querySelector<HTMLElement>(`[data-proposed="${taker.uid}"]`)
    if (!over || !block) throw new Error('no lifted ghost or no block on its slot')
    await expect(over).toBeVisible()
    await expect(over).toHaveTextContent(proposedOpen.title)
    await expect(Number(getComputedStyle(over).zIndex)).toBeGreaterThan(Number(getComputedStyle(block).zIndex))
    await expect(getComputedStyle(over).pointerEvents).toBe('none')
    await expect(canvasElement.querySelectorAll('[data-ghost-over]')).toHaveLength(1)
  },
}

const z = (el: Element) => Number(getComputedStyle(el).zIndex)

/**
 * In a chain shift each moved block stands on the old slot of the one before, so its ghost is under a block: a tab on
 * each moved block says where it came from, an arrow and the hour on its own day. The lit pair's line runs above the
 * blocks, cased in the surface colour so it reads across their borders.
 */
export const AMovedBlockSaysWhereItCameFrom: Story = {
  args: {
    plan: afterProposal,
    items: chainItems,
    proposed: new Map([
      [proposedOpen.uid, { s: taker.s, e: taker.e }],
      [taker.uid, { s: taker.s - 2 * HOUR_LATER, e: taker.e - 2 * HOUR_LATER }],
    ]),
    lit: proposedOpen.uid,
    onLight: fn(),
  },
  play: async ({ canvasElement }) => {
    const tab = canvasElement.querySelector<HTMLElement>(`[data-from="${taker.uid}"]`)
    if (!tab) throw new Error('no tab on the moved block')
    const was = new Date(taker.s - 2 * HOUR_LATER)
    const hour = `${String(was.getUTCHours()).padStart(2, '0')}:${String(was.getUTCMinutes()).padStart(2, '0')}`
    await expect(tab).toHaveTextContent(`↑ ${hour}`)
    await expect(canvasElement.querySelectorAll('[data-from]')).toHaveLength(2)
    const block = canvasElement.querySelector<HTMLElement>(`[data-proposed="${proposedOpen.uid}"]`)
    const line = canvasElement.querySelector<SVGElement>('[data-lit-line]')
    if (!block || !line) throw new Error('no lit pair')
    await expect(Number(getComputedStyle(line).zIndex)).toBeGreaterThan(Number(getComputedStyle(block).zIndex))
    await expect(line.querySelectorAll('line')).toHaveLength(2)
    // Scrolled sideways on a phone, a tab and the line pass under the pinned hours, never over them; the header and
    // its days stay over the hours.
    const hours = canvasElement.querySelector<HTMLElement>('[data-hour-column]')
    const head = canvasElement.querySelector<HTMLElement>('[data-grid-head]')
    if (!hours || !head) throw new Error('no hours or head')
    await expect(z(hours)).toBeGreaterThan(Math.max(z(tab), z(line)))
    await expect(z(head)).toBeGreaterThan(z(hours))
    // A block's tab stands over the lit ghost drawn on its slot, and the line leaves the ghost and meets the block at
    // their edges, so neither one's words are struck through.
    const over = canvasElement.querySelector<HTMLElement>(`[data-ghost-over="${proposedOpen.uid}"]`)
    const drawn = line.querySelector('line')
    if (!over || !drawn) throw new Error('no lit ghost or line')
    await expect(z(tab)).toBeGreaterThan(z(over))
    const at = line.getBoundingClientRect()
    const end = (n: string) => Number(drawn.getAttribute(n))
    const inside = (r: DOMRect, x: number, y: number) =>
      x > r.left - at.left + 2 && x < r.right - at.left - 2 && y > r.top - at.top + 2 && y < r.bottom - at.top - 2
    await expect(inside(over.getBoundingClientRect(), end('x1'), end('y1'))).toBe(false)
    await expect(inside(block.getBoundingClientRect(), end('x2'), end('y2'))).toBe(false)
  },
}

const longDeadline = m.preview_mark_deadline({ name: 'Professional Cloud Architect Certification' })

/** A mark under a day is read whole: a long one wraps inside its column rather than being cut short. */
export const ALongDayMarkWraps: Story = {
  args: {
    plan: afterProposal,
    items: chainItems,
    proposed: new Map([[proposedOpen.uid, { s: taker.s, e: taker.e }]]),
    dayMarks: new Map([[ymd(proposedOpen.s), [longDeadline]]]),
  },
  play: async ({ canvasElement }) => {
    const mark = [...canvasElement.querySelectorAll<HTMLElement>('[data-day-mark]')].find(
      (found) => found.textContent === longDeadline,
    )
    if (!mark) throw new Error('no mark')
    await expect(mark.scrollWidth).toBeLessThanOrEqual(mark.clientWidth)
    await expect(mark.getBoundingClientRect().right).toBeLessThanOrEqual(
      mark.parentElement?.getBoundingClientRect().right ?? 0,
    )
  },
}

/**
 * A sitting the change adds, as a split does, is ringed like a moved block and linked to its row both ways, with no
 * ghost: it was nowhere before.
 */
export const AnAddedSittingIsRingedWithoutAGhost: Story = {
  args: {
    plan: afterProposal,
    items: chainItems,
    proposed: new Map(),
    added: new Set([taker.uid]),
    lit: null,
    onLight: fn(),
  },
  play: async ({ canvasElement, args }) => {
    const block = canvasElement.querySelector<HTMLElement>(`[data-proposed="${taker.uid}"]`)
    if (!block) throw new Error('the added sitting is not ringed')
    await expect(block.className).toMatch(/ring-2/)
    await expect(block).toHaveAttribute('aria-description', m.preview_added())
    await expect(canvasElement.querySelector('[data-ghost]')).toBeNull()
    await userEvent.hover(block)
    await expect(args.onLight).toHaveBeenLastCalledWith(taker.uid)
  },
}

/** With nothing lit there is no line, and a ghost of a session moved for pace says only where it went. */
export const NothingLitNoLine: Story = {
  args: {
    plan: afterProposal,
    items: occurrences(afterProposal, fixtureWeek, fixtureWeek + 7 * DAY, new Set()),
    proposed: new Map([[proposedOpen.uid, { s: proposedOpen.s, e: proposedOpen.e, cause: 'pace' as const }]]),
  },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('[data-lit-line]')).toBeNull()
    await expect(canvasElement.querySelector('[data-ghost]')).not.toHaveTextContent(m.reschedule_cause_pace())
  },
}

/**
 * A re-plan just stored from its preview: the old slot fades out in the colour of its course, still saying where its
 * session went, and the session loses its ring, both over the glow token; nothing travels.
 */
export const ALandingFadesTheOldSlot: Story = {
  args: {
    plan: afterProposal,
    items: occurrences(afterProposal, fixtureWeek, fixtureWeek + 7 * DAY, new Set()),
    landing: { slots: new Map([[proposedOpen.uid, { s: proposedOpen.s, e: proposedOpen.e }]]), travel: false, id: 1 },
  },
  play: async ({ canvasElement }) => {
    const left = canvasElement.querySelector<HTMLElement>(`[data-afterglow="${proposedOpen.uid}"]`)
    const block = canvasElement.querySelector<HTMLElement>(`[data-landed="${proposedOpen.uid}"]`)
    if (!left || !block) throw new Error('no landing')
    await expect(left).toHaveClass('lc-afterglow')
    await expect(left).toHaveTextContent('→')
    await expect(getComputedStyle(left).animationName).toBe('lc-afterglow')
    await expect(block).toHaveClass('lc-landed')
    await expect(block.getAnimations().some((a) => a instanceof CSSAnimation && a.animationName === 'lc-landed')).toBe(
      true,
    )
  },
}

/**
 * A chain shift lands each session on the next one's old slot: the fading old slot is drawn under the block that
 * now stands there, so their two titles never print over each other.
 */
export const AnOldSlotFadesUnderTheBlockOnIt: Story = {
  args: {
    plan: afterProposal,
    items: chainItems,
    landing: {
      slots: new Map([
        [proposedOpen.uid, { s: taker.s, e: taker.e }],
        [taker.uid, { s: taker.s - 2 * HOUR_LATER, e: taker.e - 2 * HOUR_LATER }],
      ]),
      travel: false,
      id: 3,
    },
  },
  play: async ({ canvasElement }) => {
    const left = canvasElement.querySelector<HTMLElement>(`[data-afterglow="${proposedOpen.uid}"]`)
    const card = canvasElement.querySelector<HTMLElement>(`[data-landed="${taker.uid}"]`)
    if (!left || !card) throw new Error('no fading slot or no block on it')
    await expect(getComputedStyle(left).zIndex).toBe('auto')
    await expect(left.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  },
}

/**
 * A re-plan stored from its form without a preview: the session travels from its old slot to its new one; under
 * reduced motion it does not travel.
 */
export const ALandingFromTheFormTravels: Story = {
  args: {
    plan: afterProposal,
    items: occurrences(afterProposal, fixtureWeek, fixtureWeek + 7 * DAY, new Set()),
    landing: { slots: new Map([[proposedOpen.uid, { s: proposedOpen.s, e: proposedOpen.e }]]), travel: true, id: 2 },
  },
  play: async ({ canvasElement }) => {
    const block = canvasElement.querySelector<HTMLElement>(`[data-landed="${proposedOpen.uid}"]`)
    if (!block) throw new Error('no landing')
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    const travel = block.getAnimations().filter((a) => !(a instanceof CSSAnimation))
    await expect(travel.length).toBe(reduced ? 0 : 1)
  },
}

/** The page's order of things: the landing is set, then the stored plan arrives, then the landing ends. */
function LandingInSteps(args: ComponentProps<typeof WeekGrid>) {
  const [step, setStep] = useState<'stored' | 'arrived' | 'ended'>('stored')
  const plan = step === 'stored' ? fixturePlan : afterProposal
  return (
    <>
      <button
        type="button"
        data-step
        aria-label={m.next_period()}
        onClick={() => setStep(step === 'stored' ? 'arrived' : 'ended')}
      />
      <WeekGrid
        {...args}
        plan={plan}
        items={occurrences(plan, fixtureWeek, fixtureWeek + 7 * DAY, new Set())}
        landing={
          step === 'ended'
            ? null
            : { slots: new Map([[proposedOpen.uid, { s: proposedOpen.s, e: proposedOpen.e }]]), travel: true, id: 4 }
        }
      />
    </>
  )
}

/**
 * A landing set a render before the stored plan reaches the grid waits for it: nothing is ringed at the old slot, and
 * the session travels once it stands in its new one. When the landing ends, the block does not rise in again.
 */
export const ALandingWaitsForTheStoredPlan: Story = {
  render: (args) => <LandingInSteps {...args} />,
  play: async ({ canvasElement }) => {
    const step = canvasElement.querySelector<HTMLElement>('[data-step]')
    if (!step) throw new Error('no step')
    await expect(canvasElement.querySelector('[data-landed]')).toBeNull()
    await userEvent.click(step)
    const block = await waitFor(() => {
      const found = canvasElement.querySelector<HTMLElement>(`[data-landed="${proposedOpen.uid}"]`)
      if (!found) throw new Error('not landed')
      return found
    })
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    await expect(block.getAnimations().filter((a) => !(a instanceof CSSAnimation)).length).toBe(reduced ? 0 : 1)
    // The page ends a landing after the glow, long after a rise would have run.
    await new Promise((resolve) => setTimeout(resolve, 300))
    await userEvent.click(step)
    await waitFor(() => expect(block).not.toHaveClass('lc-landed'))
    const rising = block.getAnimations().filter((a) => a instanceof CSSAnimation && a.animationName === 'lc-rise')
    await expect(rising).toHaveLength(0)
  },
}

const markedDay = ymd(fixtureWeek + DAY)
const pausedDay = ymd(fixtureWeek + 2 * DAY)
const withDays: Plan = {
  ...fixturePlan,
  meta: {
    ...fixturePlan.meta,
    holidays: [...fixturePlan.meta.holidays, markedDay],
    days: [
      { id: 'd1', kind: 'vacation', from: markedDay, name: 'Trip' },
      { id: 'd2', kind: 'off', from: pausedDay, calendars: ['certs'] },
      { id: 'd3', kind: 'note', from: pausedDay, name: 'Payday' },
    ],
  },
}
const dayOff = fn<(day: string) => void>()

/**
 * A day set apart says what for in its header: a day off for every course is hatched and named, one course's pause
 * names the course, a label only names the day. The mark opens the days at that day, and a free day offers to set
 * it apart.
 */
export const DaysSetApartAreNamed: Story = {
  args: { plan: withDays, onDayOff: dayOff },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText('Trip')).toBeVisible()
    await expect(canvas.getByText('Payday')).toBeVisible()
    const marks = [...canvasElement.querySelectorAll('[data-day-mark]')].map((mark) => mark.textContent)
    // The pause carries the course it holds for after its kind.
    await expect(marks.some((text) => text.includes(' · '))).toBe(true)
    await userEvent.click(canvas.getByText('Trip'))
    await expect(dayOff).toHaveBeenCalledWith(markedDay)
    await expect(canvasElement.querySelectorAll('[data-day-off-add]').length).toBeGreaterThan(0)
  },
}

const awayDay = ymd(fixtureWeek + 3 * DAY)
const busyDay = ymd(fixtureWeek + 4 * DAY)
const withAway: Plan = {
  ...fixturePlan,
  meta: { ...fixturePlan.meta, days: [{ id: 'away', kind: 'sick', from: awayDay }] },
  events: [
    ...fixturePlan.events,
    {
      uid: 'dacha@story',
      calendar: 'personal',
      title: 'Дача',
      start: `${busyDay}T00:00`,
      end: `${ymd(fixtureWeek + 5 * DAY)}T00:00`,
      description: '',
      kind: 'personal',
      availability: 'busy',
      allDay: true,
    },
  ],
}

/**
 * Time away is a layer: a sick day and a busy day of «Личное» are tinted in its colour, header and column, even with
 * every calendar filtered out of the week.
 */
export const DaysAwayAreTintedWhateverIsShown: Story = {
  args: { plan: withAway, items: [] },
  play: async ({ canvasElement }) => {
    const tinted = [...canvasElement.querySelectorAll<HTMLElement>('[data-column][data-away]')].map(
      (c) => c.dataset.day,
    )
    await expect(tinted).toEqual([awayDay, busyDay])
    await expect(canvasElement.querySelectorAll('[data-away]:not([data-column])')).toHaveLength(2)
  },
}

const picking = { onPick: fn<(events: Occurrence[], how: 'toggle' | 'add') => void>(), onClearPicks: fn() }
const occurrenceOf = (card: HTMLElement, items: readonly Occurrence[]) => {
  const found = items.find((o) => `${o.uid}-${o.s}` === card.dataset.key)
  if (!found) throw new Error('the card is not among the items')
  return found
}
const resetPicking = () => {
  picking.onPick.mockClear()
  picking.onClearPicks.mockClear()
}

/** A Ctrl, Meta or Shift click picks the event instead of opening it. */
export const ModifierClickPicks: Story = {
  args: { ...picking },
  play: async ({ args, canvasElement }) => {
    resetPicking()
    const card = timedCard(canvasElement)
    if (!card) throw new Error('no card')
    const o = occurrenceOf(card, args.items)
    for (const modifier of ['ctrlKey', 'metaKey', 'shiftKey'] as const) {
      await fireEvent.click(card, { [modifier]: true })
      await expect(picking.onPick).toHaveBeenLastCalledWith([o], 'toggle')
    }
    await expect(picking.onPick).toHaveBeenCalledTimes(3)
    await expect(args.onSelect).not.toHaveBeenCalled()
    await fireEvent.click(card)
    await expect(args.onSelect).toHaveBeenCalledOnce()
  },
}

/** The same click on a chip of the all-day row. */
export const ModifierClickPicksAnAllDayChip: Story = {
  args: {
    ...picking,
    items: weekWith(
      extra({
        title: 'Дача',
        start: `${ymd(fixtureWeek)}T00:00`,
        end: `${ymd(fixtureWeek + DAY)}T00:00`,
        allDay: true,
      }),
    ),
  },
  play: async ({ args, canvasElement }) => {
    resetPicking()
    const chip = [...canvasElement.querySelectorAll<HTMLElement>('button')].find((b) => b.textContent.includes('Дача'))
    if (!chip) throw new Error('no chip')
    await fireEvent.click(chip, { ctrlKey: true })
    await expect(picking.onPick).toHaveBeenCalledOnce()
    await expect(picking.onPick.mock.calls[0]?.[1]).toBe('toggle')
    await expect(args.onSelect).not.toHaveBeenCalled()
  },
}

/** Shift+Enter and Shift+Space pick the focused event; the button's own click does not open it. */
export const ShiftEnterPicks: Story = {
  args: { ...picking },
  play: async ({ args, canvasElement }) => {
    resetPicking()
    const card = timedCard(canvasElement)
    if (!card) throw new Error('no card')
    const o = occurrenceOf(card, args.items)
    card.focus()
    await userEvent.keyboard('{Shift>}{Enter}{/Shift}')
    await expect(picking.onPick).toHaveBeenLastCalledWith([o], 'toggle')
    await userEvent.keyboard('{Shift>} {/Shift}')
    await expect(picking.onPick).toHaveBeenCalledTimes(2)
    await expect(picking.onPick).toHaveBeenLastCalledWith([o], 'toggle')
    await expect(args.onSelect).not.toHaveBeenCalled()
  },
}

/** Dispatches a key as the browser does, and gives the event back to tell whether its default was prevented. */
const keyOn = (target: HTMLElement, type: 'keydown' | 'keyup', init: KeyboardEventInit) => {
  const event = new KeyboardEvent(type, { bubbles: true, cancelable: true, ...init })
  target.dispatchEvent(event)
  return event
}

/**
 * Held down, Shift+Enter and Shift+Space toggle once, and their repeats do not click the card. A Space let go after the
 * focus left is not waited for: the next card's Space still clicks.
 */
export const AHeldPickKeyTogglesOnce: Story = {
  args: { ...picking },
  play: async ({ canvasElement }) => {
    resetPicking()
    const [card, next] = canvasElement.querySelectorAll<HTMLElement>('[data-column] button[data-key]')
    if (!card || !next) throw new Error('fewer than two cards')
    card.focus()
    for (const key of ['Enter', ' ']) {
      keyOn(card, 'keydown', { key, shiftKey: true })
      for (const repeat of [1, 2]) {
        const held = keyOn(card, 'keydown', { key, shiftKey: true, repeat: true })
        await expect([repeat, held.defaultPrevented]).toEqual([repeat, true])
      }
    }
    await expect(picking.onPick).toHaveBeenCalledTimes(2)
    next.focus()
    await expect(keyOn(next, 'keyup', { key: ' ' }).defaultPrevented).toBe(false)
  },
}

const mondayColumn = (root: HTMLElement) => columnOf(root, ymd(fixtureWeek))
const wednesdayColumn = (root: HTMLElement) => columnOf(root, ymd(fixtureWeek + 2 * DAY))
/** Presses on the empty top of Monday and releases near the bottom of Wednesday. */
const drawBox = async (root: HTMLElement, held: { shiftKey?: boolean }, check?: () => Promise<void>) => {
  const from = mondayColumn(root).getBoundingClientRect()
  const to = wednesdayColumn(root).getBoundingClientRect()
  const start = { ...MOUSE, ...held, clientX: from.x + 3, clientY: from.top + 2 }
  const end = { ...MOUSE, ...held, clientX: to.x + to.width - 3, clientY: to.bottom - 2 }
  await fireEvent.pointerDown(mondayColumn(root), start)
  await fireEvent.pointerMove(mondayColumn(root), { ...start, clientY: from.top + 30 })
  await fireEvent.pointerMove(mondayColumn(root), end)
  await check?.()
  await fireEvent.pointerUp(mondayColumn(root), end)
}

/** Shift and a drag over empty time draws a box and picks the events it touches, added to those picked. */
export const ShiftDragBoxPicks: Story = {
  args: { ...picking },
  play: async ({ args, canvasElement }) => {
    resetPicking()
    await drawBox(canvasElement, { shiftKey: true }, async () => {
      await waitFor(() => expect(canvasElement.querySelector('[data-box]')).not.toBeNull())
    })
    const monday = fixtureWeek
    const wednesday = fixtureWeek + 2 * DAY
    const expected = args.items.filter((o) => !o.allDay && startOfDay(o.s) >= monday && startOfDay(o.s) <= wednesday)
    await expect(expected.length).toBeGreaterThan(0)
    await expect(picking.onPick).toHaveBeenCalledOnce()
    const [picked, how] = picking.onPick.mock.calls[0] ?? []
    await expect(how).toBe('add')
    await expect(new Set(picked?.map((o) => o.uid))).toEqual(new Set(expected.map((o) => o.uid)))
    await expect(args.onCreate).not.toHaveBeenCalled()
    await waitFor(() => expect(canvasElement.querySelector('[data-box]')).toBeNull())
  },
}

/**
 * Escape while a box is drawn gives the box up before the page hears the key: the box goes, and the release that
 * follows picks nothing and lets go of nothing.
 */
export const EscGivesTheBoxUp: Story = {
  args: { ...picking },
  play: async ({ canvasElement }) => {
    resetPicking()
    const page = fn()
    document.addEventListener('keydown', page)
    try {
      await drawBox(canvasElement, { shiftKey: true }, async () => {
        await waitFor(() => expect(canvasElement.querySelector('[data-box]')).not.toBeNull())
        const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
        document.dispatchEvent(escape)
        await expect(escape.defaultPrevented).toBe(true)
        await expect(page).not.toHaveBeenCalled()
        await waitFor(() => expect(canvasElement.querySelector('[data-box]')).toBeNull())
      })
    } finally {
      document.removeEventListener('keydown', page)
    }
    await expect(picking.onPick).not.toHaveBeenCalled()
    await expect(picking.onClearPicks).not.toHaveBeenCalled()
    const later = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    document.dispatchEvent(later)
    await expect(later.defaultPrevented).toBe(false)
  },
}

/** Without Shift the same drag still draws a new event. */
export const APlainDragOnEmptyTimeStillCreates: Story = {
  args: { ...picking },
  play: async ({ args, canvasElement }) => {
    resetPicking()
    const created = args.onCreate
    if (created && 'mockClear' in created) created.mockClear()
    const from = mondayColumn(canvasElement).getBoundingClientRect()
    const start = { ...MOUSE, clientX: from.x + 3, clientY: from.top + 2 }
    await fireEvent.pointerDown(mondayColumn(canvasElement), start)
    await fireEvent.pointerMove(mondayColumn(canvasElement), { ...start, clientY: from.top + 60 })
    await fireEvent.pointerMove(mondayColumn(canvasElement), { ...start, clientY: from.top + 90 })
    await fireEvent.pointerUp(mondayColumn(canvasElement), { ...start, clientY: from.top + 90 })
    await waitFor(() => expect(args.onCreate).toHaveBeenCalled())
    await expect(picking.onPick).not.toHaveBeenCalled()
    await expect(canvasElement.querySelector('[data-box]')).toBeNull()
  },
}

/** A modifier click on a busy block of a connected calendar picks nothing and opens nothing. */
export const BusyBlocksAreNeverPicked: Story = {
  args: {
    ...picking,
    fullDay: true,
    busy: [{ title: 'Standup', s: fixtureWeek + 5 * DAY + 9.5 * 3_600_000, e: fixtureWeek + 5 * DAY + 10 * 3_600_000 }],
  },
  play: async ({ args, canvasElement }) => {
    resetPicking()
    const block = canvasElement.querySelector<HTMLElement>('[data-busy] > div')
    if (!block) throw new Error('no busy block')
    await fireEvent.click(block, { ctrlKey: true })
    await fireEvent.click(block, { shiftKey: true })
    await expect(picking.onPick).not.toHaveBeenCalled()
    await expect(args.onSelect).not.toHaveBeenCalled()
  },
}

/** A click on empty time lets go of the picks. */
export const AClickOnEmptyTimeClears: Story = {
  args: { ...picking },
  play: async ({ canvasElement }) => {
    resetPicking()
    const from = mondayColumn(canvasElement).getBoundingClientRect()
    const at = { ...MOUSE, clientX: from.x + 3, clientY: from.top + 2 }
    await fireEvent.pointerDown(mondayColumn(canvasElement), at)
    await fireEvent.pointerUp(mondayColumn(canvasElement), at)
    await expect(picking.onClearPicks).toHaveBeenCalledOnce()
  },
}

const pickable = (() => {
  const [done, free, checkpoint, current, ...rest] = week(fixtureWeek).filter((o) => !o.allDay)
  if (!done || !free || !checkpoint || !current) throw new Error('the week has fewer than four events')
  const dressed = [
    { ...done, done: true },
    { ...free, availability: 'free' as const },
    { ...checkpoint, kind: 'quiz' as const },
    current,
  ]
  return { dressed, items: [...dressed, ...rest, ...week(fixtureWeek).filter((o) => o.allDay)] }
})()
const [pickedDone, pickedFree, pickedCheckpoint, openedOne] = pickable.dressed

/** A picked card wears an outline and a check at its top-left corner, never the ring of the open card. */
export const PickedLooksUnlikeFocus: Story = {
  args: {
    ...picking,
    threads: false,
    items: pickable.items,
    picked: [pickedDone, pickedFree, pickedCheckpoint].flatMap((o) => (o ? [o] : [])),
    selectedKey: openedOne ? `${openedOne.uid}-${openedOne.s}` : null,
  },
  play: async ({ args, canvasElement }) => {
    const cards = (args.picked ?? []).map((o) => {
      const card = canvasElement.querySelector<HTMLElement>(`[data-key="${o.uid}-${o.s}"]`)
      if (!card) throw new Error('no card')
      return card
    })
    const opened = canvasElement.querySelector<HTMLElement>(`[data-key="${openedOne?.uid}-${openedOne?.s}"]`)
    if (!opened || cards.length !== 3) throw new Error('no cards')
    const ring = getComputedStyle(opened)
    await expect(opened).not.toHaveAttribute('data-picked')
    await expect(ring.outlineStyle).toBe('none')
    await expect(ring.boxShadow).not.toBe('none')
    for (const card of cards) {
      const style = getComputedStyle(card)
      await expect(card).toHaveAttribute('data-picked')
      await expect(card).toHaveAttribute('aria-description', m.event_selected())
      await expect(style.outlineStyle).toBe('solid')
      await expect(style.outlineWidth).toBe('2px')
      await expect(style.outlineColor).toBe(getComputedStyle(cards[0] ?? card).outlineColor)
      await expect(style.boxShadow).not.toBe(ring.boxShadow)
      const badge = card.querySelector<HTMLElement>('[data-picked-mark]')
      if (!badge) throw new Error('no badge')
      const inner = card.getBoundingClientRect()
      const mark = badge.getBoundingClientRect()
      await expect(mark.left - inner.left).toBeGreaterThanOrEqual(0)
      await expect(mark.left - inner.left).toBeLessThan(10)
      await expect(mark.top - inner.top).toBeGreaterThanOrEqual(0)
      await expect(mark.top - inner.top).toBeLessThan(10)
      const title = card.querySelector('b')
      if (!title) throw new Error('no title')
      const textLeft = title.getBoundingClientRect().left + Number.parseFloat(getComputedStyle(title).paddingLeft)
      await expect(textLeft).toBeGreaterThanOrEqual(mark.right)
    }
    await expect(opened.querySelector('[data-picked-mark]')).toBeNull()
  },
}

const grouping = {
  onMove: fn<NonNullable<ComponentProps<typeof WeekGrid>['onMove']>>(),
  onMoveGroup: fn<(shift: GroupShift) => void>(),
}
const resetGrouping = () => {
  resetPicking()
  grouping.onMove.mockClear()
  grouping.onMoveGroup.mockClear()
}
/** The occurrence of `uid` on day `n` of the fixture week, Monday being 0 */
const onDay = (uid: string, n: number, items: readonly Occurrence[] = weekItems) => {
  const found = items.find((o) => o.uid === uid && startOfDay(o.s) === fixtureWeek + n * DAY)
  if (!found) throw new Error(`${uid} is not on day ${n} of the week`)
  return found
}
const mondayHour = onDay('certs-011@learning-curve', 0)
const mondayNextHour = onDay('certs-012@learning-curve', 0)
const tuesdayGym = onDay('personal-001@learning-curve', 1)
const wednesdayLab = onDay('certs-015@learning-curve', 2)
const thursdayHour = onDay('certs-016@learning-curve', 3)
const cardFor = (root: HTMLElement, o: Occurrence) => {
  const card = cardOf(root, `${o.uid}-${o.s}`)
  if (!card) throw new Error(`no card of ${o.title}`)
  return card
}
const hourLabels = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>('.rounded-bl-2xl > span')]
/** Px of one hour: the labels of two hours next to each other are that far apart */
const hourPx = (root: HTMLElement) => {
  const [first, second] = hourLabels(root).map((label) => label.getBoundingClientRect().top)
  if (first === undefined || second === undefined) throw new Error('fewer than two hour labels')
  return second - first
}
/** The hour the last row ends at: the labels name every hour between the first and the last one drawn */
const lastHourDrawn = (root: HTMLElement) => Number.parseInt(hourLabels(root).at(-1)?.textContent ?? '', 10) + 1
/** The day and the times of every part drawn where a held event lands */
const carriedParts = (root: HTMLElement) =>
  [...root.querySelectorAll<HTMLElement>('[data-carried]')].map(
    (part) => `${part.closest<HTMLElement>('[data-column]')?.dataset.day} ${part.querySelector('small')?.textContent}`,
  )

/**
 * Held by one of its members, the selection moves whole: every member is drawn where it lands, the cards stay unseen
 * where they were, a badge with the count rides with the event held, and the drop sends one shift for them all, a
 * repeat among them as well.
 */
export const DraggingAMemberMovesTheGroup: Story = {
  args: { ...picking, ...grouping, picked: [thursdayHour, tuesdayGym, mondayHour] },
  play: async ({ canvasElement }) => {
    resetGrouping()
    const card = cardFor(canvasElement, thursdayHour)
    const to = { day: ymd(fixtureWeek + 4 * DAY), dy: hourPx(canvasElement) }
    await carryTo(canvasElement, card, to, async () => {
      await waitFor(() =>
        expect(carriedParts(canvasElement).toSorted()).toEqual([
          `${ymd(fixtureWeek + DAY)} 13:00–14:00`,
          `${ymd(fixtureWeek + 2 * DAY)} 09:30–11:30`,
          `${ymd(fixtureWeek + 4 * DAY)} 13:00–14:00`,
        ]),
      )
      const count = canvasElement.querySelector('[data-count]')
      await expect(count).toHaveTextContent('3')
      await expect(count).toHaveAttribute('aria-hidden', 'true')
      await expect(card).not.toBeVisible()
    })
    await expect(grouping.onMoveGroup).toHaveBeenCalledOnce()
    await expect(grouping.onMoveGroup).toHaveBeenCalledWith({ days: 1, time: HOUR_MS })
    await expect(grouping.onMove).not.toHaveBeenCalled()
    await expect(canvasElement.querySelector('[data-carried]')).toBeNull()
  },
}

/**
 * One pick is a group of one: dragged a day, or moved with Alt + →, a repeat sends a shift for the group and never a
 * move of its own, so nothing asks which repeats; its edge still changes that event's length alone.
 */
export const OnePickedRepeatMovesAsAGroup: Story = {
  args: { ...picking, ...grouping, picked: [tuesdayGym] },
  play: async ({ canvasElement }) => {
    resetGrouping()
    await expect(tuesdayGym.rrule).toBeTruthy()
    const card = cardFor(canvasElement, tuesdayGym)
    await carry(canvasElement, card, ymd(fixtureWeek + 2 * DAY))
    await expect(grouping.onMoveGroup).toHaveBeenCalledOnce()
    await expect(grouping.onMoveGroup).toHaveBeenCalledWith({ days: 1, time: 0 })
    await expect(grouping.onMove).not.toHaveBeenCalled()
    card.focus()
    await userEvent.keyboard('{Alt>}{ArrowRight}{/Alt}')
    await expect(grouping.onMoveGroup).toHaveBeenCalledTimes(2)
    await expect(grouping.onMove).not.toHaveBeenCalled()
    const edge = card.querySelector<HTMLElement>('span.bottom-0.cursor-ns-resize')
    if (!edge) throw new Error('no bottom edge')
    const { x, y } = edge.getBoundingClientRect()
    const to = { ...MOUSE, clientX: x + 10, clientY: y + 2 + hourPx(canvasElement) }
    await fireEvent.pointerDown(edge, { ...MOUSE, clientX: x + 10, clientY: y + 2 })
    await fireEvent.pointerMove(window, { ...MOUSE, clientX: x + 10, clientY: y + 10 })
    await fireEvent.pointerMove(window, to)
    await fireEvent.pointerUp(window, to)
    await expect(grouping.onMove).toHaveBeenCalledOnce()
    await expect(grouping.onMove).toHaveBeenCalledWith(expect.objectContaining({ uid: tuesdayGym.uid }), {
      s: tuesdayGym.s,
      e: tuesdayGym.e + HOUR_MS,
    })
    await expect(grouping.onMoveGroup).toHaveBeenCalledTimes(2)
  },
}

const lateCall = extra({
  title: 'Поздний созвон',
  start: `${ymd(fixtureWeek + DAY)}T14:00`,
  end: `${ymd(fixtureWeek + DAY)}T15:00`,
})
const withLateCall = weekWith(lateCall)
const lateCallAt = onDay(lateCall.uid, 1, withLateCall)

/** Pulled past the last hour drawn, the group waits where its latest member ends at that hour: none is left behind. */
export const TheGroupStopsAtTheLastHour: Story = {
  args: { ...picking, ...grouping, items: withLateCall, picked: [lateCallAt, thursdayHour] },
  play: async ({ canvasElement }) => {
    resetGrouping()
    const last = lastHourDrawn(canvasElement)
    await expect(lateCallAt.e).toBe(startOfDay(lateCallAt.e) + last * HOUR_MS)
    const to = { day: ymd(fixtureWeek + 4 * DAY), dy: 2 * hourPx(canvasElement) }
    await carryTo(canvasElement, cardFor(canvasElement, thursdayHour), to)
    await expect(grouping.onMoveGroup).toHaveBeenCalledOnce()
    const [shift] = grouping.onMoveGroup.mock.calls[0] ?? []
    await expect(shift?.days).toBe(1)
    await expect(shift?.time).toBe(0)
  },
}

const dayAway = extra({
  title: 'Дача',
  start: `${ymd(fixtureWeek + DAY)}T00:00`,
  end: `${ymd(fixtureWeek + 2 * DAY)}T00:00`,
  allDay: true,
})
const withDayAway = weekWith(dayAway)
const dayAwayAt = onDay(dayAway.uid, 1, withDayAway)

/** An all-day member goes by the days alone; held by its chip, the group moves by whole days. */
export const AnAllDayMemberTakesTheDaysOnly: Story = {
  args: { ...picking, ...grouping, items: withDayAway, picked: [dayAwayAt, thursdayHour] },
  play: async ({ canvasElement }) => {
    resetGrouping()
    const chip = cardFor(canvasElement, dayAwayAt)
    const to = { day: ymd(fixtureWeek + 4 * DAY), dy: hourPx(canvasElement) }
    await carryTo(canvasElement, cardFor(canvasElement, thursdayHour), to, async () => {
      const wednesday = columnOf(canvasElement, ymd(fixtureWeek + 2 * DAY)).getBoundingClientRect()
      await waitFor(() => {
        const box = chip.getBoundingClientRect()
        return expect([box.left > wednesday.left, box.right < wednesday.right]).toEqual([true, true])
      })
      await expect(chip).toHaveAttribute('data-carried')
    })
    await expect(grouping.onMoveGroup).toHaveBeenLastCalledWith({ days: 1, time: HOUR_MS })
    await carry(canvasElement, chip, ymd(fixtureWeek + 3 * DAY), async () => {
      await waitFor(() => expect(carriedParts(canvasElement)).toContain(`${ymd(fixtureWeek + 5 * DAY)} 12:00–13:00`))
    })
    await expect(grouping.onMoveGroup).toHaveBeenLastCalledWith({ days: 2, time: 0 })
    await expect(grouping.onMove).not.toHaveBeenCalled()
  },
}

/** An event outside the picks is dragged alone: the picks are let go once it moves, and a press alone keeps them. */
export const ANonMemberDragsAlone: Story = {
  args: { ...picking, ...grouping, picked: [mondayHour, thursdayHour] },
  play: async ({ canvasElement }) => {
    resetGrouping()
    const card = cardFor(canvasElement, wednesdayLab)
    const { x, y } = card.getBoundingClientRect()
    await fireEvent.pointerDown(card, { ...MOUSE, clientX: x + 10, clientY: y + 10 })
    await fireEvent.pointerUp(window, { ...MOUSE, clientX: x + 10, clientY: y + 10 })
    await expect(picking.onClearPicks).not.toHaveBeenCalled()
    await carry(canvasElement, card, ymd(fixtureWeek + 3 * DAY))
    await expect(grouping.onMove).toHaveBeenCalledOnce()
    await expect(grouping.onMove).toHaveBeenCalledWith(expect.objectContaining({ uid: wednesdayLab.uid }), {
      s: wednesdayLab.s + DAY,
      e: wednesdayLab.e + DAY,
    })
    await expect(picking.onClearPicks).toHaveBeenCalledOnce()
    await expect(grouping.onMoveGroup).not.toHaveBeenCalled()
  },
}

/** Alt + arrows on a member move the group by a day or half an hour; with Shift they change that event's length alone. */
export const AltArrowsMoveTheGroup: Story = {
  args: { ...picking, ...grouping, picked: [mondayHour, thursdayHour] },
  play: async ({ canvasElement }) => {
    resetGrouping()
    cardFor(canvasElement, thursdayHour).focus()
    await userEvent.keyboard('{Alt>}{ArrowRight}{/Alt}')
    await expect(grouping.onMoveGroup).toHaveBeenLastCalledWith({ days: 1, time: 0 })
    await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}')
    await expect(grouping.onMoveGroup).toHaveBeenLastCalledWith({ days: 0, time: SNAP })
    await userEvent.keyboard('{Alt>}{Shift>}{ArrowDown}{/Shift}{/Alt}')
    await expect(grouping.onMoveGroup).toHaveBeenCalledTimes(2)
    await expect(grouping.onMove).toHaveBeenCalledOnce()
    await expect(grouping.onMove).toHaveBeenCalledWith(expect.objectContaining({ uid: thursdayHour.uid }), {
      s: thursdayHour.s,
      e: thursdayHour.e + SNAP,
    })
  },
}

/** Alt + ↑ or ↓ on a focused all-day member does nothing, while Alt + → still moves the group a day. */
export const AltUpDownOnAnAllDayMemberDoesNothing: Story = {
  args: { ...picking, ...grouping, items: withDayAway, picked: [dayAwayAt, thursdayHour] },
  play: async ({ canvasElement }) => {
    resetGrouping()
    cardFor(canvasElement, dayAwayAt).focus()
    await userEvent.keyboard('{Alt>}{ArrowUp}{ArrowDown}{/Alt}')
    await expect(grouping.onMoveGroup).not.toHaveBeenCalled()
    await userEvent.keyboard('{Alt>}{ArrowRight}{/Alt}')
    await expect(grouping.onMoveGroup).toHaveBeenCalledOnce()
    await expect(grouping.onMoveGroup).toHaveBeenCalledWith({ days: 1, time: 0 })
  },
}

/** Escape gives a group drag up: nothing moves, the picks stay, and the page never hears that key. */
export const EscInAGroupDragKeepsThePicks: Story = {
  args: { ...picking, ...grouping, picked: [mondayHour, thursdayHour] },
  play: async ({ canvasElement }) => {
    resetGrouping()
    const page = fn()
    document.addEventListener('keydown', page)
    try {
      const card = cardFor(canvasElement, thursdayHour)
      const { x, y } = card.getBoundingClientRect()
      const over = { ...MOUSE, clientX: x + 10, clientY: y + 10 + hourPx(canvasElement) }
      await fireEvent.pointerDown(card, { ...MOUSE, clientX: x + 10, clientY: y + 10 })
      await fireEvent.pointerMove(window, { ...MOUSE, clientX: x + 10, clientY: y + 20 })
      await fireEvent.pointerMove(window, over)
      await waitFor(() => expect(canvasElement.querySelectorAll('[data-carried]')).toHaveLength(2))
      const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
      document.dispatchEvent(escape)
      await expect(escape.defaultPrevented).toBe(true)
      await expect(page).not.toHaveBeenCalled()
      await fireEvent.pointerUp(window, over)
    } finally {
      document.removeEventListener('keydown', page)
    }
    await expect(canvasElement.querySelector('[data-carried]')).toBeNull()
    await expect(grouping.onMoveGroup).not.toHaveBeenCalled()
    await expect(grouping.onMove).not.toHaveBeenCalled()
    await expect(picking.onClearPicks).not.toHaveBeenCalled()
  },
}

/**
 * A group held at the right edge of the days turns the week as one event does: its members are drawn in the week
 * that came, and the drop sends one shift that puts the event held on the day it is held over.
 */
export const AGroupHeldAtTheEdgeTurns: Story = {
  args: { ...picking, ...grouping, picked: [mondayHour, mondayNextHour] },
  render: (args) => <Turning {...args} />,
  play: async ({ canvasElement }) => {
    turned.mockClear()
    resetGrouping()
    const card = cardFor(canvasElement, mondayHour)
    const edge = lastColumn(canvasElement)?.getBoundingClientRect()
    if (!edge) throw new Error('no last column')
    const { x, y } = card.getBoundingClientRect()
    await fireEvent.pointerDown(card, { ...MOUSE, clientX: x + 20, clientY: y + 10 })
    await fireEvent.pointerMove(window, { ...MOUSE, clientX: x + 40, clientY: y + 10 })
    await fireEvent.pointerMove(window, { ...MOUSE, clientX: edge.right - 6, clientY: y + 10 })
    await waitFor(() => expect(turned).toHaveBeenCalledOnce(), { timeout: 1500 })
    // Out of the turn zone, still over the last day: a second turn cannot come while the checks below wait.
    await fireEvent.pointerMove(window, { ...MOUSE, clientX: edge.right - 60, clientY: y + 10 })
    await expect(turned).toHaveBeenCalledWith(fixtureWeek + 7 * DAY)
    const sunday = ymd(fixtureWeek + 13 * DAY)
    await waitFor(() =>
      expect(carriedParts(canvasElement).toSorted()).toEqual([`${sunday} 12:00–13:00`, `${sunday} 13:00–14:00`]),
    )
    await expect(canvasElement.querySelector('[data-count]')).toHaveTextContent('2')
    await fireEvent.pointerUp(window, { ...MOUSE, clientX: edge.right - 60, clientY: y + 10 })
    await expect(grouping.onMoveGroup).toHaveBeenCalledOnce()
    const [shift] = grouping.onMoveGroup.mock.calls[0] ?? []
    await expect(shift && startOfDay(mondayHour.s) + shift.days * DAY).toBe(fixtureWeek + 13 * DAY)
    await expect(shift?.time).toBe(0)
    await expect(grouping.onMove).not.toHaveBeenCalled()
  },
}

/** A title that wraps in one hour's block, so the time line under it is cut. */
const LONG_MISSED = 'Deploy an Agent with Agent Engine, memory and tools'
const pastSessions = weekItems.filter((o) => isSession(o) && o.e <= fixtureNow)
const [kept, passed, forgotten] = pastSessions.slice(-3)
const outcomes = weekItems.map((o) =>
  o === kept
    ? { ...o, done: true, skipped: false }
    : o === passed
      ? { ...o, done: true, skipped: true }
      : o === forgotten
        ? { ...o, done: false, skipped: false, title: LONG_MISSED, e: o.s + HOUR_MS }
        : o,
)
/** The course's colour as `--c` resolves on the card, read from a probe painted with it. */
const courseColourOn = (card: HTMLElement) => {
  const probe = document.createElement('i')
  probe.className = 'bg-cal'
  card.append(probe)
  const colour = getComputedStyle(probe).backgroundColor
  probe.remove()
  return colour
}

/** The colour of a card's time line, which is grey. */
/** The grey that reads on a tinted block: the colour `text-muted-ink` resolves to where `el` stands. */
const mutedInk = (el: HTMLElement) => {
  const probe = document.createElement('i')
  probe.className = 'text-muted-ink'
  el.append(probe)
  const { color } = getComputedStyle(probe)
  probe.remove()
  return color
}

const time = (card: HTMLElement) => getComputedStyle(card.querySelector('small') ?? card).color

/**
 * A session ended unticked on the study day still under way waits for its mark: «ждёт отметки» in grey, no red outline
 * and no red ring. Once its study day ends it is missed.
 */
export const AnEndedSessionWaitsUntilItsDayEnds: Story = {
  args: {
    items: outcomes,
    now: forgotten ? forgotten.s + 2 * HOUR_MS : fixtureNow,
  },
  play: async ({ canvasElement }) => {
    if (!forgotten) throw new Error('the week has no past session')
    const card = cardFor(canvasElement, forgotten)
    // The card rises in; the word is in sight once it has.
    await waitFor(() => expect(within(card).getByText(m.waiting_mark())).toBeVisible())
    await expect(card).not.toHaveAttribute('data-red')
    await expect(card.querySelector('[data-missed]')).toBeNull()
  },
}

/**
 * Done, skipped and missed told apart, none struck through and none faded by opacity. Done: a thin edge in the full
 * course colour, a faint fill, a grey title and ✓. Skipped: a dashed edge and the word in grey, not red. Missed: the
 * edge and fill as ahead, a red outline, and the red mark and «не отмечено» on the title line before an ink title, so
 * a one-hour block whose title wraps still shows the word.
 */
export const KeptSkippedAndMissed: Story = {
  args: { items: outcomes },
  play: async ({ canvasElement }) => {
    if (!kept || !passed || !forgotten) throw new Error('the week has fewer than three past sessions')
    const [done, skipped, missed] = [kept, passed, forgotten].map((o) => cardFor(canvasElement, o))
    if (!done || !skipped || !missed) return
    for (const card of [done, skipped, missed]) {
      const title = card.querySelector('b')
      await expect(title && getComputedStyle(title).textDecorationLine).toBe('none')
      // The card rises in; once it has, nothing fades it.
      await waitFor(() => expect(getComputedStyle(card).opacity).toBe('1'))
      await expect(getComputedStyle(card).borderLeftColor).toBe(courseColourOn(card))
    }

    await expect(done).toHaveTextContent('✓')
    await expect(getComputedStyle(done).borderLeftWidth).toBe('2px')

    const word = within(skipped).getByText(m.skipped_mark())
    await expect(getComputedStyle(word).color).toBe(mutedInk(skipped))
    await expect(getComputedStyle(skipped).borderLeftStyle).toBe('dashed')

    await expect(getComputedStyle(missed).borderLeftWidth).toBe('4px')
    const title = missed.querySelector('b')
    const ring = title?.querySelector<HTMLElement>('[data-missed]')
    if (!title || !ring) throw new Error('no missed mark on the title line')
    const said = within(ring).getByText(m.missed())
    await expect(said.getBoundingClientRect().width).toBeGreaterThan(20)
    const [inside, box] = [said.getBoundingClientRect(), missed.getBoundingClientRect()]
    await expect(inside.bottom).toBeLessThanOrEqual(box.bottom)
    await expect(inside.right).toBeLessThanOrEqual(box.right)
    await expect(getComputedStyle(title).color).not.toBe(time(missed))
    await expect(getComputedStyle(ring).color).not.toBe(time(missed))
    const red = document.createElement('i')
    red.className = 'bg-today'
    missed.append(red)
    const today = getComputedStyle(red).backgroundColor
    red.remove()
    await expect(getComputedStyle(missed).boxShadow).toContain(today)
  },
}

/** Today's date sits in a filled ink badge: red is left to now, late and missed. */
export const TodayIsInk: Story = {
  play: async ({ canvasElement }) => {
    const badge = canvasElement.querySelector<HTMLElement>('[aria-current="date"]')
    await expect(badge).not.toBeNull()
    const other = [...canvasElement.querySelectorAll<HTMLElement>('b.text-ink')].at(0)
    await expect(other).toBeDefined()
    await expect(badge && getComputedStyle(badge).backgroundColor).toBe(other && getComputedStyle(other).color)
  },
}

const LONG_ALL_DAY = 'Теймур: день рождения, праздник у бабушки в деревне'

/**
 * An all-day event's chip wears its calendar's colour, a dot and a tint, as in the month: red is not today's. A long
 * title is cut inside its own day, never running into the next.
 */
export const AnAllDayChipWearsItsCalendar: Story = {
  args: {
    items: occurrences(
      {
        ...fixturePlan,
        events: [
          ...fixturePlan.events,
          extra({ allDay: true }),
          extra({
            uid: 'long@learning-curve',
            title: LONG_ALL_DAY,
            start: '2026-12-04T00:00',
            end: '2026-12-05T00:00',
            allDay: true,
          }),
        ],
      },
      fixtureWeek,
      fixtureWeek + 7 * DAY,
      new Set(),
    ),
  },
  play: async ({ canvasElement }) => {
    const chips = [...canvasElement.querySelectorAll<HTMLElement>('[data-day]:not([data-column]) button')]
    const long = chips.find((b) => b.textContent.includes(LONG_ALL_DAY))
    const cell = long?.closest<HTMLElement>('[data-day]')
    if (!long || !cell) throw new Error('no long all-day chip')
    await expect(long.getBoundingClientRect().right).toBeLessThanOrEqual(cell.getBoundingClientRect().right + 0.5)
    const chip = chips.find((b) => b.textContent.includes('Поездка'))
    if (!chip) throw new Error('no all-day chip')
    const dot = chip.querySelector<HTMLElement>('.bg-cal')
    await expect(dot).not.toBeNull()
    await expect(dot && getComputedStyle(dot).backgroundColor).toBe(courseColourOn(chip))
    const ink = [...canvasElement.querySelectorAll<HTMLElement>('b')].find((b) => b.className.includes('text-ink'))
    await expect(getComputedStyle(chip).color).toBe(ink && getComputedStyle(ink).color)
  },
}
