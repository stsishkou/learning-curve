import { fmtDay, fmtHours, fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import {
  addDays,
  DAY,
  isSession,
  parseLocal,
  queueOrder,
  studyTimeOf,
  toLocalString,
  type Plan,
  type SessionMove,
} from '@lc/plan-domain'
import { fixturePlan } from '@lc/plan-domain/fixtures'
import {
  currentRhythm,
  movingSessions,
  nearestRhythm,
  type RebalanceReport,
  type RebalanceRequest,
  type RebalanceResult,
} from '@lc/plan-domain/rebalance'
import { asRead, dateTimeField, queryDateTimeField, typeDateTime } from '@lc/ui/testing'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState, type ComponentProps } from 'react'
import { expect, fireEvent, fn, userEvent, waitFor, within } from 'storybook/test'

import { queueWith } from '../model/courses'
import { FREEZE_KEY } from '../model/use-freeze'
import { RescheduleDialog } from './RescheduleDialog'

const FROM = '2026-12-07'
const moves: SessionMove[] = fixturePlan.events
  .filter((e) => e.calendar === 'hfllm' && isSession(e) && !e.done)
  .slice(0, 2)
  .map((e) => ({
    uid: e.uid,
    start: toLocalString(parseLocal(e.start) + DAY),
    end: toLocalString(parseLocal(e.end) + DAY),
  }))

const report = (overrides: Partial<RebalanceReport> = {}): RebalanceReport => ({
  finish: '2027-02-15',
  finishBefore: '2027-02-22',
  deadline: null,
  peakWeek: 12,
  peakWeekBefore: 12,
  peakDay: 2,
  overWeeks: [],
  moved: moves.length,
  late: 0,
  lateBefore: 0,
  unplaced: 0,
  provenBest: true,
  reasons: [],
  causes: {},
  ...overrides,
})
const result = (overrides: Partial<RebalanceReport> = {}): RebalanceResult => ({ moves, report: report(overrides) })

const day = (ymd: string) => parseLocal(`${ymd}T00:00`)
const ends = (finish: string, before = '2027-02-22') =>
  m.reschedule_ends({ day: fmtDay(day(finish)), before: fmtDay(day(before)) })

const pause = async (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const nameOf = (id: string) => fixturePlan.calendars.find((c) => c.id === id)?.name ?? id

/** Ticks the calendar's chip */
async function pick(canvasElement: HTMLElement, id: string) {
  const body = within(canvasElement.ownerDocument.body)
  await userEvent.click(await body.findByRole('checkbox', { name: nameOf(id) }))
}

/** One calendar, then the Re-balance mode: the dialog asks for an answer at the default rhythm. */
async function rebalanceLlm(canvasElement: HTMLElement) {
  const body = within(canvasElement.ownerDocument.body)
  await pick(canvasElement, 'hfllm')
  await userEvent.click(body.getByRole('button', { name: m.reschedule_rebalance() }))
}

const meta = {
  title: 'Planner/Features/RescheduleDialog',
  component: RescheduleDialog,
  parameters: { dialog: true, docs: { story: { inline: false, iframeHeight: 720 } } },
  args: {
    plan: fixturePlan,
    from: FROM,
    onApply: fn(async () => {}),
    onClose: fn(),
    rebalance: fn(async () => result()),
  },
  argTypes: { plan: { control: false } },
} satisfies Meta<typeof RescheduleDialog>

export default meta
type Story = StoryObj<typeof meta>

/** Every open session from the chosen day moves by the same days and hours, in every calendar or in those picked. */
export const Default: Story = {}

/** Studying an hour later: a shift by hours alone, with no days in it. */
export const MoveByAnHour: Story = {
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await body.findByRole('button', { name: m.reschedule_hour_later() }))
    await userEvent.click(body.getByRole('button', { name: m.reschedule_apply() }))
    await expect(args.onApply).toHaveBeenCalledWith([{ type: 'events.shift', from: FROM, hours: 1 }])
  },
}

/**
 * The same change can be looked at on the calendar first: the dialog hands it over, a move without a price, and stores
 * nothing. The page parks it while the change is shown.
 */
export const ShowsTheChangeOnTheCalendarFirst: Story = {
  args: { onShow: fn() },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await body.findByRole('button', { name: m.reschedule_hour_later() }))
    await userEvent.click(body.getByRole('button', { name: m.reschedule_show() }))
    await expect(args.onShow).toHaveBeenCalledWith([{ type: 'events.shift', from: FROM, hours: 1 }], null)
    await expect(args.onApply).not.toHaveBeenCalled()
  },
}

/** A re-balance is shown with its price: each course's finish and what is late, the reasons, the causes, the report. */
export const ARebalanceIsShownWithItsPrice: Story = {
  args: { onShow: fn() },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await rebalanceLlm(canvasElement)
    await waitFor(() => expect(body.getByRole('button', { name: m.reschedule_show() })).toBeEnabled())
    await userEvent.click(body.getByRole('button', { name: m.reschedule_show() }))
    await expect(args.onShow).toHaveBeenCalledWith(
      expect.any(Array),
      expect.objectContaining({ courses: [expect.objectContaining({ calendar: 'hfllm' })] }),
    )
  },
}

/**
 * Parked while its change is shown, the dialog is out of sight without closing: what was set in it is there again when
 * the change is taken back to be edited.
 */
export const ParkedItKeepsWhatWasSet: Story = {
  args: { onShow: fn() },
  render: function Render(args) {
    const [parked, setParked] = useState(false)
    return (
      <>
        <button type="button" onClick={() => setParked(false)}>
          {m.preview_edit()}
        </button>
        <RescheduleDialog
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
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await body.findByRole('button', { name: m.reschedule_hour_later() }))
    await userEvent.click(body.getByRole('button', { name: m.reschedule_show() }))
    await waitFor(() => expect(body.queryByRole('dialog')).toBeNull())
    await pause(300)
    await expect(args.onClose).not.toHaveBeenCalled()
    await userEvent.click(body.getByRole('button', { name: m.preview_edit() }))
    await userEvent.click(await body.findByRole('button', { name: m.reschedule_show() }))
    await expect(args.onShow).toHaveBeenLastCalledWith([{ type: 'events.shift', from: FROM, hours: 1 }], null)
  },
}

const openIn = (ids: string[]) =>
  fixturePlan.events.filter((e) => ids.includes(e.calendar) && isSession(e) && !e.done && e.start >= FROM).length

/**
 * Two courses a week later: their open sessions move and the others stay. A deadline belongs to one course, so its
 * field is gone while two are picked; All calendars takes everything again.
 */
export const MoveSeveralCalendars: Story = {
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const all = await body.findByRole('checkbox', { name: m.shift_all() })
    await expect(all).toBeChecked()
    await pick(canvasElement, 'hfllm')
    await waitFor(() => expect(dateTimeField(document.body, m.reschedule_deadline())).toBeVisible())
    await pick(canvasElement, 'pypy')
    await expect(all).not.toBeChecked()
    await expect(queryDateTimeField(document.body, m.reschedule_deadline())).toBeNull()
    await expect(body.getByText(m.shift_count({ count: openIn(['hfllm', 'pypy']) }))).toBeVisible()
    await userEvent.click(body.getByRole('button', { name: m.reschedule_apply() }))
    await expect(args.onApply).toHaveBeenCalledWith([
      { type: 'events.shift', calendars: ['hfllm', 'pypy'], from: FROM, days: 7 },
    ])
    await userEvent.click(all)
    await expect(body.getByRole('checkbox', { name: nameOf('hfllm') })).not.toBeChecked()
    // The deadline goes with the course, so the line says so: its list counts it too.
    await expect(
      body.getByText(m.shift_count_deadline({ count: openIn(fixturePlan.calendars.map((c) => c.id)) })),
    ).toBeVisible()
  },
}

/** One day later, the first `count` open sessions of a course */
const laterOf = (id: string, count: number): SessionMove[] =>
  fixturePlan.events
    .filter((e) => e.calendar === id && isSession(e) && !e.done && e.start >= FROM)
    .slice(0, count)
    .map((e) => ({
      uid: e.uid,
      start: toLocalString(parseLocal(e.start) + DAY),
      end: toLocalString(parseLocal(e.end) + DAY),
    }))

const severalMoves = [...laterOf('certs', 2), ...laterOf('hfllm', 1)]
/** Gemini Certs ends 34 days sooner, HF LLM gives way and ends later, Practical Python has nothing to change */
const several = (): RebalanceResult => ({
  moves: severalMoves,
  report: report({ moved: 3, peakWeek: 11, peakWeekBefore: 12, finish: '2027-03-03', finishBefore: '2027-02-22' }),
  courses: [
    {
      calendar: 'certs',
      report: report({ moved: 2, finish: '2026-12-22', finishBefore: '2027-01-25', deadline: '2026-12-30' }),
    },
    { calendar: 'hfllm', report: report({ moved: 1, finish: '2027-03-03', finishBefore: '2027-02-17' }) },
    { calendar: 'pypy', report: report({ moved: 0, finish: '2027-04-01', finishBefore: '2027-04-01' }) },
  ],
})

/** Picks the calendars, then the Re-balance mode */
async function rebalanceSeveral(canvasElement: HTMLElement, ids: string[]) {
  const body = within(canvasElement.ownerDocument.body)
  for (const id of ids) {
    // oxlint-disable-next-line no-await-in-loop -- one chip after another, as a person picks them
    await pick(canvasElement, id)
  }
  await userEvent.click(body.getByRole('button', { name: m.reschedule_rebalance() }))
}

/** The rows of the priority list, top first */
const listed = (canvasElement: HTMLElement) => [
  ...(within(canvasElement.ownerDocument.body)
    .getByRole('heading', { name: m.reschedule_order() })
    .closest('section')
    ?.querySelectorAll('li') ?? []),
]

const certs = { calendar: 'certs', target: { mode: 'deadline' }, deadline: '2026-12-30' }
/** The last day a course's open sessions take now */
const finishOf = (calendar: string) =>
  movingSessions(fixturePlan, { calendar, from: FROM }).at(-1)?.start.slice(0, 10) ?? FROM
/** A course without a deadline aims at the day after its finish of now, at its own pace */
const keeping = (calendar: string) => ({
  calendar,
  target: { mode: 'deadline' },
  deadline: addDays(finishOf(calendar), 1),
})
const llm = keeping('hfllm')
const pypy = keeping('pypy')
const rhythmOf = (calendar: string) => m.reschedule_course_rhythm({ name: nameOf(calendar) })

/**
 * Several courses in one room: a re-balance asks for at least one course and takes every course picked, the nearest
 * deadline first, then the ones without a deadline in the order of the Calendars list, each ending no later than now
 * at its own pace. There is no chip for all.
 */
export const SeveralCoursesInOrder: Story = {
  args: { rebalance: fn(async () => several()) },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await body.findByRole('button', { name: m.reschedule_rebalance() }))
    // The dialog grows in: its content is visible once that is over.
    await waitFor(() => expect(body.getByText(m.reschedule_need_calendar())).toBeVisible())
    await userEvent.click(body.getByRole('button', { name: m.reschedule_move() }))
    await rebalanceSeveral(canvasElement, ['hfllm', 'pypy', 'certs'])
    await expect(body.queryByRole('checkbox', { name: m.shift_all() })).toBeNull()
    await expect(body.getByRole('heading', { name: m.reschedule_order() })).toBeVisible()
    const rows = listed(canvasElement).map((row) => row.textContent)
    await expect(rows.map((text) => ['certs', 'hfllm', 'pypy'].find((id) => text.includes(nameOf(id))))).toEqual([
      'certs',
      'hfllm',
      'pypy',
    ])
    await expect(dateTimeField(document.body, m.reschedule_course_deadline({ name: nameOf('certs') }))).toHaveAttribute(
      'data-value',
      '2026-12-30',
    )
    await expect(body.queryByRole('combobox', { name: rhythmOf('certs') })).toBeNull()
    const keep = m.reschedule_course_keep({ day: fmtShort(day(finishOf('pypy'))) })
    await expect(body.getByRole('combobox', { name: rhythmOf('pypy') })).toHaveDisplayValue(keep)
    await waitFor(() =>
      expect(args.rebalance).toHaveBeenLastCalledWith(
        fixturePlan,
        expect.objectContaining({ ...certs, from: FROM, also: [llm, pypy] }),
      ),
    )
    const apply = body.getByRole('button', { name: m.reschedule_apply() })
    await waitFor(() => expect(apply).toBeEnabled())
    await userEvent.click(apply)
    await expect(args.onApply).toHaveBeenCalledWith([
      {
        type: 'events.move',
        moves: severalMoves,
        reason: 'rebalance',
        calendar: 'certs',
        calendars: ['certs', 'hfllm', 'pypy'],
      },
    ])
  },
}

/**
 * The order is the request: moving a course down asks again with the next one first. Focus stays on the button
 * pressed, even at the end of the list where it no longer moves anything. A deadline typed for a course aims it at
 * that day and is kept as its calendar's deadline, a step before the moves.
 */
export const CourseOrderChangesTheRequest: Story = {
  args: { rebalance: fn(async () => several()) },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await rebalanceSeveral(canvasElement, ['hfllm', 'pypy', 'certs'])
    const up = body.getByRole('button', { name: m.reschedule_order_up({ name: nameOf('certs') }) })
    await expect(up).toHaveAttribute('aria-disabled', 'true')
    const down = body.getByRole('button', { name: m.reschedule_order_down({ name: nameOf('certs') }) })
    await userEvent.click(down)
    await expect(down).toHaveFocus()
    await waitFor(() =>
      expect(args.rebalance).toHaveBeenLastCalledWith(
        fixturePlan,
        expect.objectContaining({ ...llm, also: [certs, pypy] }),
      ),
    )
    await userEvent.click(down)
    await userEvent.click(down)
    await expect(down).toHaveFocus()
    await expect(down).toHaveAttribute('aria-disabled', 'true')
    await waitFor(() =>
      expect(args.rebalance).toHaveBeenLastCalledWith(
        fixturePlan,
        expect.objectContaining({ ...llm, also: [pypy, certs] }),
      ),
    )
    await typeDateTime(
      dateTimeField(document.body, m.reschedule_course_deadline({ name: nameOf('pypy') })),
      '2027-03-01',
    )
    await waitFor(() =>
      expect(args.rebalance).toHaveBeenLastCalledWith(
        fixturePlan,
        expect.objectContaining({
          also: [{ calendar: 'pypy', target: { mode: 'deadline' }, deadline: '2027-03-01' }, certs],
        }),
      ),
    )
    const apply = body.getByRole('button', { name: m.reschedule_apply() })
    await waitFor(() => expect(apply).toBeEnabled())
    await userEvent.click(apply)
    await expect(args.onApply).toHaveBeenCalledWith([
      {
        type: 'event.add',
        event: {
          calendar: 'pypy',
          title: `Дедлайн: ${nameOf('pypy')}`,
          start: '2027-03-01T00:00',
          end: '2027-03-01T00:00',
          description: '',
          availability: 'free',
          kind: 'milestone',
        },
      },
      expect.objectContaining({ type: 'events.move', calendar: 'hfllm', calendars: ['certs', 'hfllm', 'pypy'] }),
    ])
  },
}

/**
 * The order of this re-balance stands apart from the course priority it starts from: once a row is moved, a tick keeps
 * it as that priority, in the places of the queue the courses held, stored with the moves (SC-queue-from-reschedule).
 */
export const KeepTheOrderAsTheCoursePriority: Story = {
  args: { rebalance: fn(async () => several()) },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await rebalanceSeveral(canvasElement, ['hfllm', 'pypy', 'certs'])
    await waitFor(() => expect(body.getByRole('heading', { name: m.reschedule_order() })).toBeVisible())
    await expect(body.queryByRole('checkbox', { name: m.reschedule_save_queue() })).toBeNull()
    await expect(body.queryByRole('button', { name: m.reschedule_order_queue() })).toBeNull()
    await userEvent.click(body.getByRole('button', { name: m.reschedule_order_up({ name: nameOf('pypy') }) }))
    await userEvent.click(body.getByRole('checkbox', { name: m.reschedule_save_queue() }))
    // The summary under the tick says what Apply stores besides the moves.
    await waitFor(() => expect(body.getByText(m.reschedule_queue_saved(), { exact: false })).toBeVisible())
    const apply = body.getByRole('button', { name: m.reschedule_apply() })
    await waitFor(() => expect(apply).toBeEnabled())
    await userEvent.click(apply)
    await expect(args.onApply).toHaveBeenCalledWith(
      expect.arrayContaining([{ type: 'queue.order', ids: queueWith(fixturePlan, ['certs', 'pypy', 'hfllm']) }]),
    )
  },
}

/** Where the page can open Calendars, the hint's words for the course priority are a link to it. */
export const TheHintLinksToTheCoursePriority: Story = {
  args: { rebalance: fn(async () => several()), onOpenQueue: fn() },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await rebalanceSeveral(canvasElement, ['hfllm', 'certs'])
    const link = await body.findByRole('button', { name: m.reschedule_order_queue() })
    await userEvent.click(link)
    await expect(args.onOpenQueue).toHaveBeenCalledOnce()
  },
}

/** The fixture with the certificates, the course with a deadline, last in the course priority */
const deadlineLast: Plan = { ...fixturePlan, meta: { ...fixturePlan.meta, queue: ['hfllm', 'pypy', 'certs'] } }

/**
 * The courses with a deadline lead the list, though the course priority puts the certificates last: the hint says
 * so, and the tick to keep the order waits until the person moves a row, since nothing has been arranged yet.
 */
export const DeadlinesLeadWithoutATick: Story = {
  args: { plan: deadlineLast, rebalance: fn(async () => several()) },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await rebalanceSeveral(canvasElement, ['hfllm', 'pypy', 'certs'])
    await waitFor(() => expect(body.getByRole('heading', { name: m.reschedule_order() })).toBeVisible())
    await expect(listed(canvasElement).map((li) => li.textContent)).toEqual([
      expect.stringContaining(nameOf('certs')),
      expect.stringContaining(nameOf('hfllm')),
      expect.stringContaining(nameOf('pypy')),
    ])
    await expect(body.getByText(hintStart(m.reschedule_order_by_deadline), { exact: false })).toBeVisible()
    await expect(body.queryByRole('checkbox', { name: m.reschedule_save_queue() })).toBeNull()
    await userEvent.click(body.getByRole('button', { name: m.reschedule_order_down({ name: nameOf('hfllm') }) }))
    await expect(body.getByRole('checkbox', { name: m.reschedule_save_queue() })).toBeVisible()
  },
}

/**
 * A row moved down and back up is the order the dialog showed: nothing is arranged, so there is no tick to keep it
 * as the course priority, and the hint says the deadlines lead again.
 */
export const MovingARowBackLeavesNoTick: Story = {
  args: { plan: deadlineLast, rebalance: fn(async () => several()) },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await rebalanceSeveral(canvasElement, ['hfllm', 'pypy', 'certs'])
    await waitFor(() => expect(body.getByRole('heading', { name: m.reschedule_order() })).toBeVisible())
    await userEvent.click(body.getByRole('button', { name: m.reschedule_order_down({ name: nameOf('hfllm') }) }))
    await expect(body.getByRole('checkbox', { name: m.reschedule_save_queue() })).toBeVisible()
    await userEvent.click(body.getByRole('button', { name: m.reschedule_order_up({ name: nameOf('hfllm') }) }))
    await expect(listed(canvasElement).map((li) => li.textContent)).toEqual([
      expect.stringContaining(nameOf('certs')),
      expect.stringContaining(nameOf('hfllm')),
      expect.stringContaining(nameOf('pypy')),
    ])
    await expect(body.queryByRole('checkbox', { name: m.reschedule_save_queue() })).toBeNull()
    await expect(body.getByText(hintStart(m.reschedule_order_by_deadline), { exact: false })).toBeVisible()
  },
}

/** The words of a hint up to where the link to the course priority stands */
const hintStart = (message: (inputs: { queue: string }) => string) =>
  message({ queue: '\u2063' }).split('\u2063')[0] ?? ''

/** A page whose Calendars changes the course priority: the hint's link reverses it, as a person would there */
function QueueFromCalendars(args: ComponentProps<typeof RescheduleDialog>) {
  const [plan, setPlan] = useState(args.plan)
  return (
    <RescheduleDialog
      {...args}
      plan={plan}
      onOpenQueue={() =>
        setPlan((now) => ({
          ...now,
          meta: {
            ...now.meta,
            queue: queueOrder(now)
              .map((c) => c.id)
              .toReversed(),
          },
        }))
      }
    />
  )
}

/**
 * Until the person moves a row, the list follows the course priority as it stands: changed in Calendars, it shows on
 * return. Once a row is moved, the person's order stays, and the hint no longer says it follows the priority.
 */
export const TheOrderFollowsThePriorityUntilARowMoves: Story = {
  args: { rebalance: fn(async () => several()) },
  render: (args) => <QueueFromCalendars {...args} />,
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const names = () =>
      listed(canvasElement).map((li) => ['hfllm', 'pypy'].find((id) => li.textContent.includes(nameOf(id))))
    await rebalanceSeveral(canvasElement, ['hfllm', 'pypy'])
    await waitFor(() => expect(body.getByRole('heading', { name: m.reschedule_order() })).toBeVisible())
    const first = names()
    await expect(body.getByText(hintStart(m.reschedule_order_by_queue), { exact: false })).toBeVisible()
    await userEvent.click(body.getByRole('button', { name: m.reschedule_order_queue() }))
    await waitFor(() => expect(names()).toEqual(first.toReversed()))
    await expect(body.queryByRole('checkbox', { name: m.reschedule_save_queue() })).toBeNull()
    const [top = ''] = first.toReversed()
    await userEvent.click(body.getByRole('button', { name: m.reschedule_order_down({ name: nameOf(top) }) }))
    await expect(names()).toEqual(first)
    await expect(body.getByText(hintStart(m.reschedule_order_arranged), { exact: false })).toBeVisible()
    await expect(body.queryByText(hintStart(m.reschedule_order_by_queue), { exact: false })).toBeNull()
    await userEvent.click(body.getByRole('button', { name: m.reschedule_order_queue() }))
    await expect(names()).toEqual(first)
  },
}

/**
 * A course without a deadline goes at its own pace up to its finish of now, or at a rhythm picked in its row: the
 * request asks that rhythm, and going back to As now aims at the finish again.
 */
export const ARhythmPerCourse: Story = {
  args: { rebalance: fn(async () => several()) },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await rebalanceSeveral(canvasElement, ['hfllm', 'pypy', 'certs'])
    // The dialog grows in from the first frame after it opens: the picks can be over before that frame comes.
    await waitFor(() => expect(body.getByRole('heading', { name: m.reschedule_order() })).toBeVisible())
    const rhythm = body.getByRole('combobox', { name: rhythmOf('pypy') })
    // The select's own size wins over the field's: its line fits inside its 32 px, at 13 px, not cut at the bottom.
    const style = getComputedStyle(rhythm)
    const inner = rhythm.clientHeight - Number.parseFloat(style.paddingTop) - Number.parseFloat(style.paddingBottom)
    await expect(style.fontSize).toBe('13px')
    await expect(inner).toBeGreaterThanOrEqual(
      Number.parseFloat(style.lineHeight) || 1.2 * Number.parseFloat(style.fontSize),
    )
    await userEvent.selectOptions(rhythm, m.reschedule_rhythm_1())
    await waitFor(() =>
      expect(args.rebalance).toHaveBeenLastCalledWith(
        fixturePlan,
        expect.objectContaining({ ...certs, also: [llm, { calendar: 'pypy', target: { mode: 'rhythm', perDay: 1 } }] }),
      ),
    )
    await userEvent.selectOptions(rhythm, m.reschedule_course_keep({ day: fmtShort(day(finishOf('pypy'))) }))
    await waitFor(() =>
      expect(args.rebalance).toHaveBeenLastCalledWith(
        fixturePlan,
        expect.objectContaining({ ...certs, also: [llm, pypy] }),
      ),
    )
  },
}

/** A paragraph whose whole text is `text` */
const paragraph = (text: string) => (_: string, element: Element | null) =>
  element?.tagName === 'P' && element.textContent === text

/** The same days off bind the courses that run past them */
const holidays: RebalanceReport['reasons'][number] = { kind: 'days-off', days: ['2026-12-31', '2027-01-01'] }
/** Practical Python, at about 0.65 sessions a study day, ends 27 days later: room it leaves, or a slower rhythm */
const slower = (): RebalanceResult => {
  const { courses = [], ...rest } = several()
  return {
    ...rest,
    report: { ...rest.report, reasons: [holidays] },
    courses: courses.map(({ calendar, report: own }) => ({
      calendar,
      report: {
        ...(calendar === 'pypy' ? report({ moved: 2, finish: '2027-04-05', finishBefore: '2027-03-09' }) : own),
        reasons: calendar === 'certs' ? [] : [holidays],
      },
    })),
  }
}

/**
 * The whole in a line, then a card per course in order: the course first in line ends sooner, the ones below aiming
 * at their finish of now give way and end later. A course at a rhythm picked slower than its pace ends later by that
 * alone: it is not said to give way. What binds more than one course is said once, under the whole.
 */
export const ACardPerCourse: Story = {
  args: { rebalance: fn(async () => slower()) },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await rebalanceSeveral(canvasElement, ['hfllm', 'pypy', 'certs'])
    const whole = `${m.reschedule_courses({ count: 3 })}: ${m.reschedule_moves({ count: 3 })}. ${m.reschedule_gain_peak({ hours: fmtHours(11), before: fmtHours(12) })}`
    await waitFor(() => expect(body.getByText(paragraph(whole))).toBeVisible())
    const same = m.reschedule_gain_peak_same({ hours: fmtHours(12) })
    const sooner = `${m.reschedule_gain_sooner({ count: 34, day: fmtDay(day('2026-12-22')) })} ${same}`
    await expect(body.getByText(paragraph(sooner))).toBeVisible()
    const later = `${m.reschedule_gain_later({ count: 14, day: fmtDay(day('2027-03-03')) })} ${same} ${m.reschedule_gives_way()}`
    await expect(body.getByText(paragraph(later))).toBeVisible()
    const paced = `${m.reschedule_gain_later({ count: 27, day: fmtDay(day('2027-04-05')) })} ${same}`
    await expect(body.getByText(paragraph(`${paced} ${m.reschedule_gives_way()}`))).toBeVisible()
    const rhythm = body.getByRole('combobox', { name: rhythmOf('pypy') })
    await userEvent.selectOptions(rhythm, within(rhythm).getByRole('option', { name: m.reschedule_rhythm_1_2() }))
    await waitFor(() => expect(body.getByText(paragraph(paced))).toBeVisible())
    const daysOff = m.reschedule_reason_days_off({
      days: ['2026-12-31', '2027-01-01'].map((d) => fmtShort(day(d))).join(', '),
    })
    await expect(body.getAllByText(daysOff)).toHaveLength(1)
  },
}

/** Nothing to change in any course: the whole says so, and there are no cards. */
export const SeveralWithNothingToChange: Story = {
  args: {
    rebalance: fn(async (): Promise<RebalanceResult> => ({
      moves: [],
      report: report({ moved: 0, finish: '2027-02-22' }),
      courses: [
        { calendar: 'certs', report: report({ moved: 0, finish: '2027-02-22' }) },
        { calendar: 'hfllm', report: report({ moved: 0, finish: '2027-02-22' }) },
      ],
    })),
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await rebalanceSeveral(canvasElement, ['hfllm', 'certs'])
    await waitFor(() => expect(body.getByText(paragraph(m.reschedule_gain_nothing()))).toBeVisible())
    await expect(body.queryByText(m.reschedule_courses({ count: 2 }), { exact: false })).toBeNull()
    await expect(body.getByRole('button', { name: m.reschedule_apply() })).toBeDisabled()
  },
}

/** Every course would move only to even out its pace: the whole says nothing is gained, and Apply does not lead. */
export const SeveralGainingNothing: Story = {
  args: {
    rebalance: fn(async (): Promise<RebalanceResult> => {
      const paced = report({
        finish: '2027-02-22',
        causes: Object.fromEntries(moves.map((move) => [move.uid, 'pace'])),
      })
      return {
        moves,
        report: paced,
        courses: [
          { calendar: 'certs', report: paced },
          { calendar: 'hfllm', report: paced },
        ],
      }
    }),
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await rebalanceSeveral(canvasElement, ['hfllm', 'certs'])
    const whole = `${m.reschedule_courses({ count: 2 })}: ${m.reschedule_gain_none()}`
    await waitFor(() => expect(body.getByText(paragraph(whole))).toBeVisible())
    const apply = body.getByRole('button', { name: m.reschedule_apply() })
    await waitFor(() => expect(apply).toBeEnabled())
    await expect(apply).not.toHaveClass('bg-ink')
  },
}

/** The Timeline or a day off opens the dialog on several courses at once, in the default order. */
export const SeveralFromAPreset: Story = {
  args: { rebalance: fn(async () => several()), preset: { calendar: 'hfllm', mode: 'rebalance', also: ['certs'] } },
  play: async ({ args }) => {
    await waitFor(() =>
      expect(args.rebalance).toHaveBeenLastCalledWith(fixturePlan, expect.objectContaining({ ...certs, also: [llm] })),
    )
  },
}

/** Whether Tab walks the controls of each priority row as they read: a line at a time, left to right on a line. */
async function expectReadingOrder(document: Document) {
  for (const row of document.querySelectorAll('dialog ol li')) {
    const stops = [...row.querySelectorAll<HTMLElement>('button, input, select, [role="spinbutton"]')]
      .map((el) => ({ el, label: el.getAttribute('aria-label') ?? el.textContent, box: el.getBoundingClientRect() }))
      // A form's hidden input is no stop: it takes no room on the screen.
      .filter(({ el, box }) => el.tabIndex >= 0 && box.width > 0 && box.height > 0)
    for (const [k, { label, box }] of stops.entries()) {
      const before = stops[k - 1]
      if (!before) continue
      const sameLine = Math.abs(box.top - before.box.top) < Math.min(box.height, before.box.height) / 2
      const reads = sameLine ? box.left >= before.box.right - 1 : box.top > before.box.top
      // oxlint-disable-next-line no-await-in-loop -- one check after another, each naming its pair
      await expect(reads, `${before.label} then ${label}`).toBe(true)
    }
  }
}

/**
 * On a phone the priority list wraps each row: the arrows stay 44 px targets, a long course name is cut on its chip,
 * and nothing scrolls sideways.
 */
export const SeveralOnAPhone: Story = {
  args: {
    rebalance: fn(async () => several()),
    // A course name as long as the owner's own, on a chip that is not picked
    plan: {
      ...fixturePlan,
      calendars: fixturePlan.calendars.map((c) =>
        c.id === 'journey' ? { ...c, name: 'Certified Partner Specialist: Gemini Agent Development' } : c,
      ),
    },
  },
  parameters: {
    viewport: { options: { phone: { name: 'Phone', styles: { width: '375px', height: '740px' }, type: 'mobile' } } },
  },
  globals: { viewport: { value: 'phone', isRotated: false } },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await rebalanceSeveral(canvasElement, ['hfllm', 'pypy', 'certs'])
    await expect(window.innerWidth).toBeLessThan(400)
    const name = nameOf('pypy')
    const arrows = [m.reschedule_order_up({ name }), m.reschedule_order_down({ name })].map((label) =>
      body.getByRole('button', { name: label }),
    )
    await expect(Math.min(...arrows.map((arrow) => arrow.offsetHeight))).toBeGreaterThanOrEqual(44)
    await body.findByText(paragraph(m.reschedule_gain_nothing()))
    // The dialog's body scrolls down, never sideways: every row wraps or truncates within it.
    const scroller = canvasElement.ownerDocument.querySelector('dialog .overflow-y-auto')
    await expect(scroller?.scrollWidth ?? Infinity).toBeLessThanOrEqual(scroller?.clientWidth ?? 0)
    await expectReadingOrder(canvasElement.ownerDocument)
  },
}

/** The LLM course with a name as long as the owner's own */
const longLlm: Plan = {
  ...fixturePlan,
  calendars: fixturePlan.calendars.map((c) =>
    c.id === 'hfllm' ? { ...c, name: 'Certified Partner Specialist: Gemini Agent Development' } : c,
  ),
}

/** On a phone a long course name wraps in its row, and the row's number stands on its first line, as the dot does. */
export const ALongNameKeepsItsNumberOnItsFirstLine: Story = {
  args: { plan: longLlm, rebalance: fn(async () => several()) },
  parameters: {
    viewport: { options: { phone: { name: 'Phone', styles: { width: '375px', height: '740px' }, type: 'mobile' } } },
  },
  globals: { viewport: { value: 'phone', isRotated: false } },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const long = args.plan.calendars.find((c) => c.id === 'hfllm')?.name ?? ''
    await userEvent.click(await body.findByRole('checkbox', { name: long }))
    await pick(canvasElement, 'pypy')
    await userEvent.click(body.getByRole('button', { name: m.reschedule_rebalance() }))
    await waitFor(() => expect(body.getByRole('heading', { name: m.reschedule_order() })).toBeVisible())
    const row = listed(canvasElement).find((li) => li.textContent.includes(long))
    if (!row) throw new Error('no row for the LLM course')
    const name = within(row).getByText(long)
    const number = within(row).getByText(/^\d+\.$/)
    // Two lines of it at least
    await expect(name.getBoundingClientRect().height).toBeGreaterThan(30)
    await expect(Math.abs(number.getBoundingClientRect().top - name.getBoundingClientRect().top)).toBeLessThanOrEqual(3)
  },
}

/** On a wide screen Tab reaches each row's controls in the order they stand, as on a phone. */
export const SeveralTabsInReadingOrder: Story = {
  args: { rebalance: fn(async () => several()) },
  parameters: {
    viewport: { options: { wide: { name: 'Wide', styles: { width: '1024px', height: '800px' }, type: 'desktop' } } },
  },
  globals: { viewport: { value: 'wide', isRotated: false } },
  play: async ({ canvasElement }) => {
    await rebalanceSeveral(canvasElement, ['hfllm', 'pypy', 'certs'])
    await expect(window.innerWidth).toBeGreaterThanOrEqual(768)
    await expectReadingOrder(canvasElement.ownerDocument)
  },
}

const firstOpen = fixturePlan.events
  .filter((e) => e.calendar === 'hfllm' && isSession(e) && !e.done && e.start >= FROM)
  .toSorted((a, b) => a.start.localeCompare(b.start))
  .at(0)
const talk = firstOpen && {
  ...firstOpen,
  uid: 'talk',
  calendar: 'personal',
  title: 'Talk',
  kind: 'personal' as const,
  start: firstOpen.end,
  end: toLocalString(parseLocal(firstOpen.end) + 60 * 60 * 1000),
}

/** A move warns before it is stored: an hour later, the first session would sit on a talk. */
export const MoveOntoAnotherEvent: Story = {
  args: { plan: talk ? { ...fixturePlan, events: [...fixturePlan.events, talk] } : fixturePlan },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await pick(canvasElement, 'hfllm')
    await userEvent.click(body.getByRole('button', { name: m.reschedule_hour_later() }))
    const overlap = m.ai_warn_overlap({ title: firstOpen?.title ?? '', other: 'Talk' })
    await waitFor(() => expect(body.getByText(overlap)).toBeVisible())
    await expect(args.onApply).not.toHaveBeenCalled()
  },
}

const RHYTHM_LABELS = new Map<number, () => string>([
  [1 / 3, m.reschedule_rhythm_1_3],
  [1 / 2, m.reschedule_rhythm_1_2],
  [1, m.reschedule_rhythm_1],
  [3 / 2, m.reschedule_rhythm_3_2],
  [2, m.reschedule_rhythm_2],
  [3, m.reschedule_rhythm_3],
])

/**
 * The rhythm says how fast the course goes now, so a choice reads as faster or slower than that; picking Finish by
 * puts a day in the place of the rhythms, as the one aim the re-balance follows.
 */
export const RhythmAgainstTheCurrentOne: Story = {
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await rebalanceLlm(canvasElement)
    const now = currentRhythm(fixturePlan, 'hfllm', FROM)
    const label = RHYTHM_LABELS.get(nearestRhythm(now ?? 1))?.() ?? ''
    await waitFor(() => expect(body.getByText(m.reschedule_rhythm_now({ rhythm: label }))).toBeVisible())
    await expect(body.getByText(m.reschedule_rhythm_hint())).toBeVisible()
    await userEvent.click(body.getByRole('button', { name: m.reschedule_finish_by() }))
    await expect(body.queryByRole('button', { name: m.reschedule_rhythm_1_2() })).toBeNull()
    await expect(body.getByText(m.reschedule_finish_hint())).toBeVisible()
    // axe runs when the play ends: the answer is faded while the new aim is worked out.
    await waitFor(() => expect(body.getByRole('button', { name: m.reschedule_apply() })).toBeEnabled())
  },
}

/** The rhythm the LLM course has now, as the dialog offers it */
const usual = nearestRhythm(currentRhythm(fixturePlan, 'hfllm', FROM) ?? 1)
/** A rhythm other than the usual one */
const other = usual === 1 / 2 ? 2 : 1 / 2

/** The rhythm starts at the course's own, so the first answer keeps its rhythm and only evens it out. */
export const RhythmStartsAtTheCurrentOne: Story = {
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await rebalanceLlm(canvasElement)
    await waitFor(() =>
      expect(args.rebalance).toHaveBeenLastCalledWith(
        fixturePlan,
        expect.objectContaining({ calendar: 'hfllm', target: { mode: 'rhythm', perDay: usual } }),
      ),
    )
    const label = RHYTHM_LABELS.get(usual)?.() ?? ''
    await expect(body.getByRole('button', { name: label })).toHaveAttribute('aria-pressed', 'true')
  },
}

/** One every two days: the dialog asks for that rhythm and shows when the course ends then. */
export const RebalanceByRhythm: Story = {
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await rebalanceLlm(canvasElement)
    await userEvent.click(body.getByRole('button', { name: m.reschedule_rhythm_1_2() }))
    await waitFor(() =>
      expect(args.rebalance).toHaveBeenLastCalledWith(
        fixturePlan,
        expect.objectContaining({ calendar: 'hfllm', from: FROM, target: { mode: 'rhythm', perDay: 0.5 } }),
      ),
    )
    await waitFor(() => expect(body.getByText(ends('2027-02-15'))).toBeVisible())
  },
}

/** This week is left as it is unless the person says otherwise, and the answer says how many sessions that kept. */
export const ThisWeekStays: Story = {
  args: { rebalance: fn(async () => result({ kept: 2 })) },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    localStorage.removeItem(FREEZE_KEY)
    await rebalanceLlm(canvasElement)
    await expect(body.getByRole('button', { name: m.reschedule_freeze_week() })).toHaveAttribute('aria-pressed', 'true')
    await waitFor(() =>
      expect(args.rebalance).toHaveBeenLastCalledWith(fixturePlan, expect.objectContaining({ freeze: 'week' })),
    )
    await waitFor(() => expect(body.getByText(m.reschedule_freeze_kept({ count: 2 }))).toBeVisible())
    await userEvent.click(body.getByRole('button', { name: m.reschedule_freeze_none() }))
    await waitFor(() =>
      expect(args.rebalance).toHaveBeenLastCalledWith(fixturePlan, expect.not.objectContaining({ freeze: 'week' })),
    )
    // Remembered for the next re-balance in this browser.
    await expect(localStorage.getItem(FREEZE_KEY)).toBe('none')
    localStorage.removeItem(FREEZE_KEY)
  },
}

/**
 * A part left as it is that holds every session the answer would move is said, with one press that lets them move
 * for this re-balance; what the browser remembers stays.
 */
export const NothingMovesWhileThisWeekStays: Story = {
  args: {
    rebalance: fn(async (_plan: unknown, request: { freeze?: string | undefined }) =>
      request.freeze ? { moves: [], report: report({ kept: 3, moved: 0 }) } : result(),
    ),
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    localStorage.removeItem(FREEZE_KEY)
    await rebalanceLlm(canvasElement)
    const held = await body.findByText(m.reschedule_held({ count: 3 }))
    // The dialog fades in.
    await waitFor(() => expect(held).toBeVisible())
    await expect(body.getByRole('button', { name: m.reschedule_apply() })).toBeDisabled()
    await userEvent.click(body.getByRole('button', { name: m.reschedule_held_move() }))
    await waitFor(() => expect(body.getByRole('button', { name: m.reschedule_apply() })).toBeEnabled())
    await expect(body.queryByText(m.reschedule_held({ count: 3 }))).toBeNull()
    await expect(localStorage.getItem(FREEZE_KEY)).toBeNull()
  },
}

const slideOffer = {
  kind: 'slide' as const,
  request: {
    calendar: 'hfllm',
    from: FROM,
    target: { mode: 'rhythm' as const, perDay: 1 },
    overBudget: false,
    windows: [],
    repair: 'slide' as const,
  },
  moves,
  report: report({ finish: '2027-02-23' }),
}

/** With a session not marked, the answer carries the slide beside the search, and one press takes it instead. */
export const SlideTheTopics: Story = {
  args: { rebalance: fn(async () => ({ ...result(), repairs: [slideOffer] })) },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await rebalanceLlm(canvasElement)
    // Asked for anew on each try: an answer that comes meanwhile draws the row again.
    await waitFor(() =>
      expect(body.getByText(m.reschedule_slide_offer({ day: fmtDay(day('2027-02-23')) }))).toBeVisible(),
    )
    await userEvent.click(body.getByRole('button', { name: m.reschedule_how_slide() }))
    await waitFor(() => expect(body.getByText(m.reschedule_slide_hint())).toBeVisible())
    await expect(body.getByText(ends('2027-02-23'))).toBeVisible()
    await userEvent.click(body.getByRole('button', { name: m.reschedule_apply() }))
    await expect(args.onApply).toHaveBeenCalled()
  },
}

/**
 * Up to three plans to choose from by the same numbers: the one asked for, the soonest end, and the fewest moves, which
 * comes a moment later as it is a search of its own. A press takes one, and Apply stores its moves (RB-shapes).
 */
export const ThreePlansToChooseFrom: Story = {
  args: {
    rebalance: fn(async (_plan: Plan, request: RebalanceRequest) =>
      request.repair === 'fewest-moves'
        ? { moves: moves.slice(0, 1), report: report({ finish: '2027-02-22', moved: 1 }) }
        : {
            ...result(),
            repairs: [
              {
                kind: 'soonest' as const,
                request: { ...request, repair: 'soonest' as const },
                moves: moves.map((move) => ({ ...move, start: `${FROM}T09:00`, end: `${FROM}T10:00` })),
                report: report({ finish: '2027-01-20', peakDay: 4 }),
              },
            ],
          },
    ),
  },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await rebalanceLlm(canvasElement)
    const cards = within(await body.findByRole('group', { name: m.shape_title() }))
    await expect(cards.getByRole('button', { name: new RegExp(m.shape_asked()) })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await userEvent.click(cards.getByRole('button', { name: new RegExp(m.shape_soonest()) }))
    await waitFor(() => expect(body.getByText(ends('2027-01-20'))).toBeVisible())
    await userEvent.click(await cards.findByRole('button', { name: new RegExp(m.shape_fewest_moves()) }))
    await waitFor(() => expect(body.getByText(ends('2027-02-22'))).toBeVisible())
    await expect(body.getByText(m.reschedule_gain_repair())).toBeVisible()
    await userEvent.click(body.getByRole('button', { name: m.reschedule_apply() }))
    await expect(args.onApply).toHaveBeenCalledWith([expect.objectContaining({ moves: moves.slice(0, 1) })])
  },
}

/** A date no one way meets asks by itself what would: several together, each named, and one press takes them. */
export const SeveralLimitsGiveWayTogether: Story = {
  args: {
    rebalance: fn(async (_plan: Plan, request: RebalanceRequest, options?: boolean) => ({
      ...result(request.overBudget ? {} : { late: 3 }),
      ...(options
        ? {
            options: [
              {
                kind: 'together' as const,
                ways: ['longer-days' as const, 'over-budget' as const],
                request: { ...request, overBudget: true },
                report: report({ finish: '2027-01-29' }),
              },
            ],
          }
        : {}),
    })),
  },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await rebalanceLlm(canvasElement)
    const ways = [m.reschedule_option_longer_days(), m.reschedule_option_over_budget({ hours: 12 })].join(' + ')
    // The dialog's own Apply has the same name in Russian, so the option is told by its line.
    const line = await body.findByText(asRead(m.reschedule_option_together({ ways })))
    const offered = line.closest('li')
    if (!offered) throw new Error('No option offered')
    await userEvent.click(within(offered).getByRole('button', { name: m.reschedule_option_use() }))
    await waitFor(() =>
      expect(args.rebalance).toHaveBeenCalledWith(fixturePlan, expect.objectContaining({ overBudget: true })),
    )
  },
}

const paces = [
  { perDay: 1 / 2, finish: '2027-04-12', peakWeek: 10, late: 0, unplaced: 0 },
  { perDay: 1, finish: '2027-02-23', peakWeek: 12, late: 0, unplaced: 0 },
  { perDay: 2, finish: '2027-02-16', peakWeek: 12, late: 0, unplaced: 0 },
]

/** Before a rhythm is chosen the dialog says where each one ends, and a row picks it. */
export const WhereEachRhythmEnds: Story = {
  args: { rebalance: fn(async () => ({ ...result(), paces })) },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await rebalanceLlm(canvasElement)
    const table = within(await body.findByRole('table', { name: m.reschedule_paces() }))
    // A cell found the moment the table appears can be replaced or still hidden under load: ask again until it shows.
    await waitFor(() => expect(table.getByText(fmtDay(day('2027-04-12')))).toBeVisible())
    await userEvent.click(table.getByRole('button', { name: m.reschedule_rhythm_2() }))
    await waitFor(() =>
      expect(args.rebalance).toHaveBeenLastCalledWith(
        fixturePlan,
        expect.objectContaining({ target: { mode: 'rhythm', perDay: 2 } }),
      ),
    )
  },
}

/** The dialog leads with what the re-balance buys: how many days sooner the course ends, and the heaviest week. */
export const TheGainLeads: Story = {
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await rebalanceLlm(canvasElement)
    const gain = `${m.reschedule_gain_sooner({ count: 7, day: fmtDay(day('2027-02-15')) })} ${m.reschedule_gain_peak_same({ hours: fmtHours(12) })}`
    await waitFor(() => expect(body.getByText(asRead(gain))).toBeVisible())
    await expect(body.getByRole('button', { name: m.reschedule_apply() })).toHaveClass('bg-ink')
  },
}

/**
 * Sessions that would move for the same finish and no lighter week: the dialog says nothing is gained, and Apply,
 * still there to press, is no longer the button it leads with.
 */
export const NothingGainedIsSaid: Story = {
  args: {
    rebalance: fn(async () => ({
      moves,
      report: report({ finish: '2027-02-22', causes: Object.fromEntries(moves.map((move) => [move.uid, 'pace'])) }),
    })),
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await rebalanceLlm(canvasElement)
    await waitFor(() => expect(body.getByText(m.reschedule_gain_none())).toBeVisible())
    const apply = body.getByRole('button', { name: m.reschedule_apply() })
    await waitFor(() => expect(apply).toBeEnabled())
    await expect(apply).not.toHaveClass('bg-ink')
  },
}

/** A plan that already does what is asked: the dialog says there is nothing to change, and nothing can be applied. */
export const NothingToChangeIsSaid: Story = {
  args: {
    rebalance: fn(async () => ({ moves: [], report: report({ finish: '2027-02-22', moved: 0 }) })),
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await rebalanceLlm(canvasElement)
    await waitFor(() => expect(body.getByText(m.reschedule_gain_nothing())).toBeVisible())
    await expect(body.getByRole('button', { name: m.reschedule_apply() })).toBeDisabled()
  },
}

/** Opens the study days and hours of this re-balance, which are folded away */
async function openStudyTime(canvasElement: HTMLElement) {
  const body = within(canvasElement.ownerDocument.body)
  await userEvent.click(body.getByText((text) => text.startsWith(m.reschedule_study_time({ text: '' }))))
}

const myHours = [1, 2, 3, 4, 5].map((weekday) => ({ day: weekday, from: '15:00', to: '18:00' }))
const withMyHours: Plan = { ...fixturePlan, meta: { ...fixturePlan.meta, studyTime: myHours } }

/**
 * Hours the plan does not keep are a guess from where the sessions stand: the dialog says so and asks for no session
 * to be moved for standing outside them.
 */
export const GuessedHoursJudgeNoSession: Story = {
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await rebalanceLlm(canvasElement)
    await waitFor(() => expect(args.rebalance).toHaveBeenCalled())
    await expect(args.rebalance).not.toHaveBeenLastCalledWith(fixturePlan, expect.objectContaining({ intoHours: true }))
    await openStudyTime(canvasElement)
    await expect(body.getByText(m.reschedule_study_time_guess())).toBeVisible()
    await expect(body.queryByRole('checkbox', { name: m.reschedule_keep_outside() })).toBeNull()
  },
}

/**
 * The person's own hours take in the sessions that stand outside them, unless the person keeps those where they are
 * for this once.
 */
export const MyHoursTakeSessionsIn: Story = {
  args: { plan: withMyHours },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await rebalanceLlm(canvasElement)
    await waitFor(() =>
      expect(args.rebalance).toHaveBeenLastCalledWith(
        withMyHours,
        expect.objectContaining({ windows: myHours, intoHours: true }),
      ),
    )
    await openStudyTime(canvasElement)
    await userEvent.click(body.getByRole('checkbox', { name: m.reschedule_keep_outside() }))
    await waitFor(() =>
      expect(args.rebalance).not.toHaveBeenLastCalledWith(withMyHours, expect.objectContaining({ intoHours: true })),
    )
  },
}

/** Ticking Save stores the hours of this re-balance as the plan's own, before the moves. */
export const HoursSavedWithTheMoves: Story = {
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await rebalanceLlm(canvasElement)
    await body.findByText(ends('2027-02-15'))
    await openStudyTime(canvasElement)
    await userEvent.click(body.getByRole('checkbox', { name: m.reschedule_save_study_time() }))
    await userEvent.click(body.getByRole('button', { name: m.reschedule_apply() }))
    await waitFor(() =>
      expect(args.onApply).toHaveBeenCalledWith([
        { type: 'plan.studyTime', windows: studyTimeOf(fixturePlan) },
        expect.objectContaining({ type: 'events.move' }),
      ]),
    )
  },
}

/**
 * A deadline typed for a calendar that has none: Finish by follows it to the day before, and Apply stores it as the
 * calendar's milestone before the moves.
 */
export const FinishBy: Story = {
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await rebalanceLlm(canvasElement)
    await userEvent.click(body.getByRole('button', { name: m.reschedule_finish_by() }))
    await typeDateTime(dateTimeField(document.body, m.reschedule_deadline()), '2027-02-16')
    await expect(dateTimeField(document.body, m.reschedule_finish_by())).toHaveAttribute('data-value', '2027-02-15')
    await waitFor(() =>
      expect(args.rebalance).toHaveBeenLastCalledWith(
        fixturePlan,
        expect.objectContaining({ deadline: '2027-02-16', target: { mode: 'deadline' } }),
      ),
    )
    const apply = body.getByRole('button', { name: m.reschedule_apply() })
    await waitFor(() => expect(apply).toBeEnabled())
    await userEvent.click(apply)
    await expect(args.onApply).toHaveBeenCalledWith([
      {
        type: 'event.add',
        event: {
          calendar: 'hfllm',
          title: 'Дедлайн: Hugging Face: LLM Course',
          start: '2027-02-16T00:00',
          end: '2027-02-16T00:00',
          description: '',
          availability: 'free',
          kind: 'milestone',
        },
      },
      { type: 'events.move', moves, reason: 'rebalance', calendar: 'hfllm' },
    ])
  },
}

/** The end of a lane dragged to 10 Feb: Re-balance opens for that calendar, aiming to finish by that day. */
export const FinishByFromTheTimeline: Story = {
  args: { preset: { calendar: 'hfllm', mode: 'rebalance', finishBy: '2027-02-10' } },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await waitFor(() =>
      expect(args.rebalance).toHaveBeenLastCalledWith(
        fixturePlan,
        expect.objectContaining({
          calendar: 'hfllm',
          from: FROM,
          deadline: '2027-02-11',
          target: { mode: 'deadline' },
        }),
      ),
    )
    await expect(body.getByRole('button', { name: m.reschedule_finish_by() })).toHaveAttribute('aria-pressed', 'true')
    const apply = body.getByRole('button', { name: m.reschedule_apply() })
    await waitFor(() => expect(apply).toBeEnabled())
    await userEvent.click(apply)
    await expect(args.onApply).toHaveBeenCalledWith([
      { type: 'events.move', moves, reason: 'rebalance', calendar: 'hfllm' },
    ])
  },
}

/** A lane dragged two weeks onto a rule: Move opens with that calendar and those days, ready to apply. */
export const MoveFromTheTimeline: Story = {
  args: { preset: { calendar: 'hfllm', mode: 'move', days: 14 } },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await body.findByRole('button', { name: m.reschedule_apply() }))
    await expect(args.onApply).toHaveBeenCalledWith([
      { type: 'events.shift', calendars: ['hfllm'], from: FROM, days: 14 },
    ])
  },
}

const certsMilestone = fixturePlan.events.find((e) => e.calendar === 'certs' && e.kind === 'milestone')?.uid ?? ''
const deadlineField = () => dateTimeField(document.body, m.reschedule_deadline())
const certsLater = { type: 'events.shift', calendars: ['certs'], from: FROM, days: 14 }

/** A course with a deadline moves with it: the field shows the day it goes to and one shift stores both. */
export const MoveWithTheDeadline: Story = {
  args: { preset: { calendar: 'certs', mode: 'move', days: 14 } },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await expect(await body.findByRole('checkbox', { name: m.timeline_deadline_moves() })).toBeChecked()
    await expect(deadlineField()).toHaveAttribute('data-value', '2027-01-13')
    await userEvent.click(body.getByRole('button', { name: m.reschedule_apply() }))
    await expect(args.onApply).toHaveBeenCalledWith([{ ...certsLater, deadlines: true }])
  },
}

/** Unticked, the sessions move and the deadline stays on its day. */
export const MoveLeavesTheDeadline: Story = {
  args: { preset: { calendar: 'certs', mode: 'move', days: 14 } },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await body.findByRole('checkbox', { name: m.timeline_deadline_moves() }))
    await expect(deadlineField()).toHaveAttribute('data-value', '2026-12-30')
    await userEvent.click(body.getByRole('button', { name: m.reschedule_apply() }))
    await expect(args.onApply).toHaveBeenCalledWith([certsLater])
  },
}

/** A deadline typed in the field is the one stored: it no longer follows the move. */
export const TypedDeadlineWinsOverTheMove: Story = {
  args: { preset: { calendar: 'certs', mode: 'move', days: 14 } },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const box = await body.findByRole('checkbox', { name: m.timeline_deadline_moves() })
    await typeDateTime(deadlineField(), '2027-02-01')
    await waitFor(() => expect(box).not.toBeChecked())
    await userEvent.click(body.getByRole('button', { name: m.reschedule_apply() }))
    await expect(args.onApply).toHaveBeenCalledWith([
      { type: 'event.patch', uid: certsMilestone, patch: { start: '2027-02-01T00:00', end: '2027-02-01T00:00' } },
      certsLater,
    ])
  },
}

/** Only the deadline changes: Move stores it alone when nothing is shifted. */
export const DeadlineAlone: Story = {
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await pick(canvasElement, 'hfllm')
    await typeDateTime(dateTimeField(document.body, m.reschedule_deadline()), '2027-02-20')
    await fireEvent.change(body.getByLabelText(m.shift_days()), { target: { value: '0' } })
    const apply = body.getByRole('button', { name: m.reschedule_apply() })
    await waitFor(() => expect(apply).toBeEnabled())
    await userEvent.click(apply)
    await expect(args.onApply).toHaveBeenCalledWith([
      {
        type: 'event.add',
        event: {
          calendar: 'hfllm',
          title: 'Дедлайн: Hugging Face: LLM Course',
          start: '2027-02-20T00:00',
          end: '2027-02-20T00:00',
          description: '',
          availability: 'free',
          kind: 'milestone',
        },
      },
    ])
  },
}

/** Not everything finds room: the report says why, and nothing can be applied until it all fits. */
export const Shortfall: Story = {
  args: {
    rebalance: fn(async () =>
      result({
        unplaced: 3,
        reasons: [{ kind: 'full-weeks', from: '2027-01-11', to: '2027-02-07' }, { kind: 'limit' }],
      }),
    ),
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await rebalanceLlm(canvasElement)
    const full = m.reschedule_reason_full_weeks({ from: fmtShort(day('2027-01-11')), to: fmtShort(day('2027-02-07')) })
    await waitFor(() => expect(body.getByText(full)).toBeVisible())
    await expect(body.getByText(m.reschedule_unplaced({ count: 3 }))).toBeVisible()
    await expect(body.getByRole('button', { name: m.reschedule_apply() })).toBeDisabled()
  },
}

const nightMoves = moves.map((move) => ({
  ...move,
  start: `${move.start.slice(0, 10)}T23:30`,
  end: `${addDays(move.start.slice(0, 10), 1)}T00:30`,
}))

const over = report({ finish: '2027-01-25', peakWeek: 15 })

/** An option taken is seen against the answer it was offered for, which is put aside by itself. */
export const AnOptionTakenIsCompared: Story = {
  args: {
    rebalance: fn(async (_plan: unknown, request: RebalanceRequest, options?: boolean) =>
      request.overBudget
        ? { moves, report: over }
        : {
            ...result(),
            options: options
              ? [{ kind: 'over-budget' as const, request: { ...request, overBudget: true }, report: over }]
              : [],
          },
    ),
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await rebalanceLlm(canvasElement)
    await userEvent.click(await body.findByRole('button', { name: m.reschedule_options_ask() }))
    // The dialog's own Apply has the same name in Russian, so the option is told by its line.
    const offered = await body.findByText(asRead(m.reschedule_option_over_budget({ hours: 12 })))
    const option = offered.closest('li')
    if (!option) throw new Error('No option offered')
    await userEvent.click(within(option).getByRole('button', { name: m.reschedule_option_use() }))
    const table = await body.findByRole('table', { name: m.compare_title() })
    await waitFor(() => expect(table).toHaveTextContent(fmtShort(day('2027-01-25'))))
    await expect(table).toHaveTextContent(fmtShort(day('2027-02-15')))
    await expect(table).toHaveTextContent(m.compare_over_budget())
  },
}

/**
 * An answer put aside stands beside the next one and the plan as it is: when it ends, its heaviest week, what is late
 * and how many nights it takes. One press brings it back, with everything it was asked with, and the other waits.
 */
export const TwoAnswersSideBySide: Story = {
  args: {
    rebalance: fn(async (_plan: unknown, request: RebalanceRequest) =>
      request.target.mode === 'rhythm' && request.target.perDay === 2
        ? { moves: nightMoves, report: report({ finish: '2027-01-18', peakWeek: 14 }) }
        : result(),
    ),
  },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await rebalanceLlm(canvasElement)
    await userEvent.click(body.getByRole('button', { name: m.reschedule_rhythm_1() }))
    await userEvent.click(await body.findByRole('button', { name: m.compare_start() }))
    await expect(await body.findByText(m.compare_waiting())).toBeVisible()
    await userEvent.click(body.getByRole('button', { name: m.reschedule_rhythm_2() }))
    const table = await body.findByRole('table', { name: m.compare_title() })
    const row = (label: string) =>
      [...table.querySelectorAll('tbody tr')]
        .find((tr) => tr.querySelector('th')?.textContent === label)
        ?.querySelectorAll('td') ?? []
    const cells = (label: string) => [...row(label)].map((td) => td.textContent)
    const days = ['2027-02-22', '2027-02-15', '2027-01-18'].map((ymd) => fmtShort(day(ymd)))
    await waitFor(() => expect(cells(m.compare_finish())).toEqual(days))
    await expect(cells(m.catchup_peak())).toEqual([12, 12, 14].map((hours) => fmtHours(hours)))
    await expect(cells(m.compare_nights())).toEqual(['0', '0', '2'])
    await expect(within(table).getByRole('columnheader', { name: new RegExp(m.compare_aside()) })).toHaveTextContent(
      m.reschedule_rhythm_1(),
    )

    await userEvent.click(body.getByRole('button', { name: m.compare_swap() }))
    await waitFor(() =>
      expect(args.rebalance).toHaveBeenLastCalledWith(
        fixturePlan,
        expect.objectContaining({ target: { mode: 'rhythm', perDay: 1 } }),
      ),
    )
    await waitFor(() => expect(cells(m.compare_finish())).toEqual([days[0], days[2], days[1]]))
    // What is applied is the answer on screen, never the one put aside.
    await userEvent.click(body.getByRole('button', { name: m.reschedule_apply() }))
    await expect(args.onApply).toHaveBeenCalledWith([expect.objectContaining({ type: 'events.move', moves })])
  },
}

/** A slow answer to an older request arrives after the answer to the newer one: the newer answer stays. */
export const OlderAnswerNeverWins: Story = {
  args: {
    rebalance: fn(async (_plan: Plan, request: RebalanceRequest) => {
      const older = request.target.mode === 'rhythm' && request.target.perDay === usual
      await pause(older ? 1200 : 50)
      return result({ finish: older ? '2027-03-10' : '2027-02-20' })
    }),
  },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await rebalanceLlm(canvasElement)
    await waitFor(() => expect(args.rebalance).toHaveBeenCalledTimes(1))
    await userEvent.click(body.getByRole('button', { name: RHYTHM_LABELS.get(other)?.() ?? '' }))
    await waitFor(() => expect(body.getByText(ends('2027-02-20'))).toBeVisible(), { timeout: 2000 })
    await pause(1400)
    await expect(body.getByText(ends('2027-02-20'))).toBeVisible()
    await expect(body.queryByText(ends('2027-03-10'))).toBeNull()
  },
}

/** The page around the dialog: a button that opens it, and an edit of the plan made while it is closed. */
function OnAPage(args: ComponentProps<typeof RescheduleDialog>) {
  const [from, setFrom] = useState<string | null>(null)
  const [plan, setPlan] = useState(args.plan)
  return (
    <>
      <button type="button" onClick={() => setFrom(FROM)}>
        Open
      </button>
      <button
        type="button"
        onClick={() => setPlan({ ...plan, meta: { ...plan.meta, weeklyBudgetHours: plan.meta.weeklyBudgetHours + 1 } })}
      >
        Edit the plan
      </button>
      <RescheduleDialog {...args} plan={plan} from={from} onClose={() => setFrom(null)} />
    </>
  )
}

/**
 * Closing runs through the dialog's own close, so the focus goes back to the button that opened it. The closed
 * dialog fades out with what it showed, and is gone after that.
 */
export const ClosingReturnsTheFocus: Story = {
  render: (args) => <OnAPage {...args} />,
  play: async ({ canvasElement }) => {
    const doc = canvasElement.ownerDocument
    const body = within(doc.body)
    const opener = await body.findByRole('button', { name: 'Open' })
    await userEvent.click(opener)
    await userEvent.click(await body.findByRole('button', { name: m.reschedule_rebalance() }))
    body.getByRole('button', { name: m.cancel() }).click()
    // Read as it closes, within the fade. Cancel closes it through the page, so a closed dialog is the page's doing.
    const closing = await waitFor(() => {
      const dlg = doc.querySelector('dialog')
      if (dlg?.open !== false) throw new Error('The dialog is open, or gone before its fade')
      return dlg.textContent
    })
    await expect(closing).toContain(m.reschedule_hint())
    await expect(opener).toHaveFocus()
    await waitFor(() => expect(doc.querySelector('dialog')).toBeNull())
    // Opened again, the form starts over in its first mode.
    await userEvent.click(opener)
    await expect(await body.findByRole('button', { name: m.reschedule_move() })).toHaveAttribute('aria-pressed', 'true')
  },
}

const counted = fn(async () => result())

/** A closed dialog works nothing out: an edit made after it closed asks the host for no re-balance. */
export const ClosedAsksNothing: Story = {
  args: { rebalance: counted },
  render: (args) => <OnAPage {...args} />,
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await body.findByRole('button', { name: 'Open' }))
    await rebalanceLlm(canvasElement)
    await waitFor(() => expect(counted).toHaveBeenCalled())
    await userEvent.click(body.getByRole('button', { name: m.cancel() }))
    await waitFor(() => expect(body.queryByRole('dialog')).toBeNull())
    const asked = counted.mock.calls.length
    await userEvent.click(body.getByRole('button', { name: 'Edit the plan' }))
    // Longer than the re-balance waits for typing to pause.
    await pause(600)
    await expect(counted).toHaveBeenCalledTimes(asked)
  },
}

const pending = fn(async () => result())

/** A rhythm picked just before Cancel is never asked for: closing drops the question still waiting. */
export const ClosingDropsTheWaitingQuestion: Story = {
  args: { rebalance: pending },
  render: (args) => <OnAPage {...args} />,
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await body.findByRole('button', { name: 'Open' }))
    await rebalanceLlm(canvasElement)
    await waitFor(() => expect(pending).toHaveBeenCalled())
    await userEvent.click(body.getByRole('button', { name: RHYTHM_LABELS.get(other)?.() ?? '' }))
    // Within the wait for typing to pause, but long enough that the question would be asked before the dialog is gone.
    await pause(120)
    body.getByRole('button', { name: m.cancel() }).click()
    await pause(600)
    await expect(pending).not.toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ target: { mode: 'rhythm', perDay: other } }),
    )
  },
}

/** A host that cannot re-balance offers only the move. */
export const WithoutRebalance: StoryObj<typeof RescheduleDialog> = {
  args: { rebalance: undefined },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await body.findByRole('button', { name: m.reschedule_hour_later() })
    await expect(body.queryByRole('button', { name: m.reschedule_rebalance() })).toBeNull()
  },
}

/** The first open HF LLM session in two halves on two days */
const halves = firstOpen && {
  uid: firstOpen.uid,
  parts: [0, 1].map((k) => {
    const half = (parseLocal(firstOpen.end) - parseLocal(firstOpen.start)) / 2
    const start = parseLocal(firstOpen.start) + k * (DAY + half)
    return { start: toLocalString(start), end: toLocalString(start + half) }
  }),
}

/** A session no window before the deadline holds whole goes in sittings: the report says why, Apply stores them. */
export const SplitSaid: Story = {
  args: {
    rebalance: fn(async (): Promise<RebalanceResult> => ({
      moves: [],
      splits: halves ? [halves] : [],
      report: report({
        moved: 1,
        deadline: '2026-12-25',
        reasons: [{ kind: 'split', title: 'ADK: tools (2/3)', hours: 2, longest: 1, parts: 2, deadline: '2026-12-25' }],
      }),
    })),
  },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await rebalanceLlm(canvasElement)
    const said = m.reschedule_reason_split({
      title: 'ADK: tools (2/3)',
      hours: fmtHours(2),
      longest: fmtHours(1),
      parts: 2,
      deadline: fmtShort(day('2026-12-25')),
    })
    await waitFor(() => expect(body.getByText(asRead(said))).toBeVisible())
    const apply = body.getByRole('button', { name: m.reschedule_apply() })
    await waitFor(() => expect(apply).toBeEnabled())
    await userEvent.click(apply)
    await expect(args.onApply).toHaveBeenCalledWith([
      { type: 'events.move', moves: [], reason: 'rebalance', calendar: 'hfllm', splits: [halves] },
    ])
  },
}
