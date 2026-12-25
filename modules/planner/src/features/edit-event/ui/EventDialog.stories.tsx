import { fmtDay, fmtDuration, fmtHours } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import {
  applyChange,
  applyEdits,
  DAY,
  emptyEdits,
  groupOf,
  hm,
  HOUR,
  isSession,
  mondayOf,
  nowMinsk,
  parseLocal,
  PERSONAL_CALENDAR,
  sessionsNewlyBlocked,
  slideMoves,
  splitInHalves,
  toLocalString,
  type NewEvent as NewPlanEvent,
  type Plan,
  type PlanChange,
  type PlanEvent,
} from '@lc/plan-domain'
import { fixtureNow, fixturePlan, itemAt } from '@lc/plan-domain/fixtures'
import type { RebalanceAnswer } from '@lc/plan-domain/rebalance'
import {
  asRead,
  dateTimeField,
  findDateTimeField,
  modalScroller,
  queryDateTimeField,
  typeDateTime,
} from '@lc/ui/testing'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState, type ComponentProps } from 'react'
import { expect, fireEvent, fn, userEvent, waitFor, within } from 'storybook/test'

import { sittingLabel, type Rebalance } from '../../../shared/ui'
import { EVENT_EXPANDED_KEY } from '../model/use-event-expanded'
import { EventDialog } from './EventDialog'

const storeExpanded = (value: '1' | null) => () => {
  if (value === null) localStorage.removeItem(EVENT_EXPANDED_KEY)
  else localStorage.setItem(EVENT_EXPANDED_KEY, value)
  return () => localStorage.removeItem(EVENT_EXPANDED_KEY)
}

/** A fixed stand-in for the event on the page, for the dialog to open beside: its right edge is at 160px. */
const spot = () => {
  const el = document.createElement('div')
  el.dataset.spot = ''
  el.style.cssText = 'position:fixed;left:40px;top:40px;width:120px;height:40px'
  document.body.append(el)
  return () => el.remove()
}
const atSpot = () => document.querySelector('[data-spot]')
/** The spot's right edge and the 12px gap */
const BESIDE = '172px'

const DESKTOP = { viewport: { value: 'desktop', isRotated: false } }

function dialogOf(root: HTMLElement): HTMLDialogElement {
  const dlg = root.ownerDocument.querySelector('dialog[open]')
  if (!(dlg instanceof HTMLDialogElement)) throw new Error('no open dialog')
  return dlg
}

/**
 * How far the dialog's centre is from the middle of the area it is laid out in: the window less the scrollbar gutter
 * the page keeps (`scrollbar-gutter: stable`), which a fixed element filling the window measures. The open animation
 * scales the dialog around its centre, so the centre is right even mid-animation.
 */
function offCentre(dlg: HTMLDialogElement): number {
  const doc = dlg.ownerDocument
  const frame = doc.createElement('div')
  frame.style.cssText = 'position:fixed;inset:0;visibility:hidden'
  doc.body.append(frame)
  const middle = frame.getBoundingClientRect().width / 2
  frame.remove()
  const box = dlg.getBoundingClientRect()
  return Math.abs(box.left + box.width / 2 - middle)
}

const pick = (test: (e: PlanEvent) => boolean) => fixturePlan.events.find(test) ?? itemAt(fixturePlan.events)
const upcoming = pick((e) => isSession(e) && parseLocal(e.start) > fixtureNow)
const finished = pick((e) => isSession(e) && Boolean(e.done) && e.actual === undefined)
const MINUTE = 60_000
const plannedOf = (e: PlanEvent) => Math.round((parseLocal(e.end) - parseLocal(e.start)) / MINUTE)

const meta = {
  title: 'Planner/Features/EventDialog',
  component: EventDialog,
  parameters: {
    dialog: true,
    docs: {
      story: { inline: false, iframeHeight: 560 },
    },
  },
  args: {
    plan: fixturePlan,
    event: upcoming,
    draft: null,
    edited: false,
    canEdit: true,
    onChange: fn(async (_change: PlanChange) => {}),
    onClose: fn(),
    onDayChange: fn(),
  },
  argTypes: { plan: { control: false }, event: { control: false }, draft: { control: false } },
  beforeEach: storeExpanded(null),
} satisfies Meta<typeof EventDialog>

export default meta
type Story = StoryObj<typeof meta>

/** A study session that has not started yet. */
export const Session: Story = {}

const LONG_NAME = 'Certified Partner Specialist: Gemini Agent Development and Deployment on Vertex AI Agent Engine'

/** A long calendar name wraps after the calendar's dot, which stays at the start of its first line. */
export const LongCalendarName: Story = {
  args: {
    plan: {
      ...fixturePlan,
      calendars: fixturePlan.calendars.map((c) => (c.id === upcoming.calendar ? { ...c, name: LONG_NAME } : c)),
    },
  },
  play: async ({ canvasElement }) => {
    const dlg = dialogOf(canvasElement)
    const dot = dlg.querySelector('i.bg-cal')
    const walker = dlg.ownerDocument.createTreeWalker(dlg, NodeFilter.SHOW_TEXT)
    let name: Text | null = null
    for (let node = walker.nextNode(); node && !name; node = walker.nextNode()) {
      if (node instanceof Text && node.data.includes(LONG_NAME)) name = node
    }
    if (!dot || !name) throw new Error('no dot or calendar name')
    const range = dlg.ownerDocument.createRange()
    range.selectNodeContents(name)
    const [line] = range.getClientRects()
    if (!line) throw new Error('the name is not laid out')
    const box = dot.getBoundingClientRect()
    await expect(box.top).toBeGreaterThanOrEqual(line.top - 1)
    await expect(box.bottom).toBeLessThanOrEqual(line.bottom + 1)
  },
}

/** Mark done asks how long the session took: one choice marks it done with that time. */
export const MarkDone: Story = {
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await body.findByRole('button', { name: m.mark_done() }))
    await expect(args.onChange).not.toHaveBeenCalled()
    await userEvent.click(body.getByRole('button', { name: m.spent_over_plan({ time: fmtDuration(15 * MINUTE) }) }))
    await expect(args.onChange).toHaveBeenCalledWith({
      type: 'event.patch',
      uid: upcoming.uid,
      patch: { done: true, actual: plannedOf(upcoming) + 15 },
    })
  },
}

/** A session can still be marked done without a time, but only as a choice of its own. */
export const MarkDoneWithoutTime: Story = {
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await body.findByRole('button', { name: m.mark_done() }))
    await userEvent.click(body.getByRole('button', { name: m.spent_done_without() }))
    await expect(args.onChange).toHaveBeenCalledWith({ type: 'event.patch', uid: upcoming.uid, patch: { done: true } })
  },
}

/** The page around the dialog, which lets go of the event when it closes, as the planner does. */
function ClosedByThePage(args: ComponentProps<typeof EventDialog>) {
  const [event, setEvent] = useState(args.event)
  return (
    <>
      {event === null && <p>Let go</p>}
      <EventDialog {...args} event={event} edited={event !== null && args.edited} onClose={() => setEvent(null)} />
    </>
  )
}

/** Closing fades out with the event it showed: its title, marks and buttons, not the empty form for a new one. */
export const ClosingKeepsTheEvent: Story = {
  args: { edited: true },
  render: (args) => <ClosedByThePage {...args} />,
  play: async ({ canvasElement }) => {
    const doc = canvasElement.ownerDocument
    const body = within(doc.body)
    await body.findByRole('heading', { name: upcoming.title })
    body.getByRole('button', { name: m.close() }).click()
    // Read as the page lets go, within the fade: a later look could come after the dialog let go too.
    const closing = await waitFor(() => {
      if (!body.queryByText('Let go')) throw new Error('The page still shows the event')
      const dlg = doc.querySelector('dialog')
      return { title: dlg?.querySelector('h2')?.textContent, text: dlg?.textContent ?? '' }
    })
    await expect(closing.title).toBe(upcoming.title)
    await expect(closing.text).toContain(m.event_edited())
    await expect(closing.text).not.toContain(m.save())
  },
}

/** Marked done and changed by hand: the dialog offers to take both back. */
export const DoneAndEdited: Story = { args: { event: pick((e) => Boolean(e.done)), edited: true } }

/**
 * Marked done without a time, as the bulk actions and tools do: the card says the time is not logged instead of
 * showing the plan as the time spent, and one choice logs it.
 */
export const DoneNotLogged: Story = {
  args: { event: finished },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const missing = await body.findByText(m.spent_not_logged())
    await waitFor(() => expect(missing).toBeVisible())
    await userEvent.click(body.getByRole('button', { name: m.spent_as_planned() }))
    await expect(args.onChange).toHaveBeenCalledWith({
      type: 'event.patch',
      uid: finished.uid,
      patch: { actual: plannedOf(finished) },
    })
    await userEvent.click(body.getByRole('button', { name: m.spent_over_plan({ time: fmtDuration(30 * MINUTE) }) }))
    await expect(args.onChange).toHaveBeenCalledWith({
      type: 'event.patch',
      uid: finished.uid,
      patch: { actual: plannedOf(finished) + 30 },
    })
  },
}

/** A logged time is shown as it was logged, and steps by a quarter hour from there. */
export const DoneLogged: Story = {
  args: { event: { ...finished, actual: 75 } },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const logged = await body.findByText(asRead(fmtDuration(75 * MINUTE)))
    await waitFor(() => expect(logged).toBeVisible())
    await userEvent.click(body.getByRole('button', { name: m.spent_more() }))
    await expect(args.onChange).toHaveBeenCalledWith({ type: 'event.patch', uid: finished.uid, patch: { actual: 90 } })
  },
}

/** A time the stopwatch measured says so, with when it started and how long it stood paused. */
export const DoneMeasured: Story = {
  args: {
    event: { ...finished, actual: 52, measured: true, began: `${finished.start.slice(0, 10)}T14:03`, paused: 8 },
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const record = `${m.spent_measured({ time: '14:03' })} · ${m.spent_paused({ time: fmtDuration(8 * MINUTE) })}`
    await waitFor(() => expect(body.getByText(asRead(record))).toBeVisible())
  },
}

/** A done session whose goal was not met says so: the rest of the module goes on in a later session. */
export const Unfinished: Story = {
  args: { event: { ...finished, actual: 75 } },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await body.findByRole('checkbox', { name: m.unfinished_label() }))
    await expect(args.onChange).toHaveBeenCalledWith({
      type: 'event.patch',
      uid: finished.uid,
      patch: { unfinished: true },
    })
  },
}

/** Monday's session of 60 minutes, stopped after 25 */
const STOPPED = 'certs-011@learning-curve'
const stoppedRoot = itemAt(fixturePlan.events.filter((e) => e.uid === STOPPED))
const withEvents = (extra: PlanEvent[], patch: Partial<PlanEvent> = {}): Plan => ({
  ...fixturePlan,
  events: [...fixturePlan.events.map((e) => (e.uid === STOPPED ? { ...e, ...patch } : e)), ...extra],
})
const sitting = (uid: string, start: string, end: string, patch: Partial<PlanEvent>): PlanEvent => ({
  ...stoppedRoot,
  uid,
  start,
  end,
  done: false,
  from: STOPPED,
  ...patch,
})
const unfinishedPlan = withEvents([], { actual: 25, unfinished: true })
const unfinishedRoot = itemAt(unfinishedPlan.events.filter((e) => e.uid === STOPPED))

/** Once a session is marked unfinished, the card books the rest of it, as long as the session still lacks. */
export const UnfinishedAddsSession: Story = {
  args: { plan: unfinishedPlan, event: unfinishedRoot },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await body.findByRole('button', { name: m.sitting_book_rest() }))
    const change = args.onChange.mock.lastCall?.[0]
    // Where it lands depends on the clock, not on the plan.
    if (change?.type !== 'session.continue') throw new Error('not a session.continue')
    await expect(change.uid).toBe(STOPPED)
    await expect(parseLocal(change.end) - parseLocal(change.start)).toBe(35 * MINUTE)
  },
}

/**
 * A page that can open the new sitting is handed the booking once it is stored, and the dialog stays until that
 * sitting takes its place.
 */
export const BookRestHandsOn: Story = {
  args: { plan: unfinishedPlan, event: unfinishedRoot, onBooked: fn() },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await body.findByRole('button', { name: m.sitting_book_rest() }))
    const change = args.onChange.mock.lastCall?.[0]
    if (change?.type !== 'session.continue') throw new Error('not a session.continue')
    await waitFor(() => expect(args.onBooked).toHaveBeenCalledWith(STOPPED, { change, start: change.start, uid: null }))
    await expect(args.onClose).not.toHaveBeenCalled()
  },
}

const threePlan = withEvents(
  [
    sitting('sitting-2@learning-curve', '2026-12-02T16:00', '2026-12-02T16:20', { done: true, actual: 20 }),
    sitting('sitting-3@learning-curve', '2026-12-03T16:00', '2026-12-03T16:15', {}),
  ],
  { actual: 25, unfinished: true },
)
const threeGroup = groupOf(threePlan, STOPPED)

/** The middle of three sittings: the bar, "Part 2 of 3" and the list of the three, each opening its sitting. */
export const SittingOfThree: Story = {
  args: {
    plan: threePlan,
    event: itemAt(threePlan.events.filter((e) => e.uid === 'sitting-2@learning-curve')),
    onOpen: fn(),
  },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    if (!threeGroup) throw new Error('no group')
    await expect(await body.findByRole('img', { name: sittingLabel(threeGroup) })).toBeInTheDocument()
    await expect(body.getByText(m.sitting_part({ index: 2, count: 3 }))).toBeInTheDocument()
    const list = body.getByRole('list', { name: m.sitting_list() })
    const rows = within(list).getAllByRole('listitem')
    await expect(rows).toHaveLength(3)
    await expect(rows[0]).toHaveTextContent(asRead(m.sitting_row_done({ minutes: 25 })))
    await expect(rows[1]).toHaveTextContent(asRead(m.sitting_row_done({ minutes: 20 })))
    await expect(rows[2]).toHaveTextContent(m.sitting_row_booked())
    const last = rows.at(2)
    if (!last) throw new Error('no third row')
    await userEvent.click(within(last).getByRole('button'))
    await expect(args.onOpen).toHaveBeenCalledWith('sitting-3@learning-curve')
  },
}

const skippedPlan = withEvents(
  [
    sitting('sitting-2@learning-curve', '2026-12-02T16:00', '2026-12-02T16:20', { done: true, skipped: true }),
    sitting('sitting-3@learning-curve', '2026-12-03T16:00', '2026-12-03T16:15', {}),
  ],
  { actual: 25, unfinished: true },
)

/** A sitting skipped on purpose is listed as skipped: it added no minutes, as its stretch of the bar shows. */
export const SittingSkipped: Story = {
  args: { plan: skippedPlan, event: itemAt(skippedPlan.events.filter((e) => e.uid === STOPPED)) },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const rows = within(await body.findByRole('list', { name: m.sitting_list() })).getAllByRole('listitem')
    await expect(rows[1]).toHaveTextContent(m.skipped_mark())
    await expect(rows[1]).not.toHaveTextContent(asRead(m.sitting_row_done({ minutes: 20 })))
  },
}

const sameSlotPlan = withEvents([sitting('sitting-2@learning-curve', '2026-11-30T12:30', '2026-11-30T12:55', {})], {
  actual: 25,
  unfinished: true,
})

/**
 * Continued right after it stopped, a sitting lies in its session's own planned slot: that is no clash, and the card
 * does not warn of it.
 */
export const SittingInItsSessionsSlot: Story = {
  args: {
    plan: sameSlotPlan,
    event: itemAt(sameSlotPlan.events.filter((e) => e.uid === 'sitting-2@learning-curve')),
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await expect(await body.findByRole('list', { name: m.sitting_list() })).toBeInTheDocument()
    await expect(body.queryByText(new RegExp(m.overlaps_with()))).toBeNull()
  },
}

const bookedPlan = withEvents([sitting('sitting-booked@learning-curve', '2026-12-03T16:00', '2026-12-03T16:35', {})], {
  actual: 25,
  unfinished: true,
})

/** With a sitting booked the rest cannot be booked again: the card says when the next one is. */
export const RestBooked: Story = {
  args: { plan: bookedPlan, event: itemAt(bookedPlan.events.filter((e) => e.uid === STOPPED)) },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const next = parseLocal('2026-12-03T16:00')
    await expect(await body.findByText(m.unfinished_next({ time: `${fmtDay(next)} ${hm(next)}` }))).toBeInTheDocument()
    await expect(body.queryByRole('button', { name: m.sitting_book_rest() })).toBeNull()
  },
}

const finishedPlan = withEvents(
  [sitting('sitting-2@learning-curve', '2026-12-02T16:00', '2026-12-02T16:35', { done: true, actual: 35 })],
  { actual: 25, unfinished: true },
)

/** Three busy hours on each workday of this week and the next two-hour-a-day one: both over a budget of 12 h. */
const fullWeeks = (): Plan => {
  const monday = mondayOf(nowMinsk())
  const hour = (day: number, h: number): PlanEvent => ({
    ...upcoming,
    uid: `full-${day}-${h}`,
    start: toLocalString(monday + day * DAY + h * HOUR),
    end: toLocalString(monday + day * DAY + (h + 1) * HOUR),
  })
  const days = [0, 1, 2, 3, 4, 7, 8, 9, 10, 11]
  const missed = {
    ...upcoming,
    start: toLocalString(monday - 7 * DAY + 14 * HOUR),
    end: toLocalString(monday - 7 * DAY + 15 * HOUR),
  }
  return {
    ...fixturePlan,
    meta: { ...fixturePlan.meta, weeklyBudgetHours: 12, holidays: [] },
    events: [missed, ...days.flatMap((day) => [hour(day, 14), hour(day, 15), hour(day, 16)])],
  }
}

/**
 * A three-hour session under a day limit of two fits no day within the limit: the search says why instead of «no
 * free time» (PL-next-longer).
 */
export const FreeSlotLongerThanTheDayLimit: Story = {
  render: (args) => {
    const monday = mondayOf(nowMinsk())
    const long: PlanEvent = {
      ...upcoming,
      start: toLocalString(monday - 7 * DAY + 9 * HOUR),
      end: toLocalString(monday - 7 * DAY + 12 * HOUR),
    }
    const plan: Plan = { ...fixturePlan, meta: { ...fixturePlan.meta, dayLimit: 2 }, events: [long] }
    return <EventDialog {...args} plan={plan} event={long} />
  },
  play: async ({ canvasElement }) => {
    const dlg = within(dialogOf(canvasElement))
    await userEvent.click(dlg.getByRole('button', { name: m.free_slot_find() }))
    await waitFor(() => expect(dlg.getByText(asRead(m.free_slot_longer({ hours: fmtHours(2) })))).toBeVisible())
    await expect(dlg.queryByText(m.free_slot_none())).toBeNull()
  },
}

/**
 * With the nearest weeks over the budget, the search for a missed session names two slots: the first inside the
 * budget, two weeks on, and a sooner one that takes its week over it, with what the week comes to. Either can be
 * taken.
 */
export const FreeSlotPastFullWeeks: Story = {
  render: (args) => {
    const plan = fullWeeks()
    return <EventDialog {...args} plan={plan} event={itemAt(plan.events)} />
  },
  play: async ({ canvasElement, args }) => {
    const dlg = within(dialogOf(canvasElement))
    await userEvent.click(dlg.getByRole('button', { name: m.free_slot_find() }))
    const inside = mondayOf(nowMinsk()) + 14 * DAY + 14 * HOUR
    const text = m.free_slot_inside({ when: `${fmtDay(inside)} ${hm(inside)}–${hm(inside + HOUR)}` })
    await waitFor(() => expect(dlg.getByText(text)).toBeVisible())
    const sooner = asRead(m.free_slot_sooner({ when: '§', hours: fmtHours(16), budget: fmtHours(12) })).split('§')
    await expect(dlg.getByText((line) => sooner.every((part) => line.includes(part)))).toBeVisible()
    const moves = dlg.getAllByRole('button', { name: m.free_slot_move() })
    await expect(moves).toHaveLength(2)
    await userEvent.click(itemAt(moves, 1))
    await waitFor(() =>
      expect(args.onChange).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'event.patch',
          patch: { start: toLocalString(inside), end: toLocalString(inside + HOUR) },
        }),
      ),
    )
  },
}

/**
 * A session finished in a later sitting: its first sitting keeps the mark `session.continue` gave it, and its card
 * offers neither to book the rest nor a next sitting, which would open the session again.
 */
export const SittingOfFinished: Story = {
  args: { plan: finishedPlan, event: itemAt(finishedPlan.events.filter((e) => e.uid === STOPPED)) },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await expect(await body.findByRole('list', { name: m.sitting_list() })).toBeInTheDocument()
    await expect(body.getByRole('checkbox', { name: m.unfinished_label() })).toBeChecked()
    await expect(body.queryByRole('button', { name: m.sitting_book_rest() })).toBeNull()
  },
}

export const ReadOnly: Story = { args: { canEdit: false } }

/** One repeat of a weekly event, opened on the day given in `day`. */
export const Repeating: Story = { args: { event: pick((e) => Boolean(e.rrule)), day: '2026-12-03' } }

export const AllDay: Story = { args: { event: pick((e) => Boolean(e.allDay)) } }

/** A `draft` and no `event`: the dialog starts as the form, filled with the draft. */
export const NewEvent: Story = {
  args: {
    event: null,
    draft: {
      calendar: 'pypy',
      title: '',
      start: '2026-12-04T15:00',
      end: '2026-12-04T16:00',
      description: '',
      availability: 'busy',
    },
  },
}

const study = pick((e) => isSession(e) && e.kind === 'study' && !e.done && parseLocal(e.start) > fixtureNow)
const newDraft = {
  calendar: 'pypy',
  title: '',
  start: '2026-12-04T15:00',
  end: '2026-12-04T16:00',
  description: '',
  availability: 'busy' as const,
}

/** A session's type: an ordinary session, or a lab, a quiz or an exam, which the deadline runway marks. */
export const ChangeTheKind: Story = {
  args: { event: study },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await body.findByRole('button', { name: m.edit() }))
    const kind = await body.findByLabelText(m.field_kind())
    await expect(kind).toHaveValue('study')
    await expect(kind).toHaveAccessibleDescription(m.field_kind_hint())
    await userEvent.selectOptions(kind, m.kind_option_exam())
    await userEvent.click(body.getByRole('button', { name: m.save() }))
    const change = args.onChange.mock.lastCall?.[0]
    if (change?.type !== 'event.patch') throw new Error('not an event.patch')
    await expect(change.uid).toBe(study.uid)
    await expect(change.patch?.kind).toBe('exam')
  },
}

/** Saving an edit that leaves the type alone does not send it. */
export const AnEditLeavesTheKindOut: Story = {
  args: { event: study },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await body.findByRole('button', { name: m.edit() }))
    await userEvent.click(await body.findByRole('button', { name: m.save() }))
    const change = args.onChange.mock.lastCall?.[0]
    if (change?.type !== 'event.patch' || !change.patch) throw new Error('not an event.patch')
    await expect(change.uid).toBe(study.uid)
    await expect(Object.keys(change.patch)).not.toContain('kind')
  },
}

/** A new event can start as a quiz. */
export const NewQuiz: Story = {
  args: { event: null, draft: newDraft },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.type(await body.findByLabelText(m.field_title()), 'PyPy — Тест: декораторы')
    await userEvent.selectOptions(body.getByLabelText(m.field_kind()), m.kind_option_quiz())
    await userEvent.click(body.getByRole('button', { name: m.save() }))
    const change = args.onChange.mock.lastCall?.[0]
    if (change?.type !== 'event.add') throw new Error('not an event.add')
    await expect(change.event).toMatchObject({ title: 'PyPy — Тест: декораторы', kind: 'quiz' })
  },
}

/** An appointment in a course's calendar can be busy without being study: it says so, and is sent as time away. */
export const NewBusyNotStudy: Story = {
  args: { event: null, draft: newDraft },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.type(await body.findByLabelText(m.field_title()), 'Стоматолог')
    const kind = body.getByLabelText(m.field_kind())
    await userEvent.selectOptions(kind, m.kind_option_personal())
    await expect(kind).toHaveAccessibleDescription(m.field_kind_personal_hint())
    await userEvent.click(body.getByRole('button', { name: m.save() }))
    const change = args.onChange.mock.lastCall?.[0]
    if (change?.type !== 'event.add') throw new Error('not an event.add')
    await expect(change.event).toMatchObject({ calendar: 'pypy', title: 'Стоматолог', kind: 'personal' })
  },
}

/** Nothing in «Личное» is study, so an event there has no type to choose; a course's calendar brings it back. */
export const PersonalHasNoKind: Story = {
  args: { event: null, draft: { ...newDraft, calendar: 'personal' } },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await body.findByLabelText(m.field_title())
    await expect(body.queryByLabelText(m.field_kind())).toBeNull()
    await userEvent.selectOptions(body.getByLabelText(m.field_calendar()), 'pypy')
    await expect(body.getByLabelText(m.field_kind())).toHaveValue('study')
  },
}

/** Free time is not study, so it has no type to choose. */
export const FreeTimeHasNoKind: Story = {
  args: { event: null, draft: newDraft },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    // The dialog grows in: the field is there before it can be seen.
    await waitFor(() => expect(body.getByLabelText(m.field_kind())).toBeVisible())
    await userEvent.click(body.getByLabelText(m.field_free_time()))
    await expect(body.queryByLabelText(m.field_kind())).toBeNull()
  },
}

/** A deadline is not a session: its type stays. */
export const ADeadlineHasNoKind: Story = {
  args: { event: pick((e) => e.kind === 'milestone') },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await body.findByRole('button', { name: m.edit() }))
    await body.findByLabelText(m.field_title())
    await expect(body.queryByLabelText(m.field_kind())).toBeNull()
  },
}

// The key goes through the browser: Testing Library's own Enter looks for a submit button inside the form only, and
// would miss the one in the button row that `form` ties to it.
async function pressEnter() {
  const { userEvent: browser } = await import('vitest/browser')
  await browser.keyboard('{Enter}')
}

/** The form opens in its title field, and Enter there saves although Save sits in the button row, outside the form. */
export const EnterSavesANewEvent: Story = {
  // Only the test runner can press a real Enter: `vitest/browser` does not exist in the Storybook UI.
  tags: ['!dev'],
  args: {
    event: null,
    draft: {
      calendar: 'pypy',
      title: '',
      start: '2026-12-04T15:00',
      end: '2026-12-04T16:00',
      description: '',
      availability: 'busy',
    },
  },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const title = await body.findByLabelText(m.field_title())
    await expect(title).toHaveFocus()
    // Chromium submits a form with one text field on Enter even without a button, so the tie is checked itself.
    const save = body.getByRole('button', { name: m.save() })
    if (!(save instanceof HTMLButtonElement)) throw new Error('Save is not a button')
    await expect(save.form).toBe(title.closest('form'))
    await userEvent.type(title, 'Dentist')
    await pressEnter()
    await expect(args.onChange).toHaveBeenCalledTimes(1)
    await expect(args.onChange).toHaveBeenCalledWith({
      type: 'event.add',
      event: {
        calendar: 'pypy',
        title: 'Dentist',
        description: '',
        start: '2026-12-04T15:00',
        end: '2026-12-04T16:00',
        availability: 'busy',
      },
    })
  },
}

/**
 * A new event on a slot that is taken: the form names what is planned for the same time. It is a warning, the
 * event can still be saved. The card of a stored event shows the same line.
 */
export const Overlapping: Story = {
  args: {
    event: null,
    draft: {
      calendar: 'pypy',
      title: 'Dentist',
      start: upcoming.start,
      end: upcoming.end,
      description: '',
      availability: 'busy',
    },
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const other = await body.findByText(new RegExp(upcoming.title.slice(0, 12)))
    // The dialog fades in: it is visible once its opening transition has begun.
    await waitFor(() => expect(other).toBeVisible())
  },
}

/** The host rejects every change: press any button that edits to see the reason in the dialog. */
export const SaveFails: Story = {
  args: {
    onChange: fn(async (_change: PlanChange) => Promise.reject(new Error('The plan is read-only on this host'))),
  },
}

/**
 * A session of an hour or more can be split in two from its card: the halves fall on the half hour, the second
 * right after the first, and the dialog closes so it can be dragged elsewhere. Labs stay one block.
 */
export const Split: Story = {
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const split = await body.findByRole('button', { name: /✂|split|раздел|divid/i })
    await userEvent.click(split)
    await expect(args.onChange).toHaveBeenCalledWith(splitInHalves(upcoming))
  },
}

/**
 * Expand moves the dialog from beside its event to the middle of the window, larger, and remembers that; pressing it
 * again puts it back. Focus stays on the button, whose name stays the same: only its pressed state changes.
 */
export const Expand: Story = {
  beforeEach: spot,
  globals: DESKTOP,
  args: { anchor: atSpot },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await expect(window.innerWidth).toBeGreaterThanOrEqual(768)
    const expand = await body.findByRole('button', { name: m.expand() })
    await expect(expand).toHaveAttribute('aria-pressed', 'false')
    await waitFor(() => expect(dialogOf(canvasElement).style.left).toBe(BESIDE))
    await userEvent.click(expand)
    await expect(expand).toHaveAttribute('aria-pressed', 'true')
    await expect(expand).toHaveFocus()
    await waitFor(async () => {
      const dlg = dialogOf(canvasElement)
      await expect(dlg.style.left).toBe('')
      await expect(dlg.offsetWidth).toBe(760)
      await expect(offCentre(dlg)).toBeLessThanOrEqual(1)
    })
    await expect(localStorage.getItem(EVENT_EXPANDED_KEY)).toBe('1')
    await userEvent.click(expand)
    await expect(expand).toHaveAttribute('aria-pressed', 'false')
    await waitFor(() => expect(dialogOf(canvasElement).style.left).toBe(BESIDE))
    await expect(localStorage.getItem(EVENT_EXPANDED_KEY)).toBeNull()
  },
}

/** Once expanded, the next event opens expanded. */
export const ExpandRemembered: Story = {
  beforeEach: [spot, storeExpanded('1')],
  globals: DESKTOP,
  args: { anchor: atSpot },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await expect(await body.findByRole('button', { name: m.expand() })).toHaveAttribute('aria-pressed', 'true')
    await waitFor(async () => {
      const dlg = dialogOf(canvasElement)
      await expect(dlg.style.left).toBe('')
      await expect(offCentre(dlg)).toBeLessThanOrEqual(1)
    })
  },
}

/**
 * Esc closes the expanded dialog at once, and the next one still opens expanded. A scripted Escape is not trusted, so
 * the browser would not act on it: `requestClose()` makes the close request Esc makes.
 */
export const EscClosesExpanded: Story = {
  beforeEach: storeExpanded('1'),
  globals: DESKTOP,
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await expect(await body.findByRole('button', { name: m.expand() })).toHaveAttribute('aria-pressed', 'true')
    dialogOf(canvasElement).requestClose()
    await waitFor(() => expect(args.onClose).toHaveBeenCalledTimes(1))
    await expect(localStorage.getItem(EVENT_EXPANDED_KEY)).toBe('1')
  },
}

/** Expanding halfway through Mark done keeps the question on screen. */
export const ExpandKeepsState: Story = {
  globals: DESKTOP,
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await body.findByRole('button', { name: m.mark_done() }))
    await userEvent.click(body.getByRole('button', { name: m.expand() }))
    await expect(body.getByRole('button', { name: m.spent_done_without() })).toBeInTheDocument()
  },
}

/** The form for a new event stays beside its draft, which shows the event on the page while it is filled in. */
export const NewEventNeverExpands: Story = {
  beforeEach: [spot, storeExpanded('1')],
  globals: DESKTOP,
  args: { ...NewEvent.args, anchor: atSpot },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await waitFor(() => expect(dialogOf(canvasElement).style.left).toBe(BESIDE))
    await expect(body.queryByRole('button', { name: m.expand() })).toBeNull()
  },
}

/**
 * On a phone the dialog already fills the width: there is no Expand, whatever was remembered, and no empty line
 * under the title where it would be.
 */
export const NarrowNoExpand: Story = {
  beforeEach: storeExpanded('1'),
  globals: { viewport: { value: 'mobile2', isRotated: false } },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await expect(window.innerWidth).toBeLessThan(768)
    await body.findByRole('button', { name: m.close() })
    await expect(body.queryByRole('button', { name: m.expand() })).toBeNull()
    await expect(dialogOf(canvasElement).offsetWidth).toBeLessThanOrEqual(560)
    const heading = body.getByRole('heading', { level: 2, name: upcoming.title })
    const line = Number.parseFloat(getComputedStyle(heading).lineHeight)
    const tops = [...(heading.parentElement?.children ?? [])].map((child) => child.getBoundingClientRect().top)
    await expect(Math.max(...tops) - heading.getBoundingClientRect().top).toBeLessThan(line)
  },
}

/** Expanded, the event reads like a page: a larger title, the description at reading size in lines of limited length. */
export const ExpandedReading: Story = {
  beforeEach: storeExpanded('1'),
  globals: DESKTOP,
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const heading = await body.findByRole('heading', { name: upcoming.title })
    await expect(getComputedStyle(heading).fontSize).toBe('22px')
    const description = dialogOf(canvasElement).querySelector('[data-description]')
    if (!description) throw new Error('no description')
    await expect(getComputedStyle(description).fontSize).toBe('15.5px')
    await expect(getComputedStyle(description).maxWidth).not.toBe('none')
  },
}

/**
 * A long description scrolls between the title and the buttons, which both stay in view. Collapsing then starts the
 * small dialog at its top: its title row is not sticky, and the pressed button would be scrolled away.
 */
export const ExpandedLongDescription: Story = {
  beforeEach: storeExpanded('1'),
  globals: DESKTOP,
  args: {
    event: {
      ...upcoming,
      description: Array.from({ length: 60 }, (_, i) => `Line ${i + 1} of a long description`).join('\n'),
    },
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const heading = await body.findByRole('heading', { name: upcoming.title })
    const dlg = dialogOf(canvasElement)
    const scroller = modalScroller(dlg)
    await expect(scroller.scrollHeight).toBeGreaterThan(scroller.clientHeight)
    scroller.scrollTop = scroller.scrollHeight
    await waitFor(async () => {
      const frame = dlg.getBoundingClientRect()
      await expect(heading.getBoundingClientRect().top).toBeGreaterThanOrEqual(frame.top)
      await expect(body.getByRole('button', { name: m.edit() }).getBoundingClientRect().bottom).toBeLessThanOrEqual(
        frame.bottom,
      )
    })
    await userEvent.click(body.getByRole('button', { name: m.expand() }))
    await waitFor(async () => {
      await expect(dlg.offsetWidth).toBeLessThanOrEqual(560)
      await expect(heading.getBoundingClientRect().top).toBeGreaterThanOrEqual(dlg.getBoundingClientRect().top)
    })
  },
}

/** Edit keeps the expanded size and gives the description room to write in. */
export const ExpandedEdit: Story = {
  beforeEach: storeExpanded('1'),
  globals: DESKTOP,
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await body.findByRole('button', { name: m.edit() }))
    const dlg = dialogOf(canvasElement)
    await waitFor(() => expect(dlg.offsetWidth).toBe(760))
    const field = dlg.querySelector('textarea')
    if (!field) throw new Error('no description field')
    await expect(getComputedStyle(field).minHeight).toBe('240px')
  },
}

/** The dialog opens with the focus on Close: a stray Enter closes it, and nothing else changes. */
export const FocusStartsOnClose: Story = {
  globals: DESKTOP,
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await body.findByRole('button', { name: m.expand() })
    await waitFor(() => expect(body.getByRole('button', { name: m.close() })).toHaveFocus())
  },
}

const linkedLines = Array.from({ length: 60 }, (_, i) =>
  i === 2 ? 'https://example.com/near-the-top' : i === 57 ? 'https://example.com/near-the-end' : `Line ${i + 1}`,
).join('\n')

/** A control reached with the keyboard is scrolled clear of the title row and the button row, not under them. */
export const FocusClearsStickyRows: Story = {
  beforeEach: storeExpanded('1'),
  globals: DESKTOP,
  // Not a session: a session's brief would fold the long text under Описание.
  args: { event: { ...upcoming, kind: 'personal', description: linkedLines } },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const heading = await body.findByRole('heading', { name: upcoming.title })
    const head = heading.closest('[data-modal-head]')
    const foot = body.getByRole('button', { name: m.edit() }).parentElement
    if (!head || !foot) throw new Error('no title row or button row')
    const dlg = dialogOf(canvasElement)
    const top = body.getByRole('link', { name: 'https://example.com/near-the-top' })
    const end = body.getByRole('link', { name: 'https://example.com/near-the-end' })

    // Each link half under its row: the browser counts it as in view, and without padding would not scroll it.
    modalScroller(dlg).scrollTop += top.getBoundingClientRect().top - (head.getBoundingClientRect().top + 8)
    top.focus()
    await waitFor(() =>
      expect(top.getBoundingClientRect().top).toBeGreaterThanOrEqual(head.getBoundingClientRect().bottom - 1),
    )
    modalScroller(dlg).scrollTop += end.getBoundingClientRect().bottom - (foot.getBoundingClientRect().bottom - 8)
    end.focus()
    await waitFor(() =>
      expect(end.getBoundingClientRect().bottom).toBeLessThanOrEqual(foot.getBoundingClientRect().top + 1),
    )
  },
}

/**
 * Narrowing the window takes Expand away; the focus it had moves to Close instead of leaving the dialog. The story
 * narrows its own frame, since a story cannot change the viewport midway.
 */
export const NarrowingKeepsFocus: Story = {
  globals: DESKTOP,
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const expand = await body.findByRole('button', { name: m.expand() })
    expand.focus()
    await expect(expand).toHaveFocus()
    const frame = window.frameElement
    if (!frame) throw new Error('the story is not in a frame')
    const style = frame.getAttribute('style')
    frame.setAttribute('style', `${style ?? ''};width:700px`)
    try {
      await waitFor(() => expect(body.queryByRole('button', { name: m.expand() })).toBeNull())
      await expect(body.getByRole('button', { name: m.close() })).toHaveFocus()
    } finally {
      if (style === null) frame.removeAttribute('style')
      else frame.setAttribute('style', style)
    }
  },
}

const LATER = 9 * 24 * 60 * MINUTE
const dateOf = (t: number) => toLocalString(t).slice(0, 10)

/** The card sends an event to any date in one step: nothing is stored until Move, and the length stays. */
export const MoveToADate: Story = {
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const date = await findDateTimeField(document.body, m.field_date())
    await expect(body.queryByRole('button', { name: m.move_to() })).toBeNull()
    const start = parseLocal(upcoming.start) + LATER
    await typeDateTime(date, dateOf(start))
    await expect(args.onChange).not.toHaveBeenCalled()
    await userEvent.click(body.getByRole('button', { name: m.move_to() }))
    await expect(args.onChange).toHaveBeenCalledWith({
      type: 'event.patch',
      uid: upcoming.uid,
      patch: { start: toLocalString(start), end: toLocalString(parseLocal(upcoming.end) + LATER) },
    })
    await expect(args.onDayChange).toHaveBeenCalledWith(dateOf(start))
  },
}

/** Enter in the time field moves it as the button does. */
export const MoveToATime: Story = {
  play: async ({ args }) => {
    const time = await findDateTimeField(document.body, m.field_start())
    await typeDateTime(time, '06:15')
    await userEvent.keyboard('{Enter}')
    const start = parseLocal(`${upcoming.start.slice(0, 10)}T06:15`)
    await expect(args.onChange).toHaveBeenCalledWith({
      type: 'event.patch',
      uid: upcoming.uid,
      patch: {
        start: toLocalString(start),
        end: toLocalString(start + parseLocal(upcoming.end) - parseLocal(upcoming.start)),
      },
    })
  },
}

const slotAt = (start: number) => ({
  start: toLocalString(start),
  end: toLocalString(start + parseLocal(upcoming.end) - parseLocal(upcoming.start)),
})
const aheadSlot = slotAt(mondayOf(nowMinsk()) + 9 * DAY + 10 * HOUR)
const pastSlot = slotAt(mondayOf(nowMinsk()) - 5 * DAY + 18 * HOUR)

/**
 * A session moved three times, once back to a slot it had, says so in one line with the two slots it has to go back
 * to, listed in the order of their dates: where it stands now is not one of them, and a slot already past is listed
 * without a way back. Back to this slot moves it there as the card's other moves do.
 */
export const ASessionGoesBackToAnEarlierSlot: Story = {
  args: {
    trail: {
      moves: 3,
      stops: [
        { at: '2026-12-15T09:00:00Z', ...aheadSlot },
        { at: '2026-12-14T09:00:00Z', start: upcoming.start, end: upcoming.end },
        { at: '2026-12-10T09:00:00Z', ...pastSlot },
      ],
    },
  },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await body.findByText(`${m.trail_moved({ count: 3 })} · ${m.trail_slots({ count: 2 })}`))
    const trail = dialogOf(canvasElement).querySelector<HTMLElement>('[data-trail]')
    if (!trail) throw new Error('no trail')
    const rows = within(trail).getAllByRole('listitem')
    await expect(rows).toHaveLength(2)
    const [past, ahead] = rows
    if (!ahead || !past) throw new Error('no rows')
    await expect(past).toHaveTextContent(m.trail_past())
    await expect(within(past).queryByRole('button')).toBeNull()
    await userEvent.click(within(ahead).getByRole('button', { name: m.trail_back() }))
    await expect(args.onChange).toHaveBeenCalledWith({ type: 'event.patch', uid: upcoming.uid, patch: aheadSlot })
    await expect(args.onDayChange).toHaveBeenCalledWith(aheadSlot.start.slice(0, 10))
  },
}

/** A start late in the evening carries the end past midnight: the card says so, and the move goes through. */
export const MovePastMidnightEndsTheNextDay: Story = {
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const time = await findDateTimeField(document.body, m.field_start())
    await typeDateTime(time, '23:45')
    const start = parseLocal(`${upcoming.start.slice(0, 10)}T23:45`)
    const end = start + parseLocal(upcoming.end) - parseLocal(upcoming.start)
    const hint = m.move_ends_next_day({ time: toLocalString(end).slice(11, 16) })
    await waitFor(() => expect(body.getByText(hint)).toBeVisible())
    await expect(body.queryByRole('alert')).toBeNull()
    await userEvent.keyboard('{Enter}')
    await expect(args.onChange).toHaveBeenCalledWith({
      type: 'event.patch',
      uid: upcoming.uid,
      patch: { start: toLocalString(start), end: toLocalString(end) },
    })
  },
}

const lateDay = upcoming.start.slice(0, 10)
const late = { ...upcoming, start: `${lateDay}T23:00`, end: toLocalString(parseLocal(`${lateDay}T23:00`) + HOUR) }

/** The time arrows step over midnight too: an hour at 23:00, half an hour later, runs to 00:30 the next day. */
export const TheTimeArrowsStepOverMidnight: Story = {
  args: { event: late },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await body.findByRole('button', { name: m.nudge_later() }))
    const start = parseLocal(`${lateDay}T23:30`)
    await expect(args.onChange).toHaveBeenCalledWith({
      type: 'event.patch',
      uid: late.uid,
      patch: { start: toLocalString(start), end: toLocalString(start + HOUR) },
    })
  },
}

const newEventForm = async (canvasElement: HTMLElement) => {
  const body = within(canvasElement.ownerDocument.body)
  await waitFor(() => expect(body.getByLabelText(m.field_title())).toBeVisible())
  return body
}
const setField = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } })
const addedEvent = (args: { onChange: { mock: { lastCall?: [PlanChange, ...unknown[]] | undefined } } }) => {
  const change = args.onChange.mock.lastCall?.[0]
  if (change?.type !== 'event.add') throw new Error('not an event.add')
  return change.event
}

/** All day: the hours go, the dates stay, and the event counts as busy time unless the person says otherwise. */
export const AllDayShowsDates: Story = {
  args: { event: null, draft: newDraft },
  play: async ({ canvasElement }) => {
    const body = await newEventForm(canvasElement)
    await expect(dateTimeField(document.body, m.field_start_time())).toHaveAttribute('data-value', '15:00')
    await userEvent.click(body.getByRole('switch', { name: m.field_all_day() }))
    await expect(queryDateTimeField(document.body, m.field_start_time())).toBeNull()
    await expect(queryDateTimeField(document.body, m.field_end_time())).toBeNull()
    await expect(dateTimeField(document.body, m.field_start_date())).toHaveAttribute('data-value', '2026-12-04')
    await expect(dateTimeField(document.body, m.field_end_date())).toHaveAttribute('data-value', '2026-12-04')
    await expect(body.getByLabelText(m.field_count_busy())).toBeChecked()
    await expect(body.queryByLabelText(m.field_kind())).toBeNull()
  },
}

/** A trip of three days is one event: from its first day to its last. */
export const AMultiDayEventSaves: Story = {
  args: { event: null, draft: newDraft },
  play: async ({ args, canvasElement }) => {
    const body = await newEventForm(canvasElement)
    await userEvent.type(body.getByLabelText(m.field_title()), 'Поездка')
    await userEvent.click(body.getByRole('switch', { name: m.field_all_day() }))
    await typeDateTime(dateTimeField(document.body, m.field_end_date()), '2026-12-06')
    await userEvent.click(body.getByRole('button', { name: m.save() }))
    await expect(addedEvent(args)).toMatchObject({
      title: 'Поездка',
      allDay: true,
      start: '2026-12-04T00:00',
      end: '2026-12-07T00:00',
      availability: 'busy',
    })
  },
}

/** Vacation, a day off, sick leave: one press names the days. */
export const APresetNamesTheDays: Story = {
  args: { event: null, draft: newDraft },
  play: async ({ args, canvasElement }) => {
    const body = await newEventForm(canvasElement)
    await userEvent.click(body.getByRole('switch', { name: m.field_all_day() }))
    await userEvent.click(body.getByRole('button', { name: m.preset_vacation() }))
    await userEvent.click(body.getByRole('button', { name: m.save() }))
    await expect(addedEvent(args)).toMatchObject({ title: m.preset_vacation(), allDay: true, availability: 'busy' })
  },
}

/** 22:00 to 01:00 is one event that ends on the next day. */
export const AnOvernightEventSaves: Story = {
  args: { event: null, draft: newDraft },
  play: async ({ args, canvasElement }) => {
    const body = await newEventForm(canvasElement)
    await userEvent.type(body.getByLabelText(m.field_title()), 'Ночной деплой')
    await typeDateTime(dateTimeField(document.body, m.field_start_time()), '22:00')
    await typeDateTime(dateTimeField(document.body, m.field_end_date()), '2026-12-05')
    await typeDateTime(dateTimeField(document.body, m.field_end_time()), '01:00')
    await userEvent.click(body.getByRole('button', { name: m.save() }))
    await expect(addedEvent(args)).toMatchObject({ start: '2026-12-04T22:00', end: '2026-12-05T01:00' })
  },
}

/** An end time before the start time is that time the next day: 23:00 to 01:00 is a two-hour session, not a mistake. */
export const AnEndTimeBeforeTheStartEndsTheNextDay: Story = {
  args: { event: null, draft: newDraft },
  play: async ({ args, canvasElement }) => {
    const body = await newEventForm(canvasElement)
    await userEvent.type(body.getByLabelText(m.field_title()), 'Ночная сессия')
    await typeDateTime(dateTimeField(document.body, m.field_start_time()), '23:00')
    await typeDateTime(dateTimeField(document.body, m.field_end_time()), '01:00')
    await expect(dateTimeField(document.body, m.field_end_date())).toHaveAttribute('data-value', '2026-12-05')
    await expect(body.getByText(asRead(m.field_ends_next_day({ length: fmtDuration(2 * HOUR) })))).toBeVisible()
    await userEvent.click(body.getByRole('button', { name: m.save() }))
    await expect(addedEvent(args)).toMatchObject({ start: '2026-12-04T23:00', end: '2026-12-05T01:00' })
  },
}

/** Brought back before the start, the end time is on the start's own day again. */
export const AnEndTimeAfterTheStartIsTheSameDay: Story = {
  args: { event: null, draft: newDraft },
  play: async ({ canvasElement }) => {
    await newEventForm(canvasElement)
    await typeDateTime(dateTimeField(document.body, m.field_start_time()), '23:00')
    await typeDateTime(dateTimeField(document.body, m.field_end_time()), '01:00')
    await typeDateTime(dateTimeField(document.body, m.field_end_time()), '23:30')
    await expect(dateTimeField(document.body, m.field_end_date())).toHaveAttribute('data-value', '2026-12-04')
  },
}

/** A new start time keeps the length: an hour from 23:30 runs to 00:30 the next day. */
export const TheEndTimeFollowsTheStartTime: Story = {
  args: { event: null, draft: newDraft },
  play: async ({ canvasElement }) => {
    await newEventForm(canvasElement)
    await typeDateTime(dateTimeField(document.body, m.field_start_time()), '23:30')
    await expect(dateTimeField(document.body, m.field_end_time())).toHaveAttribute('data-value', '00:30')
    await expect(dateTimeField(document.body, m.field_end_date())).toHaveAttribute('data-value', '2026-12-05')
  },
}

/** An end equal to the start is no event at all: it stays on its day and is refused. */
export const AnEndEqualToTheStartIsRefused: Story = {
  args: { event: null, draft: newDraft },
  play: async ({ args, canvasElement }) => {
    const body = await newEventForm(canvasElement)
    await userEvent.type(body.getByLabelText(m.field_title()), 'Dentist')
    await typeDateTime(dateTimeField(document.body, m.field_end_time()), '15:00')
    await expect(dateTimeField(document.body, m.field_end_date())).toHaveAttribute('data-value', '2026-12-04')
    await userEvent.click(body.getByRole('button', { name: m.save() }))
    await expect(await body.findByRole('alert')).toHaveTextContent(m.error_time_order())
    await expect(args.onChange).not.toHaveBeenCalled()
  },
}

/** The other mistake: an end date before the start. */
export const AnEndBeforeTheStartIsRefused: Story = {
  args: { event: null, draft: newDraft },
  play: async ({ args, canvasElement }) => {
    const body = await newEventForm(canvasElement)
    await userEvent.type(body.getByLabelText(m.field_title()), 'Dentist')
    await typeDateTime(dateTimeField(document.body, m.field_end_date()), '2026-12-03')
    await userEvent.click(body.getByRole('button', { name: m.save() }))
    await expect(await body.findByRole('alert')).toHaveTextContent(m.error_time_order())
    await expect(args.onChange).not.toHaveBeenCalled()
  },
}

/** Moving the start keeps the length: the end moves by the same days. */
export const TheEndDateFollowsTheStart: Story = {
  args: { event: null, draft: newDraft },
  play: async ({ canvasElement }) => {
    await newEventForm(canvasElement)
    await typeDateTime(dateTimeField(document.body, m.field_end_date()), '2026-12-05')
    await typeDateTime(dateTimeField(document.body, m.field_start_date()), '2026-12-07')
    await expect(dateTimeField(document.body, m.field_end_date())).toHaveAttribute('data-value', '2026-12-08')
  },
}

/** A repeat is set up in the form: every week on the days pressed, until a day or without an end. */
export const AWeeklyRepeatWithAnEndSaves: Story = {
  args: { event: null, draft: newDraft },
  play: async ({ args, canvasElement }) => {
    const body = await newEventForm(canvasElement)
    await userEvent.type(body.getByLabelText(m.field_title()), 'Бассейн')
    await expect(body.queryByRole('group', { name: m.repeat_days() })).toBeNull()
    await userEvent.selectOptions(body.getByLabelText(m.field_repeat()), m.repeat_weekly())
    const days = within(body.getByRole('group', { name: m.repeat_days() })).getAllByRole('button')
    // 4 December 2026 is a Friday: the day of the first repeat is always one of the days.
    await expect(itemAt(days, 4)).toHaveAttribute('aria-pressed', 'true')
    await expect(itemAt(days, 4)).toBeDisabled()
    await userEvent.click(itemAt(days, 1))
    await userEvent.selectOptions(body.getByLabelText(m.repeat_ends()), m.repeat_ends_until())
    await typeDateTime(dateTimeField(document.body, m.repeat_until()), '2026-12-31')
    await userEvent.click(body.getByRole('button', { name: m.save() }))
    await expect(addedEvent(args)).toMatchObject({
      start: '2026-12-04T15:00',
      rrule: 'FREQ=WEEKLY;BYDAY=TU,FR;UNTIL=20261231T205959Z',
    })
  },
}

/** Without an end the rule has none, and a repeat is no session, so it has no type. */
export const AWeeklyRepeatWithoutAnEnd: Story = {
  args: { event: null, draft: newDraft },
  play: async ({ args, canvasElement }) => {
    const body = await newEventForm(canvasElement)
    await userEvent.type(body.getByLabelText(m.field_title()), 'Бассейн')
    await userEvent.selectOptions(body.getByLabelText(m.field_repeat()), m.repeat_weekly())
    await expect(body.queryByLabelText(m.field_kind())).toBeNull()
    await userEvent.click(body.getByRole('button', { name: m.save() }))
    await expect(addedEvent(args).rrule).toBe('FREQ=WEEKLY;BYDAY=FR')
  },
}

/** Every second week, a number of times: the rule says both, and the dialog reads it back in words. */
export const ARepeatEveryOtherWeekAFewTimes: Story = {
  args: { event: null, draft: newDraft },
  play: async ({ args, canvasElement }) => {
    const body = await newEventForm(canvasElement)
    await userEvent.type(body.getByLabelText(m.field_title()), 'Бассейн')
    await userEvent.selectOptions(body.getByLabelText(m.field_repeat()), m.repeat_weekly())
    await setField(body.getByLabelText(m.repeat_every()), '2')
    await userEvent.selectOptions(body.getByLabelText(m.repeat_ends()), m.repeat_ends_count())
    await setField(body.getByLabelText(m.repeat_count()), '6')
    await userEvent.click(body.getByRole('button', { name: m.save() }))
    await expect(addedEvent(args).rrule).toBe('FREQ=WEEKLY;INTERVAL=2;BYDAY=FR;COUNT=6')
  },
}

/** A repeat that ends before it begins is refused. */
export const ARepeatMayNotEndBeforeItStarts: Story = {
  args: { event: null, draft: newDraft },
  play: async ({ args, canvasElement }) => {
    const body = await newEventForm(canvasElement)
    await userEvent.type(body.getByLabelText(m.field_title()), 'Бассейн')
    await userEvent.selectOptions(body.getByLabelText(m.field_repeat()), m.repeat_weekly())
    await userEvent.selectOptions(body.getByLabelText(m.repeat_ends()), m.repeat_ends_until())
    await typeDateTime(dateTimeField(document.body, m.repeat_until()), '2026-12-01')
    await userEvent.click(body.getByRole('button', { name: m.save() }))
    await expect(await body.findByRole('alert')).toHaveTextContent(m.error_repeat_until())
    await expect(args.onChange).not.toHaveBeenCalled()
  },
}

const deadline = pick((e) => e.kind === 'milestone')
const patchOf = (args: { onChange: { mock: { lastCall?: [PlanChange, ...unknown[]] | undefined } } }) => {
  const change = args.onChange.mock.lastCall?.[0]
  if (change?.type !== 'event.patch' || !change.patch) throw new Error('not an event.patch')
  return change.patch
}

/** A deadline is stored with its end on its start: an edit that leaves the day alone leaves that form too. */
export const EditingADeadlineKeepsItsEnd: Story = {
  args: { event: deadline },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await body.findByRole('button', { name: m.edit() }))
    await userEvent.type(await body.findByLabelText(m.field_title()), '!')
    await expect(body.queryByRole('switch', { name: m.field_all_day() })).toBeNull()
    await userEvent.click(body.getByRole('button', { name: m.save() }))
    await expect(patchOf(args)).toMatchObject({ start: deadline.start, end: deadline.start })
    await expect(Object.keys(patchOf(args))).not.toContain('allDay')
  },
}

const gym = pick((e) => Boolean(e.rrule))

/** Deleting a repeat asks which repeats go: this one, this and the following ones, or all of them. */
export const DeletingARepeatAsksWhichOnes: Story = {
  args: { event: gym, day: '2026-12-03' },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await body.findByRole('button', { name: m.delete_event() }))
    await expect(args.onChange).not.toHaveBeenCalled()
    await userEvent.click(await body.findByRole('button', { name: new RegExp(m.repeat_scope_following()) }))
    await expect(args.onChange.mock.lastCall?.[0]).toEqual({
      type: 'event.following',
      uid: gym.uid,
      day: '2026-12-03',
      patch: null,
    })
  },
}

/** A repeat is edited as the one that was opened, and Save asks which repeats the change is for. */
export const SavingARepeatAsksWhichOnes: Story = {
  args: { event: gym, day: '2026-12-03' },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await body.findByRole('button', { name: m.edit() }))
    await expect(dateTimeField(document.body, m.field_start_date())).toHaveAttribute('data-value', '2026-12-03')
    await setField(body.getByLabelText(m.field_title()), 'Бассейн')
    await userEvent.click(body.getByRole('button', { name: m.save() }))
    await userEvent.click(await body.findByRole('button', { name: new RegExp(m.repeat_scope_this()) }))
    await expect(args.onChange.mock.lastCall?.[0]).toMatchObject({
      type: 'event.detach',
      uid: gym.uid,
      day: '2026-12-03',
      fields: { title: 'Бассейн' },
    })
  },
}

/** A new rule cannot belong to one repeat alone: only the following ones or all of them are offered. */
export const ANewRuleIsNotForOneRepeat: Story = {
  args: { event: gym, day: '2026-12-03' },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await body.findByRole('button', { name: m.edit() }))
    await setField(body.getByLabelText(m.repeat_every()), '2')
    await userEvent.click(body.getByRole('button', { name: m.save() }))
    await body.findByRole('button', { name: new RegExp(m.repeat_scope_following()) })
    await expect(body.queryByRole('button', { name: new RegExp(`^${m.repeat_scope_this()}`) })).toBeNull()
  },
}

/** The days of a series and its last day are changed where the rest of it is. */
export const ASeriesGetsAnEnd: Story = {
  args: { event: gym, day: null },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await body.findByRole('button', { name: m.edit() }))
    await body.findByRole('group', { name: m.repeat_days() })
    await userEvent.selectOptions(body.getByLabelText(m.repeat_ends()), m.repeat_ends_until())
    await typeDateTime(dateTimeField(document.body, m.repeat_until()), '2027-03-01')
    await userEvent.click(body.getByRole('button', { name: m.save() }))
    await expect(patchOf(args).rrule).toBe(`${gym.rrule ?? ''};UNTIL=20270301T205959Z`)
  },
}

/** A series moved to start on another weekday repeats on that day too: the rule is stored with it. */
export const ASeriesStartedOnAnotherDayRepeatsOnIt: Story = {
  args: { event: gym, day: null },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await body.findByRole('button', { name: m.edit() }))
    // 2 December 2026 is a Wednesday; the fixture's series is on Tuesdays and Thursdays.
    await typeDateTime(await findDateTimeField(document.body, m.field_start_date()), '2026-12-02')
    await userEvent.click(body.getByRole('button', { name: m.save() }))
    await expect(patchOf(args)).toMatchObject({
      start: `2026-12-02T${gym.start.slice(11)}`,
      rrule: 'FREQ=WEEKLY;BYDAY=TU,WE,TH',
    })
  },
}

/** A series that is saved with its rule untouched keeps the rule it has, whatever its form. */
export const AnEditLeavesTheRuleOut: Story = {
  args: { event: gym, day: null },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await body.findByRole('button', { name: m.edit() }))
    await userEvent.type(await body.findByLabelText(m.field_title()), '!')
    await userEvent.click(body.getByRole('button', { name: m.save() }))
    await expect(Object.keys(patchOf(args))).not.toContain('rrule')
  },
}

/** A dated event that is no session starts to repeat on its own weekday; a course's session is not offered it. */
export const AnEventStartsToRepeat: Story = {
  args: { event: { ...upcoming, calendar: 'personal', kind: 'personal', title: 'Стоматолог' } },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await body.findByRole('button', { name: m.edit() }))
    await userEvent.selectOptions(await body.findByLabelText(m.field_repeat()), m.repeat_weekly())
    await userEvent.click(body.getByRole('button', { name: m.save() }))
    await expect(patchOf(args).rrule).toMatch(/^FREQ=WEEKLY;BYDAY=[A-Z]{2}$/)
  },
}

/** A repeat that stops repeating asks nothing: the form says that this one stays and the later ones go. */
export const ARepeatBecomesOneEvent: Story = {
  args: { event: gym, day: '2026-12-03' },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await body.findByRole('button', { name: m.edit() }))
    await userEvent.selectOptions(await body.findByLabelText(m.field_repeat()), m.repeat_none())
    await expect(body.queryByRole('group', { name: m.repeat_days() })).toBeNull()
    await expect(await body.findByRole('status')).toHaveTextContent(
      asRead(m.repeat_stop_hint({ date: fmtDay(parseLocal('2026-12-03T00:00')) })),
    )
    await userEvent.click(body.getByRole('button', { name: m.save() }))
    await waitFor(() => expect(args.onChange).toHaveBeenCalled())
    const change = args.onChange.mock.lastCall?.[0]
    await expect(change).toMatchObject({ type: 'event.following', day: '2026-12-03', patch: { rrule: null } })
  },
}

/** On a phone every control of the form is a full target. */
export const FormTargetsOnAPhone: Story = {
  args: { event: null, draft: newDraft },
  globals: { viewport: { value: 'mobile2', isRotated: false } },
  play: async ({ canvasElement }) => {
    const body = await newEventForm(canvasElement)
    await userEvent.selectOptions(body.getByLabelText(m.field_repeat()), m.repeat_weekly())
    const targets = [
      dateTimeField(document.body, m.field_start_date()),
      dateTimeField(document.body, m.field_start_time()),
      dateTimeField(document.body, m.field_end_date()),
      dateTimeField(document.body, m.field_end_time()),
      body.getByLabelText(m.field_repeat()),
      ...within(body.getByRole('group', { name: m.repeat_days() })).getAllByRole('button'),
    ]
    // The layout size: the box on screen is still scaled down while the dialog grows in.
    for (const target of targets) await expect(target.offsetHeight).toBeGreaterThanOrEqual(44)
  },
}

/** A new event may ask for its own reminder; one that keeps the usual lead sends none. */
export const NewEventWithItsOwnReminder: Story = {
  args: { event: null, draft: newDraft, reminders: { on: true, lead: 10 } },
  play: async ({ args, canvasElement }) => {
    const body = await newEventForm(canvasElement)
    await userEvent.type(body.getByLabelText(m.field_title()), 'Созвон')
    const reminder = body.getByLabelText(m.field_reminder())
    await expect(reminder).toHaveValue('usual')
    await expect(within(reminder).getAllByRole('option', { name: /10/ })).toHaveLength(2)
    await userEvent.selectOptions(reminder, '30')
    await userEvent.click(body.getByRole('button', { name: m.save() }))
    await expect(addedEvent(args)).toMatchObject({ title: 'Созвон', reminder: 30 })
  },
}

/** An event gives up its reminder or changes it in its form, and the card names the one it has. */
export const AnEventChangesItsReminder: Story = {
  args: { event: { ...study, reminder: 60 }, reminders: { on: false, lead: 10 } },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await body.findByRole('button', { name: m.edit() }))
    const reminder = await body.findByLabelText(m.field_reminder())
    await expect(reminder).toHaveValue('60')
    await expect(reminder).toHaveAccessibleDescription(m.field_reminder_off_hint())
    await userEvent.selectOptions(reminder, 'off')
    await userEvent.click(body.getByRole('button', { name: m.save() }))
    const change = args.onChange.mock.lastCall?.[0]
    if (change?.type !== 'event.patch') throw new Error('not an event.patch')
    await expect(change.patch?.reminder).toBe('off')
  },
}

/** A day without hours has no start to remind before. */
export const AllDayHasNoReminder: Story = {
  args: { event: null, draft: newDraft },
  play: async ({ canvasElement }) => {
    const body = await newEventForm(canvasElement)
    await expect(body.getByLabelText(m.field_reminder())).toBeInTheDocument()
    await userEvent.click(body.getByRole('switch', { name: m.field_all_day() }))
    await expect(body.queryByLabelText(m.field_reminder())).toBeNull()
  },
}

/**
 * Where the page keeps days off, Vacation, Day off and Sick leave go there with the chosen days: no event is made, so
 * the time away from study is all in one list.
 */
export const TimeAwayGoesToDaysOff: Story = {
  args: { event: null, draft: newDraft, onTimeOff: fn() },
  play: async ({ args, canvasElement }) => {
    const body = await newEventForm(canvasElement)
    await userEvent.click(body.getByRole('switch', { name: m.field_all_day() }))
    await typeDateTime(dateTimeField(document.body, m.field_end_date()), '2026-12-06')
    await expect(body.getByText(m.preset_away_hint())).toBeVisible()
    await userEvent.click(body.getByRole('button', { name: `${m.preset_vacation()}…` }))
    await expect(args.onTimeOff).toHaveBeenCalledWith({ kind: 'vacation', from: '2026-12-04', to: '2026-12-06' })
    await expect(args.onClose).toHaveBeenCalled()
    await expect(args.onChange).not.toHaveBeenCalled()
  },
}

const dacha: PlanEvent = {
  uid: 'dacha@story',
  calendar: PERSONAL_CALENDAR,
  title: 'Дача',
  start: '2026-12-19T00:00',
  end: '2026-12-20T00:00',
  description: '',
  kind: 'personal',
  availability: 'busy',
  allDay: true,
}

/** A busy whole day of «Личное» shows its two switches; changing one stores it on that day at once. */
export const TimeAwayHasItsSwitches: Story = {
  args: { plan: { ...fixturePlan, events: [...fixturePlan.events, dacha] }, event: dacha },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const dayOff = await body.findByRole('checkbox', { name: m.away_day_off() })
    await expect(dayOff).not.toBeChecked()
    await userEvent.click(dayOff)
    await expect(args.onChange).toHaveBeenCalledWith({
      type: 'event.patch',
      uid: dacha.uid,
      patch: { dayOff: true, study: false },
    })
  },
}

const BRIEFED =
  'Course: https://huggingface.co/learn/llm-course\nModule: https://huggingface.co/learn/llm-course/chapter2/1\nPipeline изнутри: токенизатор, модель, постобработка.\nDone: модель загружена, сохранена и перезагружена с диска.'

/**
 * A session's brief stands above its description, which folds under Описание while the brief says what the session
 * is for; the card's button opens the module.
 */
export const BriefFoldsTheDescription: Story = {
  args: { event: { ...upcoming, description: BRIEFED } },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const brief = await body.findByRole('region', { name: m.brief_title() })
    await expect(within(brief).getByText('модель загружена, сохранена и перезагружена с диска.')).toBeInTheDocument()
    await expect(body.getByRole('link', { name: m.open_module() })).toHaveAttribute(
      'href',
      'https://huggingface.co/learn/llm-course/chapter2/1',
    )
    await expect(body.queryByRole('link', { name: m.open_course() })).toBeNull()
    const folded = body.getByText(m.field_description()).closest('details')
    await expect(folded).not.toHaveAttribute('open')
  },
}

/** A drafted goal is answered in the card: Keep sends one goal.decide with the text as it stands. */
export const DraftAnsweredInTheCard: Story = {
  args: { event: { ...upcoming, goalDraft: 'Сертификат открыт, модули сверены' } },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await expect(await body.findByText(m.brief_draft_title())).toBeInTheDocument()
    await userEvent.click(body.getByRole('button', { name: m.brief_keep() }))
    await expect(args.onChange).toHaveBeenCalledWith({
      type: 'goal.decide',
      keep: [{ uid: upcoming.uid, goal: 'Сертификат открыт, модули сверены' }],
      drop: [],
    })
  },
}

/** A host whose re-balance slides the course's sessions past the days */
const sliding: Rebalance = (plan, request) => {
  const moves = slideMoves(plan, { from: request.from, calendars: [request.calendar] })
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
const studyDay = upcoming.start.slice(0, 10)
const busyDraft: NewPlanEvent = {
  calendar: PERSONAL_CALENDAR,
  title: 'Занято',
  start: `${studyDay}T15:00`,
  end: `${studyDay}T16:00`,
  description: '',
  availability: 'busy',
}
const sentWith = (args: { onChange: { mock: { lastCall?: [PlanChange, ...unknown[]] | undefined } } }) => {
  const change = args.onChange.mock.lastCall?.[0]
  if (change?.type !== 'event.add') throw new Error('not an event.add')
  return change
}

/**
 * A busy whole day typed by hand over open sessions asks what to do with them, as Days off does: re-balancing their
 * courses from that day first, with its cost; Save sends the day and the moves as one change.
 */
export const ABusyWholeDayAsksFirstToReBalance: Story = {
  args: { event: null, draft: busyDraft, rebalance: fn(sliding) },
  play: async ({ args, canvasElement }) => {
    const body = await newEventForm(canvasElement)
    await userEvent.click(body.getByRole('switch', { name: m.field_all_day() }))
    await expect(await body.findByRole('radio', { name: m.day_off_ask_rebalance() })).toBeChecked()
    await userEvent.click(await body.findByText(m.day_off_ask_what_moves()))
    await userEvent.click(body.getByRole('button', { name: m.save() }))
    await waitFor(() => expect(args.onChange).toHaveBeenCalled())
    const change = sentWith(args)
    await expect(change.event).toMatchObject({ allDay: true, availability: 'busy', start: `${studyDay}T00:00` })
    await expect(change.moves?.map((move) => move.uid)).toContain(upcoming.uid)
  },
}

/**
 * A busy whole day that repeats asks about the open sessions on every one of its days, and Save sends the series with
 * what was chosen for them.
 */
export const ARepeatingBusyDayAsksAboutEachOfItsDays: Story = {
  args: { event: null, draft: busyDraft, rebalance: fn(sliding) },
  play: async ({ args, canvasElement }) => {
    const body = await newEventForm(canvasElement)
    await userEvent.click(body.getByRole('switch', { name: m.field_all_day() }))
    await userEvent.selectOptions(body.getByLabelText(m.field_repeat()), m.repeat_weekly())
    await expect(await body.findByRole('radio', { name: m.day_off_ask_rebalance() })).toBeChecked()
    await waitFor(() => expect(body.getByRole('button', { name: m.save() })).toBeEnabled())
    await userEvent.click(body.getByRole('button', { name: m.save() }))
    await waitFor(() => expect(args.onChange).toHaveBeenCalled())
    const change = sentWith(args)
    await expect(change.event.rrule).toMatch(/WEEKLY/)
    const added = applyChange(fixturePlan, emptyEdits(), { type: 'event.add', event: change.event })
    const under = sessionsNewlyBlocked(fixturePlan, applyEdits(fixturePlan, added).plan)
    await expect(new Set(under.map((e) => e.start.slice(0, 10))).size).toBeGreaterThan(1)
    await expect(change.moves?.map((move) => move.uid)).toEqual(
      expect.arrayContaining(under.filter((e) => e.kind !== 'review').map((e) => e.uid)),
    )
  },
}

/** Unticking "count as busy" makes the day a marker: the ask goes, and Save sends the event alone. */
export const AFreeWholeDayAsksNothing: Story = {
  args: { event: null, draft: busyDraft, rebalance: fn(sliding) },
  play: async ({ args, canvasElement }) => {
    const body = await newEventForm(canvasElement)
    await userEvent.click(body.getByRole('switch', { name: m.field_all_day() }))
    await body.findByRole('radio', { name: m.day_off_ask_rebalance() })
    await userEvent.click(body.getByLabelText(m.field_count_busy()))
    await expect(body.queryByRole('radio', { name: m.day_off_ask_rebalance() })).toBeNull()
    await userEvent.click(body.getByRole('button', { name: m.save() }))
    await waitFor(() => expect(args.onChange).toHaveBeenCalled())
    const change = sentWith(args)
    await expect(change).not.toHaveProperty('moves')
    await expect(change).not.toHaveProperty('slide')
  },
}
