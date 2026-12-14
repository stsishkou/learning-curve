import { fmtDay } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import {
  hm,
  openGroups,
  parseLocal,
  referenceClass,
  restMinutes,
  toLocalString,
  type Plan,
  type PlanEvent,
  type SessionGroup,
} from '@lc/plan-domain'
import { fixturePlan, itemAt } from '@lc/plan-domain/fixtures'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fireEvent, fn, userEvent, within } from 'storybook/test'

import { sittingLabel } from '../../../shared/ui'
import { UnfinishedRow } from './UnfinishedRow'

const MINUTE = 60_000
/** Monday's session: stopped after 25 minutes, the rest booked for Thursday */
const BOOKED_ROOT = 'certs-011@learning-curve'
/** Tuesday's session: stopped after 40 minutes, nothing booked */
const OPEN_ROOT = 'certs-013@learning-curve'

const stopped: Record<string, Partial<PlanEvent>> = {
  [BOOKED_ROOT]: { actual: 25, unfinished: true },
  [OPEN_ROOT]: { actual: 40, unfinished: true },
}
const bookedRoot = itemAt(fixturePlan.events.filter((e) => e.uid === BOOKED_ROOT))
const plan: Plan = {
  ...fixturePlan,
  events: [
    ...fixturePlan.events.map((e) => ({ ...e, ...stopped[e.uid] })),
    {
      ...bookedRoot,
      uid: 'sitting-booked@learning-curve',
      start: '2026-12-03T16:00',
      end: '2026-12-03T16:35',
      done: false,
      from: BOOKED_ROOT,
    },
  ],
}
const groups = openGroups(plan, new Set())
const groupOf = (key: string): SessionGroup => itemAt(groups.filter((g) => g.key === key))
const booked = groupOf(BOOKED_ROOT)
const open = groupOf(OPEN_ROOT)

/** The chip of a group: its tooltip carries the whole title. */
function chipOf(canvas: HTMLElement, group: SessionGroup): HTMLElement {
  const chip = [...canvas.querySelectorAll<HTMLElement>('[data-tip]')].find((el) => el.dataset.tip === group.title)
  if (!chip) throw new Error(`No chip for ${group.title}`)
  return chip
}
function itemOf(canvas: HTMLElement, group: SessionGroup): HTMLElement {
  const item = chipOf(canvas, group).closest('li')
  if (!item) throw new Error(`The chip of ${group.title} is not in the list`)
  return item
}

const meta = {
  title: 'Planner/Features/UnfinishedRow',
  component: UnfinishedRow,
  args: {
    plan,
    groups,
    onSelect: fn(),
    onCarry: fn(),
    actions: { book: fn(), continueNow: fn(), goalMet: fn() },
  },
  argTypes: { plan: { control: false }, groups: { control: false } },
} satisfies Meta<typeof UnfinishedRow>

export default meta
type Story = StoryObj<typeof meta>

/**
 * One chip per session started and not finished, the one worked on last first. A session with a sitting booked says
 * when it is; one with nothing booked offers to book the rest, or to close it when its goal is met after all.
 */
export const Open: Story = {
  play: async ({ canvasElement, args }) => {
    const row = within(canvasElement)
    await expect(row.getByRole('region', { name: m.unfinished_row() })).toBeInTheDocument()
    await expect(row.getByText(m.unfinished_row_hint())).toBeInTheDocument()
    const [first, second] = row.getAllByRole('listitem')
    await expect(first).toBe(itemOf(canvasElement, open))
    await expect(second).toBe(itemOf(canvasElement, booked))

    const bookedItem = itemOf(canvasElement, booked)
    const next = parseLocal(booked.next?.start ?? '')
    await expect(bookedItem).toHaveTextContent(booked.title.replace(/^[^—]+— /, ''))
    await expect(within(bookedItem).getByRole('img', { name: sittingLabel(booked) })).toBeInTheDocument()
    await expect(bookedItem).toHaveTextContent(m.unfinished_sittings({ count: 2 }))
    await expect(bookedItem).toHaveTextContent(m.unfinished_next({ time: `${fmtDay(next)} ${hm(next)}` }))
    await expect(within(bookedItem).queryByRole('button', { name: m.sitting_book_rest() })).toBeNull()
    await expect(within(bookedItem).queryByRole('button', { name: m.sitting_goal_met() })).toBeNull()

    const openItem = itemOf(canvasElement, open)
    await expect(openItem).toHaveTextContent(m.unfinished_sittings({ count: 1 }))
    await expect(openItem).toHaveTextContent(m.unfinished_nothing_booked())
    await userEvent.click(within(openItem).getByRole('button', { name: m.sitting_book_rest() }))
    await expect(args.actions?.book).toHaveBeenCalledWith(open)
    await userEvent.click(within(openItem).getByRole('button', { name: m.sitting_goal_met() }))
    await expect(args.actions?.goalMet).toHaveBeenCalledWith(open)
    await expect(args.onSelect).not.toHaveBeenCalled()
  },
}

/**
 * In the phone's home the list takes a finger: each chip, each action and the help mark is a 44 px target
 * (PH-touch).
 */
export const ListOnAPhone: Story = {
  args: { variant: 'list', touch: true },
  globals: { viewport: { value: 'phone375', isRotated: false } },
  beforeEach: () => {
    localStorage.setItem('lc-help', '1')
    return () => localStorage.removeItem('lc-help')
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('button', { name: m.unfinished_row() })).toBeVisible()
    const shown = [...canvasElement.querySelectorAll<HTMLElement>('button')].filter((el) => el.getClientRects().length)
    await expect(shown.length).toBeGreaterThan(4)
    const small = shown
      .map((el) => ({ el, box: el.getBoundingClientRect() }))
      .filter(({ box }) => box.width < 43.5 || box.height < 43.5)
      .map(({ el, box }) => `${el.getAttribute('aria-label') ?? el.textContent}: ${box.width}×${box.height}`)
    await expect(small).toEqual([])
  },
}

/**
 * A click opens the next sitting, or the latest when nothing is booked. Picked up, a chip carries its booked sitting
 * to the grid, or the rest of the session as long as `restMinutes` makes it.
 */
export const SelectAndCarry: Story = {
  play: async ({ canvasElement, args }) => {
    const latest = open.sittings.at(-1)
    if (!latest) throw new Error('The open session has no sitting')
    await userEvent.click(chipOf(canvasElement, booked))
    await expect(args.onSelect).toHaveBeenLastCalledWith(booked.next)
    await userEvent.click(chipOf(canvasElement, open))
    await expect(args.onSelect).toHaveBeenLastCalledWith(latest)

    await fireEvent.dragStart(chipOf(canvasElement, booked), { dataTransfer: new DataTransfer() })
    await expect(args.onCarry).toHaveBeenLastCalledWith(booked.next)
    await fireEvent.dragEnd(chipOf(canvasElement, booked))
    await expect(args.onCarry).toHaveBeenLastCalledWith(null)

    const rest = restMinutes(open, referenceClass(plan, latest)?.typical.ratio ?? 1)
    await fireEvent.dragStart(chipOf(canvasElement, open), { dataTransfer: new DataTransfer() })
    await expect(args.onCarry).toHaveBeenLastCalledWith(
      expect.objectContaining({
        calendar: latest.calendar,
        title: latest.title,
        kind: latest.kind,
        from: OPEN_ROOT,
        start: latest.start,
        end: toLocalString(parseLocal(latest.start) + rest * MINUTE),
      }),
    )
  },
}

/** Continue now is on every chip while the host has a focus page to continue in. */
export const ContinueNow: Story = {
  play: async ({ canvasElement, args }) => {
    await expect(within(canvasElement).getAllByRole('button', { name: m.sitting_continue_now() })).toHaveLength(2)
    const bookedItem = itemOf(canvasElement, booked)
    await userEvent.click(within(bookedItem).getByRole('button', { name: m.sitting_continue_now() }))
    await expect(args.actions?.continueNow).toHaveBeenCalledWith(booked)
    await expect(args.onSelect).not.toHaveBeenCalled()
  },
}

/** A host without a focus page: there is nowhere to continue, the rest can still be booked. */
export const WithoutFocusPage: Story = {
  args: { actions: { book: fn(), goalMet: fn() } },
  play: async ({ canvasElement }) => {
    const row = within(canvasElement)
    await expect(row.queryByRole('button', { name: m.sitting_continue_now() })).toBeNull()
    await expect(row.getByRole('button', { name: m.sitting_book_rest() })).toBeInTheDocument()
  },
}

/** A host that cannot change the plan: the chips are listed and open their sittings, and offer nothing else. */
export const ReadOnly: Story = {
  args: { actions: undefined },
  play: async ({ canvasElement }) => {
    const row = within(canvasElement)
    await expect(row.getAllByRole('listitem')).toHaveLength(2)
    await expect(row.getAllByRole('button')).toEqual([chipOf(canvasElement, open), chipOf(canvasElement, booked)])
    await expect(chipOf(canvasElement, open)).toHaveAttribute('draggable', 'false')
  },
}

/** No session waits to be finished: the row is not there. */
export const Empty: Story = {
  args: { groups: [] },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByRole('region', { name: m.unfinished_row() })).toBeNull()
  },
}
