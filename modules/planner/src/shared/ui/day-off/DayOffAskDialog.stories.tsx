import { m } from '@lc/i18n/messages'
import { addDays, isSession, PERSONAL_CALENDAR, slideMoves, type PlanChange, type PlanEvent } from '@lc/plan-domain'
import { fixturePlan, itemAt } from '@lc/plan-domain/fixtures'
import type { RebalanceAnswer } from '@lc/plan-domain/rebalance'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import type { ChangePrice } from '../change-preview/price'
import { askedChanges } from './asked'
import { DayOffAskDialog } from './DayOffAskDialog'
import type { Rebalance } from './rebalance'

const open = itemAt(fixturePlan.events.filter((e) => isSession(e) && !e.done && !e.rrule && e.start >= '2026-11-24'))
const day = open.start.slice(0, 10)
// A busy whole day dragged from a free day onto the sessions.
const busy: PlanEvent = {
  uid: 'busy@learning-curve',
  calendar: PERSONAL_CALENDAR,
  title: 'Dacha',
  start: `${addDays(day, -1)}T00:00`,
  end: `${day}T00:00`,
  description: '',
  kind: 'personal',
  availability: 'busy',
  allDay: true,
}
const plan = { ...fixturePlan, events: [...fixturePlan.events, busy] }
const dragged: PlanChange = {
  type: 'event.patch',
  uid: busy.uid,
  patch: { start: `${day}T00:00`, end: `${addDays(day, 1)}T00:00` },
}

/** A host whose re-balance slides the course's sessions past the days */
const sliding: Rebalance = (on, request) => {
  const moves = slideMoves(on, { from: request.from, calendars: [request.calendar] })
  const answer: RebalanceAnswer = {
    moves,
    report: {
      finish: '2027-01-20',
      finishBefore: '2027-01-19',
      deadline: null,
      peakWeek: 11,
      peakWeekBefore: 11,
      peakDay: 2,
      overWeeks: [],
      moved: moves.length,
      late: 0,
      lateBefore: 0,
      unplaced: 0,
      provenBest: true,
      reasons: [],
      causes: {},
    },
  }
  return Promise.resolve(answer)
}

const kept = fn((_changes: PlanChange[]) => Promise.resolve())
const meta = {
  title: 'Planner/Shared/DayOffAskDialog',
  component: DayOffAskDialog,
  parameters: { dialog: true, docs: { story: { inline: false, iframeHeight: 640 } } },
  args: { plan, asked: askedChanges(plan, [dragged]), rebalance: fn(sliding), onKeep: kept, onClose: fn() },
  argTypes: { plan: { control: false }, asked: { control: false } },
} satisfies Meta<typeof DayOffAskDialog>

export default meta
type Story = StoryObj<typeof meta>

const bodyOf = (canvasElement: HTMLElement) => within(canvasElement.ownerDocument.body)

/**
 * A change made without a form, such as a busy whole day dragged onto sessions, opens this ask as it is dropped:
 * re-balancing first, with its cost; Save keeps the change and the moves as one step.
 */
export const AsksAsTheDayIsDropped: Story = {
  play: async ({ canvasElement }) => {
    const body = bodyOf(canvasElement)
    await expect(await body.findByRole('radio', { name: m.day_off_ask_rebalance() })).toBeChecked()
    await body.findByText(m.day_off_ask_what_moves())
    await userEvent.click(body.getByRole('button', { name: m.save() }))
    await waitFor(() => expect(kept).toHaveBeenCalled())
    const [change] = kept.mock.lastCall?.[0] ?? []
    await expect(change).toMatchObject({ type: 'event.patch', uid: busy.uid, patch: dragged.patch })
    await expect(change?.type === 'event.patch' ? change.moves?.map((move) => move.uid) : []).toContain(open.uid)
  },
}

/** Leaving the sessions keeps the change alone; Cancel keeps nothing, so the day goes back where it was. */
export const LeavesOrCancels: Story = {
  args: { onKeep: fn((_changes: PlanChange[]) => Promise.resolve()) },
  play: async ({ args, canvasElement }) => {
    const body = bodyOf(canvasElement)
    await userEvent.click(await body.findByRole('radio', { name: new RegExp(m.days_off_leave()) }))
    await userEvent.click(body.getByRole('button', { name: m.save() }))
    await expect(args.onKeep).toHaveBeenCalledWith([dragged])
    await userEvent.click(body.getByRole('button', { name: m.cancel() }))
    await expect(args.onClose).toHaveBeenCalled()
    await expect(args.onKeep).toHaveBeenCalledTimes(1)
  },
}

const shownWith = fn((_changes: PlanChange[], _price: ChangePrice | null) => {})

/**
 * Where the calendar can show it, the worked-out re-balance has a **Показать в календаре**: the ask hands over the
 * change with its moves and their price; parked, it keeps the answer chosen and does not close.
 */
export const ShowsTheReBalanceOnTheCalendar: Story = {
  args: { onShow: shownWith, parked: false },
  render: function Render(args) {
    const [parked, setParked] = useState(false)
    return (
      <>
        <button type="button" onClick={() => setParked(false)}>
          {m.preview_edit()}
        </button>
        <DayOffAskDialog
          {...args}
          parked={parked}
          onShow={(changes, price) => {
            args.onShow?.(changes, price)
            setParked(true)
          }}
        />
      </>
    )
  },
  play: async ({ args, canvasElement }) => {
    const body = bodyOf(canvasElement)
    await userEvent.click(await body.findByRole('button', { name: m.reschedule_show() }))
    await expect(args.onShow).toHaveBeenCalled()
    const [changes, price] = shownWith.mock.lastCall ?? []
    await expect(changes?.map((change) => change.type)).toEqual(['event.patch'])
    await expect(price?.courses.length).toBeGreaterThan(0)
    await expect(price?.reports.length).toBe(price?.courses.length)
    await waitFor(() => expect(body.queryByRole('dialog')).toBeNull())
    await expect(args.onClose).not.toHaveBeenCalled()
    await userEvent.click(body.getByRole('button', { name: m.preview_edit() }))
    await expect(await body.findByRole('radio', { name: m.day_off_ask_rebalance() })).toBeChecked()
  },
}
