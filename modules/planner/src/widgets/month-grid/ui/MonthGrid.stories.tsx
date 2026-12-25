import { fmtHours } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import {
  countsToBudget,
  DAY,
  durationHours,
  mondayOf,
  occurrences,
  parseLocal,
  startOfDay,
  startOfMonth,
  toLocalString,
  ymd,
  type DayKind,
  type GroupShift,
  type Occurrence,
  type Plan,
  type PlanEvent,
} from '@lc/plan-domain'
import { fixtureNow, fixturePlan, itemAt } from '@lc/plan-domain/fixtures'
import type { OtherEvent } from '@lc/plan-domain/sync'
import { asRead } from '@lc/ui/testing'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState, type ComponentProps } from 'react'
import { expect, fireEvent, fn, userEvent, waitFor } from 'storybook/test'

import { eventKey } from '../../../shared/lib'
import { MonthGrid } from './MonthGrid'

function month(offset: number, plan: Plan = fixturePlan) {
  const monthStart = startOfMonth(fixtureNow, offset)
  const gridStart = mondayOf(monthStart)
  const weeks = Math.ceil((startOfMonth(monthStart, 1) - gridStart) / (7 * DAY))
  const items = occurrences(plan, gridStart, gridStart + weeks * 7 * DAY, new Set())
  return { monthStart, gridStart, weeks, items }
}

const meta = {
  title: 'Planner/Widgets/MonthGrid',
  component: MonthGrid,
  args: { plan: fixturePlan, ...month(0), now: fixtureNow, onSelect: fn(), onPickDay: fn(), onMove: fn() },
  argTypes: { plan: { control: false }, items: { control: false } },
} satisfies Meta<typeof MonthGrid>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

/**
 * A title cut short keeps its hidden counter inside itself. Held by the grid instead, the counter sits where the uncut
 * title would end, past the last day, and the month scrolls sideways.
 */
export const ALongTitleDoesNotWidenTheGrid: Story = {
  args: {
    items: month(0).items.map((o) => ({
      ...o,
      title: `${'A module whose name runs far past one day. '.repeat(6)}${o.title}`,
    })),
  },
  play: async ({ canvasElement }) => {
    const parts = [...canvasElement.querySelectorAll<HTMLElement>('[data-part]')]
    await expect(parts.length).toBeGreaterThan(0)
    for (const part of parts) {
      const title = part.previousElementSibling
      await expect(title?.querySelector<HTMLElement>('.sr-only')?.offsetParent).toBe(title)
    }
  },
}

/**
 * In a day too narrow for the time, the title and the counter on one line, the part counter stays whole inside its
 * chip and the title keeps room to be read: it was cut to «2/» and the title to 1 to 3 letters.
 */
export const NarrowDaysKeepTheCounterWhole: Story = {
  decorators: [
    (Story) => (
      <div className="w-[520px]">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const parts = [...canvasElement.querySelectorAll<HTMLElement>('[data-part]')]
    await expect(parts.length).toBeGreaterThan(0)
    for (const part of parts) {
      const chip = part.closest('button')?.getBoundingClientRect()
      const at = part.getBoundingClientRect()
      if (!chip) throw new Error('no chip')
      await expect(at.width).toBeGreaterThan(0)
      await expect(at.left).toBeGreaterThanOrEqual(chip.left)
      await expect(at.right).toBeLessThanOrEqual(chip.right + 0.5)
      await expect(part.textContent).toMatch(/^\d+\/\d+$/)
      const title = part.previousElementSibling
      await expect(title?.getBoundingClientRect().width).toBeGreaterThan(40)
    }
  },
}

/** On a phone the day is one dot per event, so the month needs no sideways scroll. */
export const APhoneMonthIsDotsAndFits: Story = {
  globals: { viewport: { value: 'mobile2', isRotated: false } },
  play: async ({ canvasElement }) => {
    const box = canvasElement.querySelector<HTMLElement>('[data-month-day]')?.parentElement?.parentElement
    if (!box) throw new Error('no month box')
    await expect(box.scrollWidth).toBeLessThanOrEqual(box.clientWidth)
    const dots = canvasElement.querySelectorAll('[data-month-dots]')
    await expect(dots.length).toBeGreaterThan(0)
    await expect(canvasElement.querySelector('[data-key]')?.getBoundingClientRect().width).toBe(0)
  },
}

export const NextMonth: Story = { args: month(1) }

/** The day of the fixture's clock, at midnight, and that time of day */
const otherDay = startOfDay(fixtureNow)
const HOUR_MS = 3_600_000
const others = (onOpen: (event: OtherEvent) => void) => ({
  events: [
    { title: 'Стендап', s: otherDay + 9.5 * HOUR_MS, e: otherDay + 10 * HOUR_MS, calendar: 'outlook/main' },
    { title: 'Ретро', s: otherDay + 16 * HOUR_MS, e: otherDay + 17 * HOUR_MS, calendar: 'outlook/main' },
    { title: 'Ужин', s: otherDay + 19 * HOUR_MS, e: otherDay + 20 * HOUR_MS, calendar: 'outlook/main' },
    { title: 'Лекция', s: otherDay + 21 * HOUR_MS, e: otherDay + 22 * HOUR_MS, calendar: 'outlook/main' },
  ],
  colorOf: () => '#0078d4',
  nameOf: () => 'Calendar',
  onOpen,
})

/**
 * Each day lists the shown account calendars' events after the plan's, a ring in their calendar's colour; what does
 * not fit is counted in "more", and a click opens the read-only card.
 */
export const OtherCalendars: Story = {
  args: { others: others(fn()) },
  play: async ({ args, canvasElement }) => {
    const cell = canvasElement.querySelector(`[data-month-day="${otherDay}"]`)
    if (!(cell instanceof HTMLElement)) throw new Error('No cell for the day')
    const shown = cell.querySelectorAll('[data-other]')
    await expect(shown.length).toBeGreaterThan(0)
    await expect(shown.length).toBeLessThan(4)
    await expect(cell).toHaveTextContent(new RegExp(m.and_more({ count: 9 }).replace('9', '\\d+')))
    // The day's study hours are the plan's alone.
    const study = args.items
      .filter((o) => startOfDay(o.s) === otherDay && countsToBudget(o))
      .reduce((sum, o) => sum + durationHours(o), 0)
    const hours = cell.querySelector(`[data-tip="${m.study_that_day()}"]`)
    if (study > 0) await expect(hours).toHaveTextContent(asRead(fmtHours(study)))
    else await expect(hours).toBeNull()
    const [first] = shown
    if (!(first instanceof HTMLElement)) throw new Error('No event of an other calendar')
    await userEvent.click(first)
    await expect(args.others?.onOpen).toHaveBeenCalled()
  },
}

/** Without `onMove` the events cannot be dragged to another day. */
export const ReadOnly: StoryObj<typeof MonthGrid> = { args: { onMove: undefined } }

const MINUTE = 60_000
const ROOT = 'certs-011@learning-curve'
const SECOND = 'sitting-2@learning-curve'
/** An ordinary session of the fixture week */
const ORDINARY = 'certs-012@learning-curve'

/** The fixture plan where the session ROOT stopped unfinished and went on in a second sitting the next day. */
const linked: Plan = (() => {
  const first = itemAt(fixturePlan.events.filter((e) => e.uid === ROOT))
  const start = toLocalString(parseLocal(first.start) + DAY)
  const second: PlanEvent = {
    ...first,
    uid: SECOND,
    start,
    end: toLocalString(parseLocal(start) + 30 * MINUTE),
    from: ROOT,
    done: false,
  }
  return {
    ...fixturePlan,
    events: [
      ...fixturePlan.events.map((e) => (e.uid === ROOT ? { ...e, done: true, actual: 25, unfinished: true } : e)),
      second,
    ],
  }
})()
/** "Part 2 of 2" with any numbers */
const partText = () => new RegExp(m.sitting_part({ index: 0, count: 0 }).replaceAll('0', String.raw`\d+`))

const chipOf = (canvas: HTMLElement, uid: string) =>
  [...canvas.querySelectorAll<HTMLElement>('[data-key]')].find((c) => c.dataset.key?.startsWith(`${uid}-`))

/** The chips of a session's sittings carry the link icon, named for a screen reader; an ordinary session's chip has none. */
export const SittingsLinked: Story = {
  args: { plan: linked, ...month(0, linked) },
  play: async ({ canvasElement }) => {
    const labels = [ROOT, SECOND].map((uid) =>
      chipOf(canvasElement, uid)?.querySelector('[role="img"]')?.getAttribute('aria-label'),
    )
    await expect(labels).toEqual([1, 2].map((index) => m.sitting_part({ index, count: 2 })))
    const ordinary = chipOf(canvasElement, ORDINARY)
    await expect(ordinary).toBeDefined()
    await expect(ordinary?.querySelector('[role="img"]')).toBeNull()
    await expect(ordinary?.textContent).not.toMatch(partText())
  },
}

const threadOf = (canvas: HTMLElement) => canvas.querySelector('[data-month-thread]')

/** Hovering a sitting rings its other sittings, fades the rest and joins them with a numbered thread. */
export const SittingsHovered: Story = {
  args: { plan: linked, ...month(0, linked) },
  play: async ({ canvasElement }) => {
    const root = chipOf(canvasElement, ROOT)
    await expect(root).toBeDefined()
    if (!root) return
    await userEvent.hover(root)
    await waitFor(() => expect(chipOf(canvasElement, SECOND)?.dataset.thread).toBe('sister'))
    await expect(chipOf(canvasElement, ORDINARY)?.dataset.thread).toBe('faded')
    await expect(root.dataset.thread).toBeUndefined()
    await expect([...(threadOf(canvasElement)?.querySelectorAll('text') ?? [])].map((t) => t.textContent)).toEqual([
      '1',
      '2',
    ])
    await userEvent.unhover(root)
    await waitFor(() => expect(threadOf(canvasElement)).toBeNull())
    await expect(chipOf(canvasElement, ORDINARY)?.dataset.thread).toBeUndefined()
  },
}

/** Keyboard focus on a sitting draws its thread as a hover does. */
export const SittingFocused: Story = {
  args: { plan: linked, ...month(0, linked) },
  play: async ({ canvasElement }) => {
    chipOf(canvasElement, SECOND)?.focus({ focusVisible: true })
    await waitFor(() => expect(threadOf(canvasElement)).not.toBeNull())
    await expect(chipOf(canvasElement, ROOT)?.dataset.thread).toBe('sister')
  },
}

/** The three parts of one topic in the fixture month, the lab between them and Saturday's buffer of another calendar */
const TOPIC = ['certs-014@learning-curve', 'certs-016@learning-curve', 'certs-017@learning-curve']
const TOPIC_BETWEEN = 'certs-015@learning-curve'
const ELSEWHERE = 'journey-002@learning-curve'

/** A chip cuts the topic and keeps the counter that tells its parts apart. */
export const APartKeepsItsMark: Story = {
  play: async ({ canvasElement }) => {
    const marks = TOPIC.map((uid) => chipOf(canvasElement, uid)?.querySelector<HTMLElement>('[data-part]'))
    await expect(marks.map((mark) => mark?.textContent)).toEqual(['1/3', '2/3', '3/3'])
    await expect(marks.map((mark) => (mark?.getBoundingClientRect().width ?? 0) > 0)).toEqual([true, true, true])
    await expect(chipOf(canvasElement, ROOT)?.querySelector('[data-part]')).toBeNull()
  },
}

/**
 * Hovering a part of a topic rings its other parts and joins them with a whole numbered line; the rest of the course
 * keeps its strength and other calendars fade.
 */
export const TopicHovered: Story = {
  play: async ({ canvasElement }) => {
    const [first, second, third] = TOPIC.map((uid) => chipOf(canvasElement, uid))
    await expect(second).toBeDefined()
    if (!second) return
    await userEvent.hover(second)
    await waitFor(() => expect([first, third].map((chip) => chip?.dataset.thread)).toEqual(['sister', 'sister']))
    await expect(chipOf(canvasElement, TOPIC_BETWEEN)?.dataset.thread).toBeUndefined()
    await expect(chipOf(canvasElement, ELSEWHERE)?.dataset.thread).toBe('faded')
    await expect([...(threadOf(canvasElement)?.querySelectorAll('text') ?? [])].map((t) => t.textContent)).toEqual([
      '1',
      '2',
      '3',
    ])
    await expect(threadOf(canvasElement)?.querySelector('[data-thread-link]')).not.toHaveAttribute('stroke-dasharray')
  },
}

/** The topic's second part split in two on its day: 12:00–12:30 and 12:30–13:00 */
const SPLIT = 'split-2b@learning-curve'
const splitTopic: Plan = (() => {
  const second = itemAt(fixturePlan.events.filter((e) => e.uid === itemAt(TOPIC.slice(1))))
  const half = toLocalString(parseLocal(second.start) + 30 * MINUTE)
  return {
    ...fixturePlan,
    events: [
      ...fixturePlan.events.map((e) => (e.uid === second.uid ? { ...e, end: half } : e)),
      { ...second, uid: SPLIT, start: half, from: second.uid },
    ],
  }
})()

/**
 * Hovering a half of a split part draws its topic: `2a` and `2b` on a dashed link, the parts on a whole one. The third
 * part is the fourth event of its day, behind "+N more", so it has no chip to join.
 */
export const SplitPartHovered: Story = {
  args: { plan: splitTopic, ...month(0, splitTopic) },
  play: async ({ canvasElement }) => {
    const half = chipOf(canvasElement, SPLIT)
    await expect(half).toBeDefined()
    if (!half) return
    await expect(chipOf(canvasElement, itemAt(TOPIC.slice(2)))).toBeUndefined()
    await userEvent.hover(half)
    await waitFor(() =>
      expect(TOPIC.slice(0, 2).map((uid) => chipOf(canvasElement, uid)?.dataset.thread)).toEqual(['sister', 'sister']),
    )
    await expect([...(threadOf(canvasElement)?.querySelectorAll('text') ?? [])].map((t) => t.textContent)).toEqual([
      '1',
      '2a',
      '2b',
    ])
    const links = [...(threadOf(canvasElement)?.querySelectorAll('[data-thread-link]') ?? [])]
    await expect(links.map((link) => link.hasAttribute('stroke-dasharray'))).toEqual([false, true])
  },
}

/** With the threads switched off, hovering a part draws none. */
export const ThreadsSwitchedOff: Story = {
  args: { threads: false },
  play: async ({ canvasElement }) => {
    const chip = chipOf(canvasElement, itemAt(TOPIC))
    await expect(chip).toBeDefined()
    if (!chip) return
    await userEvent.hover(chip)
    await new Promise((resolve) => setTimeout(resolve, 100))
    await expect(threadOf(canvasElement)).toBeNull()
    await expect(canvasElement.querySelector('[data-thread]')).toBeNull()
  },
}

/** A session marked unfinished that has not gone on yet has nothing to join: the month stays as it is. */
export const LoneSittingHovered: Story = {
  args: (() => {
    const lone: Plan = {
      ...fixturePlan,
      events: fixturePlan.events.map((e) => (e.uid === ROOT ? { ...e, done: true, actual: 25, unfinished: true } : e)),
    }
    return { plan: lone, ...month(0, lone) }
  })(),
  play: async ({ canvasElement }) => {
    const root = chipOf(canvasElement, ROOT)
    await expect(root).toBeDefined()
    if (!root) return
    await userEvent.hover(root)
    await expect(threadOf(canvasElement)).toBeNull()
    await expect(chipOf(canvasElement, ORDINARY)?.dataset.thread).toBeUndefined()
  },
}

const dropped = fn()

/** While an event is dragged, the day under the pointer shows it rising in; the drop moves it there. */
export const DragPreviewsTheDay: Story = {
  args: { onMove: dropped },
  play: async ({ canvasElement }) => {
    dropped.mockClear()
    const chip = chipOf(canvasElement, ORDINARY)
    const from = chip?.closest<HTMLElement>('[data-month-day]')
    await expect(chip && from).toBeTruthy()
    if (!chip || !from) return
    const target = [...canvasElement.querySelectorAll<HTMLElement>('[data-month-day]')].find(
      (cell) => Number(cell.dataset.monthDay) === Number(from.dataset.monthDay) + 2 * DAY,
    )
    await expect(target).toBeDefined()
    if (!target) return
    const start = chip.getBoundingClientRect()
    const end = target.getBoundingClientRect()
    const pointer = { pointerId: 1, pointerType: 'mouse', button: 0 }
    await fireEvent.pointerDown(chip, { ...pointer, clientX: start.x + 10, clientY: start.y + 5 })
    await fireEvent.pointerMove(chip, { ...pointer, clientX: end.x + end.width / 2, clientY: end.bottom - 6 })
    const preview = await waitFor(() => {
      const found = target.querySelector<HTMLElement>('[data-preview]')
      if (!found) throw new Error('no preview in the target day')
      return found
    })
    await expect(preview.getAnimations().length).toBeGreaterThan(0)
    await fireEvent.pointerUp(chip, { ...pointer, clientX: end.x + end.width / 2, clientY: end.bottom - 6 })
    await expect(dropped).toHaveBeenCalledOnce()
    await expect(target.querySelector('[data-preview]')).toBeNull()
  },
}

/** A dragged chip travels with the pointer, held where it was grabbed, until it is dropped. */
export const DragCarriesTheChip: Story = {
  args: { onMove: fn() },
  play: async ({ canvasElement }) => {
    const chip = chipOf(canvasElement, ORDINARY)
    await expect(chip).toBeTruthy()
    if (!chip) return
    const start = chip.getBoundingClientRect()
    const grab = { x: 10, y: 5 }
    const pointer = { pointerId: 1, pointerType: 'mouse', button: 0 }
    // The pointer goes there, and the carried chip's top left corner, rounded to whole px, is expected that far off it.
    const moveTo = async (dx: number, dy: number) => {
      const at = { x: start.x + grab.x + dx, y: start.y + grab.y + dy }
      await fireEvent.pointerMove(chip, { ...pointer, clientX: at.x, clientY: at.y })
      const carried = await waitFor(() => {
        const found = canvasElement.querySelector<HTMLElement>('[data-carried]')
        if (!found) throw new Error('no chip under the pointer')
        return found
      })
      const box = carried.getBoundingClientRect()
      await expect([box.x, box.y, box.width].map(Math.round)).toEqual(
        [at.x - grab.x, at.y - grab.y, start.width].map(Math.round),
      )
      return carried
    }
    await fireEvent.pointerDown(chip, { ...pointer, clientX: start.x + grab.x, clientY: start.y + grab.y })
    await expect(canvasElement.querySelector('[data-carried]')).toBeNull()
    await moveTo(140, 60)
    const carried = await moveTo(260, 170)
    await expect(carried.textContent).toBe(chip.textContent)
    await fireEvent.pointerUp(chip, { ...pointer, clientX: start.x + 270, clientY: start.y + 175 })
    await expect(canvasElement.querySelector('[data-carried]')).toBeNull()
  },
}

const monthTurned = fn<(day: number) => void>()
const droppedAway = fn<NonNullable<ComponentProps<typeof MonthGrid>['onMove']>>()

/** Stands in for the page: the grid shows the month it asks for. */
function TurningMonth(props: ComponentProps<typeof MonthGrid>) {
  const [monthStart, setMonthStart] = useState(props.monthStart)
  const gridStart = mondayOf(monthStart)
  const weeks = Math.ceil((startOfMonth(monthStart, 1) - gridStart) / (7 * DAY))
  return (
    <MonthGrid
      {...props}
      monthStart={monthStart}
      gridStart={gridStart}
      weeks={weeks}
      items={occurrences(fixturePlan, gridStart, gridStart + weeks * 7 * DAY, new Set())}
      onTurn={(day) => {
        monthTurned(day)
        setMonthStart(startOfMonth(day))
      }}
    />
  )
}

/**
 * A chip held at the bottom of the weeks turns the month, and the drop lands on the day under the pointer in the
 * month that came, at the event's own time.
 */
export const ChipHeldAtTheBottomTurns: Story = {
  args: { onMove: droppedAway },
  render: (args) => <TurningMonth {...args} />,
  play: async ({ args, canvasElement }) => {
    monthTurned.mockClear()
    droppedAway.mockClear()
    const chip = chipOf(canvasElement, ORDINARY)
    const cells = [...canvasElement.querySelectorAll<HTMLElement>('[data-month-day]')]
    const bottom = cells.at(-1)?.getBoundingClientRect().bottom
    if (!chip || bottom === undefined) throw new Error('no chip to drag')
    const start = chip.getBoundingClientRect()
    const pointer = { pointerId: 1, pointerType: 'mouse', button: 0 }
    await fireEvent.pointerDown(chip, { ...pointer, clientX: start.x + 10, clientY: start.y + 5 })
    await fireEvent.pointerMove(window, { ...pointer, clientX: start.x + 12, clientY: start.y + 40 })
    await fireEvent.pointerMove(window, { ...pointer, clientX: start.x + 12, clientY: bottom - 6 })
    await waitFor(() => expect(canvasElement.querySelector('[data-turn="forward"]')).not.toBeNull())
    await expect(monthTurned).not.toHaveBeenCalled()
    await waitFor(() => expect(monthTurned).toHaveBeenCalledOnce(), { timeout: 1500 })
    await expect(startOfMonth(monthTurned.mock.calls[0]?.[0] ?? 0)).toBe(startOfMonth(args.monthStart, 1))
    // Away from the edge, over a day of the month that came.
    const target = await waitFor(() => {
      const found = canvasElement.querySelector<HTMLElement>(
        `[data-month-day="${startOfMonth(args.monthStart, 1) + 9 * DAY}"]`,
      )
      if (!found) throw new Error('the next month is not drawn')
      return found
    })
    const at = target.getBoundingClientRect()
    await fireEvent.pointerMove(window, { ...pointer, clientX: at.x + 20, clientY: at.y + 20 })
    await fireEvent.pointerUp(window, { ...pointer, clientX: at.x + 20, clientY: at.y + 20 })
    await expect(droppedAway).toHaveBeenCalledOnce()
    const [occurrence, slot] = droppedAway.mock.calls[0] ?? []
    await expect(slot && startOfDay(slot.s)).toBe(startOfMonth(args.monthStart, 1) + 9 * DAY)
    await expect(slot && occurrence && (slot.s - occurrence.s) % DAY).toBe(0)
    await expect(canvasElement.querySelector('[data-turn]')).toBeNull()
  },
}

/** Let go right after the month has turned, without another move: the day under the pointer is in the month shown. */
export const DropRightAfterATurn: Story = {
  args: { onMove: droppedAway },
  render: (args) => <TurningMonth {...args} />,
  play: async ({ args, canvasElement }) => {
    monthTurned.mockClear()
    droppedAway.mockClear()
    const chip = chipOf(canvasElement, ORDINARY)
    const bottom = [...canvasElement.querySelectorAll<HTMLElement>('[data-month-day]')].at(-1)?.getBoundingClientRect()
    if (!chip || !bottom) throw new Error('no chip to drag')
    const start = chip.getBoundingClientRect()
    const pointer = { pointerId: 1, pointerType: 'mouse', button: 0 }
    const held = { ...pointer, clientX: start.x + 12, clientY: bottom.bottom - 40 }
    await fireEvent.pointerDown(chip, { ...pointer, clientX: start.x + 10, clientY: start.y + 5 })
    await fireEvent.pointerMove(window, { ...pointer, clientX: start.x + 12, clientY: start.y + 40 })
    await fireEvent.pointerMove(window, { ...held, clientY: bottom.bottom - 6 })
    await waitFor(() => expect(monthTurned).toHaveBeenCalledOnce(), { timeout: 1500 })
    const next = startOfMonth(args.monthStart, 1)
    await waitFor(() => expect(canvasElement.querySelector(`[data-month-day="${next + 9 * DAY}"]`)).not.toBeNull())
    await fireEvent.pointerUp(window, { ...held, clientY: bottom.bottom - 6 })
    await expect(droppedAway).toHaveBeenCalledOnce()
    const [, slot] = droppedAway.mock.calls[0] ?? []
    await expect(slot && slot.s >= mondayOf(next)).toBe(true)
  },
}

const trip: PlanEvent = {
  uid: 'trip@learning-curve',
  calendar: itemAt(fixturePlan.calendars).id,
  title: 'Поездка',
  start: '2026-12-01T00:00',
  end: '2026-12-04T00:00',
  description: '',
  kind: 'personal',
  availability: 'busy',
  allDay: true,
}

/** An all-day event of three days has its chip on each of them. */
export const AMultiDayEventFillsItsDays: Story = {
  args: month(0, { ...fixturePlan, events: [...fixturePlan.events, trip] }),
  play: async ({ canvasElement }) => {
    const days = [...canvasElement.querySelectorAll<HTMLElement>('[data-month-day]')]
      .filter((cell) => cell.textContent.includes('Поездка'))
      .map((cell) => ymd(Number(cell.dataset.monthDay)))
    await expect(days).toEqual(['2026-12-01', '2026-12-02', '2026-12-03'])
  },
}

const HOLIDAY: DayKind = 'holiday'
const awayTrip: Plan = {
  ...fixturePlan,
  meta: {
    ...fixturePlan.meta,
    days: [
      ...fixturePlan.meta.holidays.map((day) => ({ id: `holiday-${day}`, kind: HOLIDAY, from: day })),
      { id: 'trip', kind: 'vacation', from: '2026-12-14', to: '2026-12-16', name: 'Горы' },
    ],
  },
}

/** Time away is a layer: the days of a vacation and a holiday are tinted in «Личное»'s colour with nothing shown. */
export const DaysAwayAreTintedWhateverIsShown: Story = {
  args: { plan: awayTrip, ...month(0, awayTrip), items: [] },
  play: async ({ canvasElement }) => {
    const tinted = [...canvasElement.querySelectorAll<HTMLElement>('[data-month-day][data-away]')].map((cell) =>
      ymd(Number(cell.dataset.monthDay)),
    )
    await expect(tinted).toEqual(expect.arrayContaining(['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-25']))
    await expect(tinted).not.toContain('2026-12-17')
  },
}

const picking = {
  onPick: fn<(events: Occurrence[], how: 'toggle' | 'add') => void>(),
  onClearPicks: fn<() => void>(),
  onMoveGroup: fn<(shift: GroupShift) => void>(),
}
const resetPicking = () => {
  picking.onPick.mockClear()
  picking.onClearPicks.mockClear()
  picking.onMoveGroup.mockClear()
}

/** Two one-day events on different days, the first ones of the month, with their chips. */
function twoChips(canvas: HTMLElement, items: Occurrence[]) {
  const [a, b] = pickFirstTwo(items)
  const chipAt = (o: Occurrence | undefined) => o && canvas.querySelector<HTMLElement>(`[data-key="${eventKey(o)}"]`)
  const [ca, cb] = [chipAt(a), chipAt(b)]
  if (!a || !b || !ca || !cb) throw new Error('no two chips')
  return [
    { o: a, chip: ca },
    { o: b, chip: cb },
  ] as const
}

function pickFirstTwo(items: Occurrence[]): Occurrence[] {
  const out: Occurrence[] = []
  for (const o of items.toSorted((x, y) => x.s - y.s)) {
    if (o.away !== undefined || startOfDay(o.s) !== startOfDay(o.e - 1)) continue
    if (out.some((f) => startOfDay(f.s) === startOfDay(o.s))) continue
    out.push(o)
    if (out.length === 2) break
  }
  return out
}

const cellOf = (canvas: HTMLElement, day: number) => {
  const cell = canvas.querySelector<HTMLElement>(`[data-month-day="${day}"]`)
  if (!cell) throw new Error('no day cell')
  return cell
}

/** A Ctrl, Meta or Shift click picks the event instead of opening it, and Shift+Enter does the same. */
export const MonthModifierClickPicks: Story = {
  args: { ...picking },
  play: async ({ args, canvasElement }) => {
    resetPicking()
    const [{ o, chip }] = twoChips(canvasElement, args.items)
    for (const modifier of ['ctrlKey', 'metaKey', 'shiftKey'] as const) {
      await fireEvent.click(chip, { [modifier]: true })
      await expect(picking.onPick).toHaveBeenLastCalledWith([o], 'toggle')
    }
    await fireEvent.keyDown(chip, { key: 'Enter', shiftKey: true })
    await expect(picking.onPick).toHaveBeenCalledTimes(4)
    await expect(args.onSelect).not.toHaveBeenCalled()
    await fireEvent.click(chip)
    await expect(args.onSelect).toHaveBeenCalledOnce()
  },
}

/** Dispatches a key as the browser does, and gives the event back to tell whether its default was prevented. */
const keyOn = (target: HTMLElement, type: 'keydown' | 'keyup', init: KeyboardEventInit) => {
  const event = new KeyboardEvent(type, { bubbles: true, cancelable: true, ...init })
  target.dispatchEvent(event)
  return event
}

/**
 * Held down, Shift+Enter and Shift+Space toggle once, and their repeats do not click the chip. A Space let go after the
 * focus left is not waited for: the next chip's Space still clicks.
 */
export const MonthHeldPickKeyTogglesOnce: Story = {
  args: { ...picking },
  play: async ({ args, canvasElement }) => {
    resetPicking()
    const [{ chip }, { chip: next }] = twoChips(canvasElement, args.items)
    chip.focus()
    for (const key of ['Enter', ' ']) {
      keyOn(chip, 'keydown', { key, shiftKey: true })
      for (const repeat of [1, 2]) {
        const held = keyOn(chip, 'keydown', { key, shiftKey: true, repeat: true })
        await expect([repeat, held.defaultPrevented]).toEqual([repeat, true])
      }
    }
    await expect(picking.onPick).toHaveBeenCalledTimes(2)
    next.focus()
    await expect(keyOn(next, 'keyup', { key: ' ' }).defaultPrevented).toBe(false)
  },
}

/** A picked chip is marked and named for a screen reader. */
export const MonthPicked: Story = {
  args: { ...picking },
  render: (args) => <MonthGrid {...args} picked={pickFirstTwo(args.items).slice(0, 1)} />,
  play: async ({ canvasElement }) => {
    const marked = canvasElement.querySelectorAll<HTMLElement>('[data-picked]')
    await expect(marked).toHaveLength(1)
    await expect(marked[0]?.getAttribute('aria-description')).toBe(m.event_selected())
    await expect(marked[0]?.querySelector('[data-picked-mark]')).not.toBeNull()
  },
}

/** Dragging one of two picked chips two days on previews both there, and the drop moves the group. */
export const MonthDragsTheGroupByDays: Story = {
  args: { ...picking },
  render: (args) => <MonthGrid {...args} picked={pickFirstTwo(args.items)} />,
  play: async ({ args, canvasElement }) => {
    resetPicking()
    const [a, b] = twoChips(canvasElement, args.items)
    const start = a.chip.getBoundingClientRect()
    const pointer = { pointerId: 1, pointerType: 'mouse', button: 0 }
    await fireEvent.pointerDown(a.chip, { ...pointer, clientX: start.x + 10, clientY: start.y + 5 })
    const over = cellOf(canvasElement, startOfDay(a.o.s) + 2 * DAY).getBoundingClientRect()
    const at = { ...pointer, clientX: over.x + 20, clientY: over.y + 20 }
    await fireEvent.pointerMove(window, at)
    await waitFor(() =>
      expect(
        [a.o, b.o].every((o) => cellOf(canvasElement, startOfDay(o.s) + 2 * DAY).querySelector('[data-preview]')),
      ).toBe(true),
    )
    await fireEvent.pointerUp(window, at)
    await expect(picking.onMoveGroup).toHaveBeenCalledOnce()
    await expect(picking.onMoveGroup).toHaveBeenCalledWith({ days: 2, time: 0 })
    await expect(args.onMove).not.toHaveBeenCalled()
  },
}

/** One picked chip is a group of one: dragged two days on, it sends a shift for the group and no move of its own. */
export const MonthOnePickDragsAsAGroup: Story = {
  args: { ...picking },
  render: (args) => <MonthGrid {...args} picked={pickFirstTwo(args.items).slice(0, 1)} />,
  play: async ({ args, canvasElement }) => {
    resetPicking()
    const [a] = twoChips(canvasElement, args.items)
    const start = a.chip.getBoundingClientRect()
    const pointer = { pointerId: 1, pointerType: 'mouse', button: 0 }
    await fireEvent.pointerDown(a.chip, { ...pointer, clientX: start.x + 10, clientY: start.y + 5 })
    const over = cellOf(canvasElement, startOfDay(a.o.s) + 2 * DAY).getBoundingClientRect()
    const at = { ...pointer, clientX: over.x + 20, clientY: over.y + 20 }
    await fireEvent.pointerMove(window, at)
    await fireEvent.pointerUp(window, at)
    await expect(picking.onMoveGroup).toHaveBeenCalledOnce()
    await expect(picking.onMoveGroup).toHaveBeenCalledWith({ days: 2, time: 0 })
    await expect(args.onMove).not.toHaveBeenCalled()
  },
}

/** A drag of a chip outside the picks lets go of them once it moves, not when it is pressed. */
export const MonthDragOutsideTheGroupClears: Story = {
  args: { ...picking },
  render: (args) => <MonthGrid {...args} picked={pickFirstTwo(args.items)} />,
  play: async ({ args, canvasElement }) => {
    resetPicking()
    const [a, b] = twoChips(canvasElement, args.items)
    const other = [...canvasElement.querySelectorAll<HTMLElement>('[data-key]')].find(
      (chip) =>
        chip !== a.chip && chip !== b.chip && chip.dataset.key !== eventKey(a.o) && chip.dataset.key !== eventKey(b.o),
    )
    if (!other) throw new Error('no other chip')
    const start = other.getBoundingClientRect()
    const pointer = { pointerId: 1, pointerType: 'mouse', button: 0 }
    await fireEvent.pointerDown(other, { ...pointer, clientX: start.x + 10, clientY: start.y + 5 })
    await expect(picking.onClearPicks).not.toHaveBeenCalled()
    await fireEvent.pointerMove(window, { ...pointer, clientX: start.x + 10, clientY: start.y + 60 })
    await expect(picking.onClearPicks).toHaveBeenCalledOnce()
    await fireEvent.pointerUp(window, { ...pointer, clientX: start.x + 10, clientY: start.y + 60 })
  },
}

const monthItems = month(0).items
const [keptChip, passedChip, forgottenChip] = monthItems
  .filter((o) => o.kind === 'study' && !o.allDay && o.e <= fixtureNow)
  .slice(-3)
const outcomeItems = monthItems.map((o) =>
  o === keptChip
    ? { ...o, done: true, skipped: false }
    : o === passedChip
      ? { ...o, done: true, skipped: true }
      : o === forgottenChip
        ? { ...o, done: false, skipped: false }
        : o,
)
const keyed = (canvas: HTMLElement, o: Occurrence | undefined) => {
  const chip = o && canvas.querySelector<HTMLElement>(`[data-key="${eventKey(o)}"]`)
  if (!chip) throw new Error('no chip')
  return chip
}

/**
 * The month's chips tell the outcomes apart without a strikethrough: done a full dot and ✓, skipped a hollow dot in
 * the course colour (the word for a screen reader), missed a red ring with «!» in it and its title in ink. Today's
 * number is an ink circle.
 */
export const MonthKeptSkippedAndMissed: Story = {
  args: { items: outcomeItems },
  play: async ({ canvasElement }) => {
    const [done, skipped, missed] = [keptChip, passedChip, forgottenChip].map((o) => keyed(canvasElement, o))
    if (!done || !skipped || !missed) return
    for (const chip of [done, skipped, missed]) {
      const title = chip.querySelector('.truncate')
      await expect(title && getComputedStyle(title).textDecorationLine).toBe('none')
    }
    await expect(done).toHaveTextContent('✓')
    await expect(skipped).toHaveTextContent(m.skipped_mark())
    await expect(skipped.querySelector('.border-cal')).not.toBeNull()
    await expect(missed.querySelector('[data-missed]')).toHaveTextContent(m.missed())
    // A shape of its own, not only a colour: a skipped Gemini chip and a missed one are both near salmon in dark.
    await expect(missed.querySelector('[data-missed] svg')).not.toBeNull()
    await expect(skipped.querySelector('svg')).toBeNull()
    await expect(getComputedStyle(missed).color).not.toBe(getComputedStyle(done).color)

    const today = canvasElement.querySelector<HTMLElement>('[aria-current="date"]')
    await expect(today).not.toBeNull()
    await expect(today && getComputedStyle(today).backgroundColor).toBe(getComputedStyle(missed).color)
  },
}
