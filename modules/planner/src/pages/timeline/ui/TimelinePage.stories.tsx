import { fmtDay, fmtHours } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import {
  addDays,
  applyChange,
  applyEdits,
  DAY,
  deadlineChange,
  deadlineOf,
  emptyHistory,
  emptyTrash,
  entryOfUid,
  foldTo,
  historyEdits,
  historyView,
  isSession,
  mondayOf,
  nowMinsk,
  parseLocal,
  parsePlanId,
  recordChange,
  toLocalString,
  travel,
  ymd,
  type Plan,
  type PlanAccess,
  type PlanChange,
  type PlanView,
} from '@lc/plan-domain'
import { fixturePlan, fixtureWeek } from '@lc/plan-domain/fixtures'
import { calendarLanes, lanesRange, whatIfReport, whatIfScenario, type WhatIfLever } from '@lc/plan-domain/insights'
import { previewUpdate } from '@lc/plan-domain/protocol'
import { rebalanceChange, type RebalanceRequest, type RebalanceResult } from '@lc/plan-domain/rebalance'
import { AppBar } from '@lc/ui'
import {
  asRead,
  changedInThisTheme,
  clearIconsOnly,
  dateTimeField,
  describeElement,
  elementsPainting,
  fakeFullscreen,
  paintingStored,
  typeDateTime,
} from '@lc/ui/testing'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useMemo, useState, type ComponentProps } from 'react'
import { expect, fireEvent, fn, userEvent, waitFor, within } from 'storybook/test'

import { planSummary } from '../../../shared/lib'
import { TimelinePage } from './TimelinePage'

// The page follows the real clock: the fixture is moved by whole weeks to the week the stand is opened in.
const now = nowMinsk()
const today = ymd(now)
const weeks = Math.round((mondayOf(now) - fixtureWeek) / (7 * DAY))
const later = (local: string) => toLocalString(parseLocal(local) + weeks * 7 * DAY)
const plan: Plan = {
  ...fixturePlan,
  meta: { ...fixturePlan.meta, planEnd: addDays(fixturePlan.meta.planEnd, weeks * 7) },
  events: fixturePlan.events.map((e) =>
    // An event that shows a day set apart stays with `meta.days`: moved, every preview would put it back.
    entryOfUid(e.uid) !== null
      ? e
      : {
          ...e,
          start: later(e.start),
          end: later(e.end),
          ...(e.skip ? { skip: e.skip.map((day) => addDays(day, weeks * 7)) } : {}),
        },
  ),
}

const hiddenCalendar = plan.calendars.find((c) => plan.events.some((e) => e.calendar === c.id))
const hiddenCalendarPlan: Plan = {
  ...plan,
  calendars: plan.calendars.map((c) => (c.id === hiddenCalendar?.id ? { ...c, hidden: true } : c)),
}
const hiddenSummary = m.plan_summary({
  events: m.events_count({ count: plan.events.filter((e) => e.calendar !== hiddenCalendar?.id).length }),
  calendars: m.in_calendars({ count: plan.calendars.length - 1 }),
  date: fmtDay(parseLocal(plan.meta.planEnd)),
})

const NONE: ReadonlySet<string> = new Set()
const LLM = /Hugging Face: LLM Course/
const CERTS = /Gemini Certs/
const MOUSE = { pointerId: 1, pointerType: 'mouse', button: 0, isPrimary: true }
const pause = async (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** Sessions of a course a move or a re-balance from today takes along. */
const ahead = (calendar: string) =>
  plan.events.filter((e) => e.calendar === calendar && isSession(e) && !e.done && e.start.slice(0, 10) >= today)

/** What the solver might answer: the last session ahead a few days earlier. */
function resultFor(calendar: string, days: number): RebalanceResult {
  const moves = ahead(calendar)
    .slice(-1)
    .map((e) => ({
      uid: e.uid,
      start: toLocalString(parseLocal(e.start) - days * DAY),
      end: toLocalString(parseLocal(e.end) - days * DAY),
    }))
  return {
    moves,
    report: {
      finish: moves.at(-1)?.start.slice(0, 10) ?? today,
      finishBefore: ahead(calendar).at(-1)?.start.slice(0, 10) ?? today,
      deadline: deadlineOf(plan, calendar),
      peakWeek: 6,
      peakWeekBefore: 6,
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
}

/** A solver that answers only when the story says so, in any order. */
function heldSolver() {
  const pending: ((result: RebalanceResult) => void)[] = []
  const rebalance = fn(
    async (_plan: Plan, _request: RebalanceRequest) =>
      new Promise<RebalanceResult>((resolve) => {
        pending.push(resolve)
      }),
  )
  return {
    rebalance,
    answer: (call: number, result: RebalanceResult) => pending[call]?.(result),
    reset: () => {
      pending.length = 0
    },
  }
}

const planId = parsePlanId('default')
const viewOf = (shown: Plan, access: PlanAccess): PlanView => ({
  id: planId,
  plan: shown,
  access,
  edited: [],
  trash: emptyTrash(),
  history: historyView(emptyHistory()),
})

/**
 * Stands in for the app: stores changes with the same reducer the server uses, each as its own step of the
 * history, so Apply and Undo work and nothing is saved.
 */
function Host(props: ComponentProps<typeof TimelinePage>) {
  const base = props.view.plan
  const [history, setHistory] = useState(emptyHistory)
  const [expanded, setExpanded] = useState(props.expanded ?? false)
  const view = useMemo<PlanView>(
    () => ({ ...props.view, plan: applyEdits(base, historyEdits(history)).plan, history: historyView(history) }),
    [props.view, base, history],
  )
  return (
    <TimelinePage
      {...props}
      view={view}
      planAt={async (point) => applyEdits(base, historyEdits(travel(history, point))).plan}
      whatIf={
        props.whatIf && {
          explore: async (levers) => {
            const scenario = whatIfScenario(view.plan, levers, now)
            return {
              report: whatIfReport(view.plan, scenario.after, levers, now),
              left: scenario.left,
              changes: scenario.changes,
              after: scenario.after,
              over: String(history.cursor),
            }
          },
          // As the server keeps one: the changes in order, folded into one step.
          keep: async (levers, name, over) => {
            await props.whatIf?.keep(levers, name, over)
            const { changes } = whatIfScenario(view.plan, levers, now)
            setHistory((prev) => {
              const stored = changes.reduce((steps, change) => {
                const before = historyEdits(steps)
                return recordChange(steps, applyEdits(base, before).plan, change, applyChange(base, before, change))
              }, prev)
              return foldTo(stored, prev.cursor)
            })
          },
        }
      }
      expanded={expanded}
      onExpandedChange={(next) => {
        props.onExpandedChange?.(next)
        setExpanded(next)
      }}
      onChangeAll={async (changes) => {
        await props.onChangeAll(changes)
        setHistory((prev) =>
          changes.reduce((steps, change) => {
            const before = historyEdits(steps)
            return recordChange(steps, applyEdits(base, before).plan, change, applyChange(base, before, change))
          }, prev),
        )
      }}
      onTravel={async (cursor) => {
        await props.onTravel(cursor)
        setHistory((prev) => travel(prev, cursor))
      }}
    />
  )
}

const meta = {
  title: 'Planner/Page/TimelinePage',
  component: TimelinePage,
  parameters: { layout: 'fullscreen' },
  args: {
    view: viewOf(plan, 'owner'),
    onChangeAll: fn(async () => {}),
    onTravel: fn(async () => {}),
    onExpandedChange: fn(),
    whatIf: { explore: fn(), keep: fn() },
    rebalance: fn(async (_plan: Plan, request: RebalanceRequest) => resultFor(request.calendar, 1)),
  },
  argTypes: { view: { control: false } },
  // The zoom is remembered per browser: every story starts from the whole plan.
  beforeEach: () => {
    localStorage.removeItem('learning-curve:timeline-zoom')
    sessionStorage.removeItem('learning-curve:what-if')
  },
  render: (args) => <Host {...args} />,
} satisfies Meta<typeof TimelinePage>

export default meta
type Story = StoryObj<typeof meta>

const chart = async (canvas: HTMLElement) => within(canvas).findByRole('region', { name: m.timeline() })
const panel = (canvas: HTMLElement) => within(within(canvas).getByRole('region', { name: m.timeline_course() }))
const draftBar = (canvas: HTMLElement) => within(canvas).queryByRole('region', { name: m.timeline_draft() })
const findDraftBar = async (canvas: HTMLElement) => within(canvas).findByRole('region', { name: m.timeline_draft() })
const applyButton = async (canvas: HTMLElement) =>
  within(await findDraftBar(canvas)).getByRole('button', { name: m.reschedule_apply() })

async function select(canvas: HTMLElement, course: RegExp) {
  await userEvent.click(within(await chart(canvas)).getByRole('button', { name: course }))
}

async function laterWeek(canvas: HTMLElement) {
  await userEvent.click(panel(canvas).getByRole('button', { name: m.timeline_later_week() }))
}

/** Presses a lane in its middle and drags it sideways by `by` weeks of the track as drawn now. */
async function dragLane(lane: HTMLElement, by: number) {
  const shown = lanesRange(calendarLanes(plan, now, NONE), now)
  const days = shown ? (shown.end - shown.start) / DAY : 1
  const box = lane.getBoundingClientRect()
  const week = ((lane.parentElement ?? lane).getBoundingClientRect().width / days) * 7
  const at = { ...MOUSE, clientX: box.left + box.width / 2, clientY: box.top + box.height / 2 }
  await fireEvent.pointerDown(lane, at)
  await fireEvent.pointerMove(lane, { ...at, clientX: at.clientX + (week * by) / 2 })
  await fireEvent.pointerMove(lane, { ...at, clientX: at.clientX + week * by })
  await fireEvent.pointerUp(lane, { ...at, clientX: at.clientX + week * by })
  await fireEvent.click(lane)
}

/**
 * The page as the app renders it at `/timeline`. Every course is a lane; a course picked on its lane shows its
 * dates, deadline and spare days on the panel, with the ways to change them. A small in-memory host stands in for
 * the app, so Apply and Undo work and nothing is saved.
 */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const region = within(await chart(canvasElement))
    await expect(region.getByText('Gemini Certs')).toBeVisible()
    await expect(region.getByText('Practical Python')).toBeVisible()
    await expect(region.getByText(m.timeline_pick())).toBeVisible()
    await expect(draftBar(canvasElement)).toBeNull()
  },
}

/** A drop is a draft: the lane is drawn over the course as it was, the bar counts what would change, nothing is stored. */
export const DragMakesADraft: Story = {
  play: async ({ args, canvasElement }) => {
    await dragLane(within(await chart(canvasElement)).getByRole('button', { name: LLM }), 1.2)
    const bar = await findDraftBar(canvasElement)
    await waitFor(() =>
      expect(bar).toHaveTextContent(m.timeline_draft_summary({ courses: 1, sessions: ahead('hfllm').length })),
    )
    await expect(canvasElement.querySelector('[data-before]')).not.toBeNull()
    await expect(panel(canvasElement).getByRole('heading', { name: 'Hugging Face: LLM Course' })).toBeVisible()
    await pause(50)
    await expect(args.onChangeAll).not.toHaveBeenCalled()
  },
}

/** Apply stores the draft in one go; Undo then steps back over every change it made. */
export const ApplyStoresTheDraft: Story = {
  play: async ({ args, canvasElement }) => {
    await select(canvasElement, LLM)
    await laterWeek(canvasElement)
    const apply = await applyButton(canvasElement)
    await waitFor(() => expect(apply).toBeEnabled())
    await userEvent.click(apply)
    await waitFor(() => expect(args.onChangeAll).toHaveBeenCalledTimes(1))
    await expect(args.onChangeAll).toHaveBeenCalledWith([
      { type: 'events.shift', calendars: ['hfllm'], from: today, days: 7 },
    ])
    await expect(await within(canvasElement).findByText(m.timeline_applied({ count: 1 }))).toBeVisible()
    await expect(draftBar(canvasElement)).toBeNull()
    await userEvent.click(within(canvasElement).getByRole('button', { name: m.undo() }))
    await waitFor(() => expect(args.onTravel).toHaveBeenCalledWith(0))
  },
}

/**
 * The planned finish is picked in the course panel like the deadline: the draft shows what the course would then
 * count its days to, and Apply stores it as one step that moves no session.
 */
export const PlannedFinishFromThePanel: Story = {
  play: async ({ args, canvasElement }) => {
    await select(canvasElement, LLM)
    const day = addDays(today, 120)
    await typeDateTime(dateTimeField(document.body, m.timeline_row_planned_finish()), day)
    await expect(
      await panel(canvasElement).findByText(fmtDay(parseLocal(`${day}T00:00`)), { exact: false }),
    ).toBeVisible()
    const apply = await applyButton(canvasElement)
    await waitFor(() => expect(apply).toBeEnabled())
    await userEvent.click(apply)
    await waitFor(() => expect(args.onChangeAll).toHaveBeenCalledTimes(1))
    await expect(args.onChangeAll).toHaveBeenCalledWith([{ type: 'calendar.finish', id: 'hfllm', day }])
  },
}

/**
 * A deadline is made an exam in the course panel: the draft shows the two dates, the exam as a square on the lane and
 * the day its material must end before as a tick; Apply stores it as one step.
 */
export const DeadlineMadeAnExam: Story = {
  play: async ({ args, canvasElement }) => {
    await select(canvasElement, CERTS)
    await userEvent.selectOptions(panel(canvasElement).getByLabelText(m.exam_kind_label()), 'exam')
    await expect(await panel(canvasElement).findByText(m.exam_material_row())).toBeVisible()
    await waitFor(() => expect(canvasElement.querySelector('[data-deadline][data-exam]')).not.toBeNull())
    await expect(canvasElement.querySelector('[data-material-by]')).not.toBeNull()
    const apply = await applyButton(canvasElement)
    await waitFor(() => expect(apply).toBeEnabled())
    await userEvent.click(apply)
    await waitFor(() => expect(args.onChangeAll).toHaveBeenCalledTimes(1))
    await expect(args.onChangeAll).toHaveBeenCalledWith([{ type: 'calendar.exam', id: 'certs', exam: {} }])
  },
}

/** Discard drops the draft: the plan is drawn as it is and nothing was stored. */
export const DiscardDropsTheDraft: Story = {
  play: async ({ args, canvasElement }) => {
    await select(canvasElement, LLM)
    await laterWeek(canvasElement)
    await userEvent.click(within(await findDraftBar(canvasElement)).getByRole('button', { name: m.timeline_discard() }))
    await waitFor(() => expect(draftBar(canvasElement)).toBeNull())
    await expect(canvasElement.querySelector('[data-before]')).toBeNull()
    await expect(args.onChangeAll).not.toHaveBeenCalled()
  },
}

const solver = heldSolver()

/** A new finish is worked out by the solver; until it answers the course says so and the draft cannot be applied. */
export const FinishByAsksTheSolver: Story = {
  args: { rebalance: solver.rebalance },
  play: async ({ args, canvasElement }) => {
    solver.reset()
    await select(canvasElement, CERTS)
    await userEvent.click(panel(canvasElement).getByRole('button', { name: m.timeline_finish_by_deadline() }))
    await waitFor(() => expect(solver.rebalance).toHaveBeenCalledTimes(1))
    await expect(solver.rebalance).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        calendar: 'certs',
        from: today,
        deadline: deadlineOf(plan, 'certs'),
        target: { mode: 'deadline' },
      }),
    )
    const apply = await applyButton(canvasElement)
    await expect(apply).toBeDisabled()
    await expect(panel(canvasElement).getByText(m.reschedule_working())).toBeVisible()
    const result = resultFor('certs', 1)
    solver.answer(0, result)
    await waitFor(() => expect(apply).toBeEnabled())
    await userEvent.click(apply)
    await waitFor(() => expect(args.onChangeAll).toHaveBeenCalledWith([rebalanceChange(result, 'certs')]))
  },
}

/** A re-balance that fails says why on the course and blocks Apply; resetting the course clears it. */
export const AFailedRebalanceBlocksApply: Story = {
  args: { rebalance: fn(async (_plan: Plan, _request: RebalanceRequest) => Promise.reject(new Error('No room'))) },
  play: async ({ canvasElement }) => {
    await select(canvasElement, CERTS)
    await userEvent.click(panel(canvasElement).getByRole('button', { name: m.timeline_finish_by_deadline() }))
    await expect(await panel(canvasElement).findByText(m.reschedule_failed({ reason: 'No room' }))).toBeVisible()
    await expect(await applyButton(canvasElement)).toBeDisabled()
    await userEvent.click(panel(canvasElement).getByRole('button', { name: m.timeline_reset_course() }))
    await waitFor(() => expect(draftBar(canvasElement)).toBeNull())
    await expect(panel(canvasElement).queryByText(m.reschedule_failed({ reason: 'No room' }))).toBeNull()
  },
}

const slow = heldSolver()

/** The last call the solver got for a finish on `day`: a date typed part by part asks for the dates on the way too */
const askedFor = (day: string) =>
  slow.rebalance.mock.calls.findLastIndex(([, request]) => request.deadline === addDays(day, 1))

/** An answer to a finish day that was changed since is dropped: the draft keeps the newer answer. */
export const StaleAnswerIsDropped: Story = {
  args: { rebalance: slow.rebalance },
  play: async ({ args, canvasElement }) => {
    slow.reset()
    await select(canvasElement, LLM)
    const finish = dateTimeField(document.body, m.reschedule_finish_by())
    const [older, newer] = [addDays(today, 40), addDays(today, 50)]
    await typeDateTime(finish, older)
    await waitFor(() => expect(askedFor(older)).toBeGreaterThanOrEqual(0))
    await typeDateTime(finish, newer)
    await waitFor(() => expect(askedFor(newer)).toBeGreaterThan(askedFor(older)))
    const answer = resultFor('hfllm', 2)
    slow.answer(askedFor(newer), answer)
    slow.answer(askedFor(older), resultFor('hfllm', 1))
    await pause(50)
    const apply = await applyButton(canvasElement)
    await waitFor(() => expect(apply).toBeEnabled())
    await userEvent.click(apply)
    await waitFor(() => expect(args.onChangeAll).toHaveBeenCalledTimes(1))
    await expect(args.onChangeAll).toHaveBeenCalledWith([rebalanceChange(answer, 'hfllm')])
  },
}

/**
 * Two courses in one draft are worked out in the order they were changed, each on the plan the one before leaves;
 * the review lists what the whole draft changes.
 */
export const TwoCoursesInOrder: Story = {
  play: async ({ args, canvasElement }) => {
    const deadline = addDays(deadlineOf(plan, 'certs') ?? today, 7)
    await select(canvasElement, CERTS)
    await typeDateTime(dateTimeField(document.body, m.reschedule_deadline()), deadline)
    await select(canvasElement, LLM)
    await laterWeek(canvasElement)
    const moved = deadlineChange(plan, 'certs', deadline)
    const expected: PlanChange[] = [
      ...(moved ? [moved] : []),
      { type: 'events.shift', calendars: ['hfllm'], from: today, days: 7 },
    ]
    const bar = await findDraftBar(canvasElement)
    await waitFor(() =>
      expect(bar).toHaveTextContent(m.timeline_draft_summary({ courses: 2, sessions: ahead('hfllm').length })),
    )
    await userEvent.click(within(bar).getByRole('button', { name: m.timeline_review() }))
    const review = await within(canvasElement.ownerDocument.body).findByRole('dialog')
    const { diff } = previewUpdate(plan, expected)
    // The dialog grows in: its content is visible once that is over.
    await waitFor(() =>
      expect(within(review).getByText(m.reschedule_list({ count: diff.changed.length }))).toBeVisible(),
    )
    await userEvent.click(within(review).getByRole('button', { name: m.reschedule_apply() }))
    await waitFor(() => expect(args.onChangeAll).toHaveBeenCalledTimes(1))
    await expect(args.onChangeAll).toHaveBeenCalledWith(expected)
  },
}

/** A re-balance that leaves sessions without room is a failure too: the course says why and Apply stays shut. */
export const AnUnplacedRebalanceBlocksApply: Story = {
  args: {
    rebalance: fn(async (_plan: Plan, request: RebalanceRequest) => {
      const result = resultFor(request.calendar, 1)
      return { ...result, report: { ...result.report, unplaced: 2 } }
    }),
  },
  play: async ({ canvasElement }) => {
    await select(canvasElement, CERTS)
    await userEvent.click(panel(canvasElement).getByRole('button', { name: m.timeline_finish_by_deadline() }))
    const reason = m.reschedule_unplaced({ count: 2 })
    await expect(await panel(canvasElement).findByText(m.reschedule_failed({ reason }))).toBeVisible()
    await expect(await applyButton(canvasElement)).toBeDisabled()
  },
}

const seen = fn(async (_plan: Plan, request: RebalanceRequest) => resultFor(request.calendar, 1))

/** The second course of a draft is re-balanced on the plan the first one's change leaves, not on the plan as it is. */
export const TheSecondCourseSeesTheFirst: Story = {
  args: { rebalance: seen },
  play: async ({ canvasElement }) => {
    seen.mockClear()
    const [first] = ahead('hfllm')
    await select(canvasElement, LLM)
    await laterWeek(canvasElement)
    await select(canvasElement, CERTS)
    await userEvent.click(panel(canvasElement).getByRole('button', { name: m.timeline_finish_by_deadline() }))
    await waitFor(() => expect(seen).toHaveBeenCalledTimes(1))
    const [base] = seen.mock.lastCall ?? []
    await expect(first && base?.events.find((e) => e.uid === first.uid)?.start).toBe(
      first && toLocalString(parseLocal(first.start) + 7 * DAY),
    )
  },
}

/** The week buttons stop where a drag would: no session moves into the past, and no further than one shift allows. */
export const WeekButtonsKeepTheirBounds: Story = {
  play: async ({ canvasElement }) => {
    const [first] = ahead('certs')
    await expect(first && parseLocal(first.start) - parseLocal(`${today}T00:00`)).toBeLessThan(7 * DAY)
    await select(canvasElement, CERTS)
    const earlier = panel(canvasElement).getByRole('button', { name: m.timeline_earlier_week() })
    const laterButton = panel(canvasElement).getByRole('button', { name: m.timeline_later_week() })
    await expect(earlier).toBeDisabled()
    await userEvent.click(laterButton)
    await expect(earlier).toBeEnabled()
    for (let week = 1; week < 52; week++) void fireEvent.click(laterButton)
    await waitFor(() => expect(laterButton).toBeDisabled())
    await expect(panel(canvasElement).getByText(/\+52/)).toBeVisible()
  },
}

/** The host is told when the page gets a draft and when it loses it, so it can hold its own navigation. */
export const TellsTheHostAboutTheDraft: Story = {
  args: { onDraftChange: fn() },
  play: async ({ args, canvasElement }) => {
    await select(canvasElement, LLM)
    await laterWeek(canvasElement)
    await waitFor(() => expect(args.onDraftChange).toHaveBeenLastCalledWith(true))
    await userEvent.click(within(await findDraftBar(canvasElement)).getByRole('button', { name: m.timeline_discard() }))
    await waitFor(() => expect(args.onDraftChange).toHaveBeenLastCalledWith(false))
  },
}

/** A navigation the host holds for the draft asks first: stay and keep the draft, or drop it and go. */
export const AsksBeforeTheHostLeaves: Story = {
  args: { leaving: { onStay: fn(), onLeave: fn() } },
  play: async ({ args, canvasElement }) => {
    const ask = await within(canvasElement.ownerDocument.body).findByRole('dialog')
    await waitFor(() => expect(within(ask).getByText(m.timeline_leave_title())).toBeVisible())
    await userEvent.click(within(ask).getByRole('button', { name: m.timeline_stay() }))
    await expect(args.leaving?.onStay).toHaveBeenCalledTimes(1)
    await userEvent.click(within(ask).getByRole('button', { name: m.timeline_leave() }))
    await expect(args.leaving?.onLeave).toHaveBeenCalledTimes(1)
  },
}

/** Whether the browser would ask before leaving the page. */
function leaveAsks() {
  const event = new Event('beforeunload', { cancelable: true })
  window.dispatchEvent(event)
  return event.defaultPrevented
}

/** Leaving the page with a draft asks first; without one it does not. */
export const LeavingWithADraftAsks: Story = {
  play: async ({ canvasElement }) => {
    await expect(leaveAsks()).toBe(false)
    await select(canvasElement, LLM)
    await laterWeek(canvasElement)
    await findDraftBar(canvasElement)
    await expect(leaveAsks()).toBe(true)
  },
}

/** A reader, not the owner: courses can be picked and read, not changed. */
export const ReadOnly: Story = {
  args: { view: viewOf(plan, 'reader') },
  play: async ({ canvasElement }) => {
    const region = within(await chart(canvasElement))
    await expect(region.queryAllByRole('slider')).toEqual([])
    await select(canvasElement, LLM)
    await expect(panel(canvasElement).getByRole('heading', { name: 'Hugging Face: LLM Course' })).toBeVisible()
    await expect(panel(canvasElement).queryByRole('button', { name: m.timeline_later_week() })).toBeNull()
  },
}

/**
 * A course over has its place on the page (LIFE-logbook, LIFE-fold): the finished one is written in the logbook with
 * the time it took against its estimate, a course set aside goes under a disclosure that is shut, and picking it up
 * puts it back on its lane.
 */
export const TheLogbookAndTheSetAside: Story = {
  args: {
    view: viewOf(
      {
        ...plan,
        events: plan.events.map((e) =>
          e.calendar === 'hfagents' && isSession(e)
            ? { ...e, done: true, actual: (parseLocal(e.end) - parseLocal(e.start)) / 60_000 + 15 }
            : e,
        ),
      },
      'owner',
    ),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const book = within(await canvas.findByRole('region', { name: m.logbook_title() }))
    await expect(book.getByText(/AI Agents/)).toBeVisible()
    await expect(book.queryByText(m.logbook_empty())).toBeNull()
    await expect(canvas.queryByText(m.aside_note())).toBeNull()

    await select(canvasElement, LLM)
    await userEvent.click(panel(canvasElement).getByRole('button', { name: m.aside_course() }))
    const folded = await canvas.findByText(m.aside_title({ count: 1 }))
    await expect(folded.closest('details')?.open).toBe(false)
    await userEvent.click(folded)
    await userEvent.click(
      canvas.getByRole('button', { name: m.aside_pick_up_for({ name: 'Hugging Face: LLM Course' }) }),
    )
    await waitFor(() => expect(canvas.queryByText(m.aside_title({ count: 1 }))).toBeNull())
    await expect(within(await chart(canvasElement)).getByRole('button', { name: LLM })).toBeVisible()
  },
}

/** With nothing ahead in any course the page says so instead of an empty chart. */
export const NoCourses: Story = {
  args: { view: viewOf({ ...plan, events: [] }, 'owner') },
  play: async ({ canvasElement }) => {
    await expect(await within(canvasElement).findByText(m.timeline_empty())).toBeVisible()
    await expect(within(canvasElement).queryByRole('region', { name: m.timeline() })).toBeNull()
  },
}

/**
 * On a phone the page never scrolls sideways: only the chart's own days do, and the panel follows it. Scrolled, the
 * chart passes under the app's bar that stays at the top.
 */
export const Phone: Story = {
  render: (args) => (
    <>
      <AppBar
        label="Sections"
        // Like the app's sections: a row that scrolls sideways and is wider than a phone.
        nav={['Plan', 'Timeline', 'Focus', 'Progress', 'Components', 'Settings', 'Library', 'Help'].map((name) => (
          <a key={name} href={`#${name}`} className="px-3 py-2 whitespace-nowrap">
            {name} section
          </a>
        ))}
      />
      <Host {...args} />
    </>
  ),
  globals: { viewport: { value: 'mobile2', isRotated: false } },
  play: async ({ canvasElement }) => {
    const root = canvasElement.ownerDocument.documentElement
    await expect(window.innerWidth).toBeLessThan(500)
    await expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth)
    await select(canvasElement, LLM)
    await laterWeek(canvasElement)
    await findDraftBar(canvasElement)
    await expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth)
    // Scrolled under the bar that stays at the top, the chart's own sticky column stays under it too.
    const region = await chart(canvasElement)
    window.scrollTo(0, region.getBoundingClientRect().top + window.scrollY + 120)
    const bar = within(canvasElement).getByRole('banner').getBoundingClientRect()
    const hit = canvasElement.ownerDocument.elementFromPoint(bar.left + 40, bar.top + bar.height / 2)
    await expect(within(canvasElement).getByRole('banner').contains(hit)).toBe(true)
    window.scrollTo(0, 0)
  },
}

// The browser's full screen as the story sees it; set up anew before each story that uses it.
let screen: ReturnType<typeof fakeFullscreen> | null = null
const withScreen = () => {
  screen = fakeFullscreen()
  return screen.restore
}

/**
 * The page has no header of its own: the app's bar names it and holds Expand and Full screen. It is as wide as the
 * app's other pages, so moving between them moves nothing, and says what it is to a screen reader.
 */
export const NoHeaderOfItsOwn: Story = {
  globals: { viewport: { value: 'desktop', isRotated: false } },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement)
    const region = await chart(canvasElement)
    await expect(page.queryByRole('banner')).toBeNull()
    await expect(page.getByRole('heading', { level: 1, name: m.nav_courses() })).toBeInTheDocument()
    await expect(page.queryByRole('button', { name: m.expand() })).toBeNull()
    await expect(page.queryByRole('button', { name: m.fullscreen() })).toBeNull()
    // 1240 px of page, 20 px of it padding, in the middle of the room the page has: the window less its scrollbar's.
    const room = canvasElement.clientWidth
    await expect(room).toBeGreaterThan(1240)
    await expect(region.getBoundingClientRect().left).toBe((room - 1200) / 2)
  },
}

/**
 * A course is picked on its lane: until then the chart has the whole width of the page and says so in a line under
 * its legend. The panel takes its column only when there is a course to show.
 */
export const ChartTakesTheWidthUntilACourseIsPicked: Story = {
  globals: { viewport: { value: 'desktop', isRotated: false } },
  play: async ({ canvasElement }) => {
    const region = await chart(canvasElement)
    const row = region.parentElement?.parentElement
    const width = row?.getBoundingClientRect().width ?? 0
    await expect(Math.abs(region.getBoundingClientRect().width - width)).toBeLessThanOrEqual(1)
    const legend = within(region).getByRole('list', { name: m.timeline_legend() })
    const sentence = within(region).getByText(m.timeline_pick())
    await expect(sentence).toBeVisible()
    await expect(legend.compareDocumentPosition(sentence) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    await expect(within(canvasElement).queryByRole('region', { name: m.timeline_course() })).toBeNull()

    await userEvent.click(within(region).getByRole('button', { name: LLM }))
    await waitFor(() => expect(region.getBoundingClientRect().width).toBeLessThanOrEqual(width - 340))
    await expect(within(canvasElement).queryByText(m.timeline_pick())).toBeNull()
    await expect(panel(canvasElement).getByRole('heading', { level: 2 })).toBeVisible()

    // Closing the panel gives the chart its width back.
    await userEvent.click(panel(canvasElement).getByRole('button', { name: m.close() }))
    await waitFor(() => expect(Math.abs(region.getBoundingClientRect().width - width)).toBeLessThanOrEqual(1))
    await expect(within(region).getByText(m.timeline_pick())).toBeVisible()
  },
}

/** The page starts with the plan's name and the line about it, as the other top pages do. */
export const ShowsThePlanHeading: Story = {
  play: async ({ canvasElement }) => {
    const page = within(canvasElement)
    await chart(canvasElement)
    await expect(page.getByRole('heading', { level: 2, name: plan.meta.title })).toBeVisible()
    await expect(page.getByText(planSummary(plan))).toBeVisible()
  },
}

/** The line counts what the plan shows: a calendar hidden from the list is not in it, as on the Plan page. */
export const SummaryLeavesHiddenCalendarsOut: Story = {
  args: { view: viewOf(hiddenCalendarPlan, 'owner') },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement)
    await chart(canvasElement)
    await expect(page.getByText(hiddenSummary)).toBeVisible()
  },
}

/**
 * Expand gives the timeline the whole window: the chart reaches the bottom of the window and the course panel shows
 * only while a course is picked, with a way to close it. Collapse, in the chart's own row, brings the page back.
 */
export const ExpandFillsTheWindow: Story = {
  play: async ({ args, canvasElement }) => {
    const page = within(canvasElement)
    await chart(canvasElement)
    await userEvent.keyboard('e')
    await expect(args.onExpandedChange).toHaveBeenCalledWith(true)
    const region = await chart(canvasElement)
    await waitFor(() => expect(window.innerHeight - region.getBoundingClientRect().bottom).toBeLessThan(40))
    await expect(page.queryByRole('region', { name: m.timeline_course() })).toBeNull()
    await select(canvasElement, LLM)
    const course = page.getByRole('region', { name: m.timeline_course() })
    await expect(course).toBeVisible()
    await userEvent.click(within(course).getByRole('button', { name: m.close() }))
    await waitFor(() => expect(page.queryByRole('region', { name: m.timeline_course() })).toBeNull())
    await userEvent.click(within(region).getByRole('button', { name: m.collapse() }))
    await expect(args.onExpandedChange).toHaveBeenLastCalledWith(false)
    await waitFor(() => expect(page.queryByRole('button', { name: m.collapse() })).toBeNull())
  },
}

/** Full screen lays the timeline out as Expand does, across the whole screen; leaving it brings the page back. */
export const FullScreen: Story = {
  beforeEach: withScreen,
  play: async ({ canvasElement }) => {
    const region = within(await chart(canvasElement))
    await userEvent.keyboard('{Shift>}F{/Shift}')
    await expect(screen?.calls.requests).toBe(1)
    await expect(region.queryByRole('button', { name: m.expand() })).toBeNull()
    await userEvent.click(await region.findByRole('button', { name: m.fullscreen_exit() }))
    await expect(screen?.calls.exits).toBe(1)
    await waitFor(() => expect(region.queryByRole('button', { name: m.fullscreen_exit() })).toBeNull())
  },
}

/** The planner's keys work here too: E expands, Shift + F fills the screen. */
export const ExpandAndFullScreenByKeys: Story = {
  beforeEach: withScreen,
  play: async ({ args, canvasElement }) => {
    await chart(canvasElement)
    await userEvent.keyboard('e')
    await expect(args.onExpandedChange).toHaveBeenCalledWith(true)
    await userEvent.keyboard('{Shift>}F{/Shift}')
    await expect(screen?.calls.requests).toBe(1)
  },
}

/** How the page works is a help mark in the chart's own row, shown with the other marks. */
export const HowItWorksIsAHelpMark: Story = {
  parameters: { help: true },
  play: async ({ canvasElement }) => {
    const region = within(await chart(canvasElement))
    await expect(region.getByRole('button', { name: m.help_timeline_title() })).toBeVisible()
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
    const collapse = within(await chart(canvasElement)).getByRole('button', { name: m.collapse() })
    await waitFor(async () =>
      expect(within(collapse).getByText(m.collapse()).getBoundingClientRect().width).toBeLessThanOrEqual(1),
    )
  },
}

const certsDeadline = deadlineOf(plan, 'certs') ?? ''
const certsMilestone = plan.events.find((e) => e.calendar === 'certs' && e.kind === 'milestone')?.uid ?? ''
const certsResume =
  plan.events
    .filter((e) => e.calendar === 'certs' && isSession(e) && !e.done)
    .map((e) => e.start.slice(0, 10))
    .toSorted()
    .at(0) ?? today
/** The shift a move of the certs course by a week is stored as, the missed sessions with the rest */
const certsWeekLater = {
  type: 'events.shift',
  calendars: ['certs'],
  from: certsResume < today ? certsResume : today,
  days: 7,
}

async function applyDraft(canvas: HTMLElement) {
  const apply = await applyButton(canvas)
  await waitFor(() => expect(apply).toBeEnabled())
  await userEvent.click(apply)
}

/** A course moved a week takes its deadline along: the panel shows the day it goes to, and one shift stores both. */
export const MoveTakesTheDeadline: Story = {
  play: async ({ args, canvasElement }) => {
    await select(canvasElement, CERTS)
    await laterWeek(canvasElement)
    const moved = fmtDay(parseLocal(`${addDays(certsDeadline, 7)}T00:00`))
    await waitFor(() => expect(panel(canvasElement).getByText(moved)).toBeVisible())
    await expect(panel(canvasElement).getByRole('checkbox', { name: m.timeline_deadline_moves() })).toBeChecked()
    await applyDraft(canvasElement)
    await waitFor(() => expect(args.onChangeAll).toHaveBeenCalledWith([{ ...certsWeekLater, deadlines: true }]))
  },
}

/** With "The deadline moves too" off the sessions move and the deadline stays where it is. */
export const DeadlineStays: Story = {
  play: async ({ args, canvasElement }) => {
    await select(canvasElement, CERTS)
    await laterWeek(canvasElement)
    await userEvent.click(panel(canvasElement).getByRole('checkbox', { name: m.timeline_deadline_moves() }))
    await applyDraft(canvasElement)
    await waitFor(() => expect(args.onChangeAll).toHaveBeenCalledWith([certsWeekLater]))
  },
}

/** Remove deadline takes the course's deadline off, as a draft like any other change. */
export const RemoveDeadline: Story = {
  play: async ({ args, canvasElement }) => {
    await select(canvasElement, CERTS)
    await userEvent.click(panel(canvasElement).getByRole('button', { name: m.timeline_remove_deadline() }))
    await waitFor(() => expect(dateTimeField(document.body, m.reschedule_deadline())).toHaveAttribute('data-value', ''))
    await applyDraft(canvasElement)
    await waitFor(() => expect(args.onChangeAll).toHaveBeenCalledWith([{ type: 'event.remove', uid: certsMilestone }]))
  },
}

/** Start on a day moves the course by whole weeks into the week of that day. */
export const StartOnADay: Story = {
  play: async ({ args, canvasElement }) => {
    await select(canvasElement, LLM)
    const field = dateTimeField(document.body, m.timeline_start_on())
    const resume = ahead('hfllm').at(0)?.start.slice(0, 10) ?? today
    await expect(field).toHaveAttribute('data-value', resume)
    await typeDateTime(field, addDays(resume, 21))
    await waitFor(() => expect(field).toHaveAttribute('data-value', addDays(resume, 21)))
    await applyDraft(canvasElement)
    await waitFor(() =>
      expect(args.onChangeAll).toHaveBeenCalledWith([
        { type: 'events.shift', calendars: ['hfllm'], from: today, days: 21 },
      ]),
    )
  },
}

const lag = Math.round((parseLocal(certsResume) - parseLocal(addDays(today, -10))) / DAY)
/** The certs course ten days behind: what is not done starts ten days before today */
const behindPlan: Plan = {
  ...plan,
  events: plan.events.map((e) =>
    e.calendar === 'certs' && isSession(e) && !e.done
      ? {
          ...e,
          start: toLocalString(parseLocal(e.start) - lag * DAY),
          end: toLocalString(parseLocal(e.end) - lag * DAY),
        }
      : e,
  ),
}

/**
 * A course ten days behind cannot move by one week, which would leave missed sessions in the past: "A week later"
 * takes it the two weeks that bring them all ahead, and "A week earlier" then puts it back.
 */
export const WeekButtonsOfACourseBehind: Story = {
  args: { view: viewOf(behindPlan, 'owner') },
  play: async ({ args, canvasElement }) => {
    await select(canvasElement, CERTS)
    const earlier = panel(canvasElement).getByRole('button', { name: m.timeline_earlier_week() })
    await expect(earlier).toBeDisabled()
    await laterWeek(canvasElement)
    await waitFor(() => expect(earlier).toBeEnabled())
    await userEvent.click(earlier)
    await waitFor(() => expect(draftBar(canvasElement)).toBeNull())
    await laterWeek(canvasElement)
    await applyDraft(canvasElement)
    await waitFor(() =>
      expect(args.onChangeAll).toHaveBeenCalledWith([
        { type: 'events.shift', calendars: ['certs'], from: addDays(today, -10), days: 14, deadlines: true },
      ]),
    )
  },
}

const llmDays = ahead('hfllm').map((e) => e.start.slice(0, 10))
const llmResume = llmDays.at(0) ?? today
const llmLast = llmDays.at(-1) ?? today
const startSlider = async (canvas: HTMLElement) =>
  within(await chart(canvas)).getByRole('slider', { name: m.timeline_start({ name: 'Hugging Face: LLM Course' }) })

/** The start dragged three days later keeps the finish: the solver lays the course out from the new start to its old last day. */
export const StartHandleKeepsTheFinish: Story = {
  play: async ({ args, canvasElement }) => {
    const start = await startSlider(canvasElement)
    start.focus()
    await userEvent.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}{Enter}')
    await waitFor(() =>
      expect(args.rebalance).toHaveBeenLastCalledWith(
        expect.anything(),
        expect.objectContaining({ calendar: 'hfllm', from: addDays(llmResume, 3), deadline: addDays(llmLast, 1) }),
      ),
    )
    await applyDraft(canvasElement)
    await waitFor(() => expect(args.onChangeAll).toHaveBeenCalledTimes(1))
    await expect(args.onChangeAll).toHaveBeenCalledWith([
      { type: 'events.shift', calendars: ['hfllm'], from: today, days: 3 },
      expect.objectContaining({ type: 'events.move' }),
    ])
  },
}

/** With a finish-by day set, Start on takes the very day: the course runs from one to the other. */
export const StartAndFinishTogether: Story = {
  play: async ({ args, canvasElement }) => {
    await select(canvasElement, LLM)
    await typeDateTime(dateTimeField(document.body, m.reschedule_finish_by()), addDays(llmLast, 7))
    await typeDateTime(dateTimeField(document.body, m.timeline_start_on()), addDays(llmResume, 10))
    await waitFor(() =>
      expect(args.rebalance).toHaveBeenLastCalledWith(
        expect.anything(),
        expect.objectContaining({ from: addDays(llmResume, 10), deadline: addDays(llmLast, 8) }),
      ),
    )
    await applyDraft(canvasElement)
    await waitFor(() => expect(args.onChangeAll).toHaveBeenCalledTimes(1))
    await expect(args.onChangeAll).toHaveBeenCalledWith([
      { type: 'events.shift', calendars: ['hfllm'], from: today, days: 10 },
      expect.objectContaining({ type: 'events.move' }),
    ])
  },
}

/**
 * "Finish by the deadline" aims at the deadline the plan has, also after a move has carried it along in the draft:
 * with a finish asked for, the deadline stays where it is.
 */
export const FinishByTheDeadlineAfterAMove: Story = {
  play: async ({ args, canvasElement }) => {
    await select(canvasElement, CERTS)
    await laterWeek(canvasElement)
    await userEvent.click(panel(canvasElement).getByRole('button', { name: m.timeline_finish_by_deadline() }))
    await waitFor(() =>
      expect(args.rebalance).toHaveBeenLastCalledWith(
        expect.anything(),
        expect.objectContaining({ calendar: 'certs', deadline: certsDeadline }),
      ),
    )
  },
}

/** The weekly load under the axis follows the draft: a moved course takes its hours to other weeks. */
export const LoadFollowsTheDraft: Story = {
  play: async ({ canvasElement }) => {
    const row = within(await chart(canvasElement)).getByRole('group', { name: m.timeline_load() })
    await waitFor(() => expect(row.querySelectorAll('[data-week]').length).toBeGreaterThan(0))
    await expect(row.querySelectorAll('[data-was]').length).toBe(0)
    await select(canvasElement, CERTS)
    await laterWeek(canvasElement)
    await waitFor(() => expect(row.querySelectorAll('[data-was]').length).toBeGreaterThan(0))
  },
}

/** No lane, mark or legend paints a calendar's stored colour as it is, in the theme in use. */
export const NoMarkPaintsTheStoredColour: Story = {
  render: (args) => {
    const color = changedInThisTheme()
    const recoloured = { ...args.view.plan, calendars: args.view.plan.calendars.map((c) => ({ ...c, color })) }
    return <Host {...args} view={{ ...args.view, plan: recoloured }} />
  },
  play: async ({ canvasElement }) => {
    await chart(canvasElement)
    await expect(paintingStored(canvasElement, changedInThisTheme())).toEqual([])
  },
}

/** On the timeline too, every element painted red is a mark of now, late or missed (`data-red`). */
export const RedOnlyForNowLateAndMissed: Story = {
  play: async ({ canvasElement }) => {
    await chart(canvasElement)
    const strays = elementsPainting(canvasElement, ['var(--today)', 'var(--today-ink)']).filter(
      // An error or a warning is late's: it says something must be done.
      (el) => !el.closest('[data-red="now"], [data-red="late"], [data-red="missed"], [role="alert"]'),
    )
    await expect(strays.map(describeElement)).toEqual([])
  },
}

/** The page ends at its last card: room for the bar over it is kept only while a draft has one (SEC-courses-end). */
export const EndsAtItsLastCard: Story = {
  globals: { viewport: { value: 'laptop1440', isRotated: false } },
  play: async ({ canvasElement }) => {
    const queue = await within(canvasElement).findByRole('region', { name: m.queue_title() })
    const life = canvasElement.querySelector('[data-course-life]')
    const page = within(canvasElement).getByRole('heading', { level: 1 }).parentElement
    if (!life || !page) throw new Error('No cards')
    const last = Math.max(life.getBoundingClientRect().bottom, queue.parentElement?.getBoundingClientRect().bottom ?? 0)
    await expect(page.getBoundingClientRect().bottom - last).toBeLessThanOrEqual(20)
    await select(canvasElement, LLM)
    await laterWeek(canvasElement)
    await findDraftBar(canvasElement)
    await expect(getComputedStyle(page).paddingBottom).toBe('128px')
  },
}

/**
 * Under the timeline: how many sessions each course with a deadline can still lose, and which course goes first. The
 * courses are added and set up from here too, until a draft stands over the plan.
 */
export const TheCoursesAreSetUpHere: Story = {
  play: async ({ canvasElement, args }) => {
    const page = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)
    const room = await page.findByRole('region', { name: m.cushion_title() })
    await expect(within(room).getByText(/Gemini Certs/)).toBeVisible()
    const queue = within(page.getByRole('region', { name: m.queue_title() }))
    const [down] = queue.getAllByRole('button', { name: /↓|ниже|down|abajo/i })
    if (!down) throw new Error('The queue has no button')
    await userEvent.click(down)
    await waitFor(() =>
      expect(args.onChangeAll).toHaveBeenLastCalledWith([expect.objectContaining({ type: 'queue.order' })]),
    )
    await userEvent.click(page.getByRole('button', { name: m.courses_manage() }))
    // A dialog grows in: it is visible once that is over.
    await waitFor(() => expect(body.getByRole('dialog', { name: m.calendars() })).toBeVisible())
    const [close] = within(body.getByRole('dialog', { name: m.calendars() })).getAllByRole('button', {
      name: m.close(),
    })
    if (!close) throw new Error('The dialog has no way out')
    await userEvent.click(close)
    await waitFor(() => expect(body.queryByRole('dialog', { name: m.calendars() })).toBeNull())
    await userEvent.click(page.getByRole('button', { name: m.new_course() }))
    await waitFor(() => expect(body.getByRole('dialog', { name: m.new_course() })).toBeVisible())
  },
}

const bars = (canvas: HTMLElement) =>
  [...canvas.querySelectorAll<HTMLElement>('[data-bar]')].map((bar) => bar.style.left).join()

/**
 * Replay scrubs the plan back through its steps: each point draws the courses as they stood then, nothing is undone
 * by looking, and leaving returns to the plan as it is (HIS-replay-reads).
 */
export const ReplayScrubsThePlanBack: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    for (let step = 0; step < 2; step += 1) {
      await select(canvasElement, LLM)
      await laterWeek(canvasElement)
      const apply = await applyButton(canvasElement)
      await waitFor(() => expect(apply).toBeEnabled())
      await userEvent.click(apply)
      await waitFor(() => expect(draftBar(canvasElement)).toBeNull())
    }
    const present = bars(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: m.replay_open() }))
    const slider = await canvas.findByRole('slider', { name: m.replay_slider() })
    await expect(slider).toHaveAttribute('max', '2')
    await fireEvent.change(slider, { target: { value: '0' } })
    await expect(await canvas.findByText(m.replay_point({ point: 0, count: 2 }), { exact: false })).toBeVisible()
    await waitFor(() => expect(bars(canvasElement)).not.toBe(present))
    await fireEvent.change(slider, { target: { value: '2' } })
    await waitFor(() => expect(bars(canvasElement)).toBe(present))
    await expect(args.onTravel).not.toHaveBeenCalled()
    await userEvent.click(canvas.getByRole('button', { name: m.replay_back() }))
    await expect(canvas.queryByRole('slider', { name: m.replay_slider() })).toBeNull()
    await expect(bars(canvasElement)).toBe(present)
  },
}

/** A history of fewer than two changes says so in one line, with no slider. */
export const ReplayOfAShortHistory: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(await canvas.findByRole('button', { name: m.replay_open() }))
    await expect(await canvas.findByText(m.replay_short())).toBeVisible()
    await expect(canvas.queryByRole('slider')).toBeNull()
  },
}

/** A press of the add list puts a lever of that kind in the panel: its default, one line of its own controls. */
async function addLever(region: HTMLElement, kind: WhatIfLever['kind']) {
  await userEvent.selectOptions(within(region).getByRole('combobox', { name: m.whatif_add() }), kind)
}

/**
 * What if reads every course's finish now and if the levers were kept, on a press of Show and never while typing; Leave
 * stores nothing, and Keep stores the whole as one step that one Undo takes back (WIF-dates, WIF-cost, WIF-leave,
 * WIF-keep, WIF-chart).
 */
export const WhatIfShowsDatesThenKeepsOneStep: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    const stored = bars(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: m.whatif_open() }))
    const region = await canvas.findByRole('region', { name: m.whatif_title() })
    const what = within(region)
    // The panel opens with one lever; a second is added from the list, and nothing is worked out yet.
    await addLever(region, 'off')
    await expect(within(what.getByRole('list', { name: m.whatif_levers() })).getAllByRole('listitem')).toHaveLength(2)
    // The levers wait in this tab's session storage, and only there (WIF-session).
    await expect(sessionStorage.getItem('learning-curve:what-if')).toContain('"off"')
    await expect(what.queryByRole('table')).toBeNull()
    await expect(args.whatIf?.explore).not.toHaveBeenCalled()

    await userEvent.click(what.getByRole('button', { name: m.whatif_show() }))
    const table = await what.findByRole('table', { name: m.whatif_table() })
    const rows = within(table).getAllByRole('row').slice(1)
    await expect(rows.length).toBeGreaterThan(0)
    // Some course ends later, and the days between are told in words.
    await expect(table).toHaveTextContent(/\d/)
    await expect(what.getByRole('button', { name: m.whatif_keep() })).toBeEnabled()
    // The chart draws the scenario's plan, and the switch flips it back to the plan as it is, on the same scale.
    const then = bars(canvasElement)
    await userEvent.click(what.getByRole('button', { name: m.whatif_flip_now() }))
    await waitFor(() => expect(bars(canvasElement)).not.toBe(then))
    await userEvent.click(what.getByRole('button', { name: m.whatif_flip_then() }))
    await waitFor(() => expect(bars(canvasElement)).toBe(then))

    // Editing a lever marks the table old and holds Keep until the next press of Show.
    const hours = what.getByRole('spinbutton', { name: m.whatif_hours() })
    await userEvent.clear(hours)
    await userEvent.type(hours, '6')
    await expect(await what.findByText(m.whatif_old())).toBeVisible()
    await expect(what.getByRole('button', { name: m.whatif_keep() })).toBeDisabled()

    // Leave stores nothing and brings the page back as it was.
    await userEvent.click(what.getByRole('button', { name: m.whatif_leave() }))
    await expect(canvas.queryByRole('region', { name: m.whatif_title() })).toBeNull()
    await expect(sessionStorage.getItem('learning-curve:what-if')).toBeNull()
    await expect(args.onChangeAll).not.toHaveBeenCalled()
    await expect(args.whatIf?.keep).not.toHaveBeenCalled()
    await expect(bars(canvasElement)).toBe(stored)

    // Open again, show, keep: one step, named, and one Undo takes it back.
    await userEvent.click(canvas.getByRole('button', { name: m.whatif_open() }))
    const again = within(await canvas.findByRole('region', { name: m.whatif_title() }))
    // A budget is one number: once there is an hours lever, the list does not offer another, and says what it is read against.
    await expect(again.getByRole('option', { name: m.whatif_hours() })).toBeDisabled()
    await expect(
      again.getByText(asRead(m.whatif_hours_now({ hours: fmtHours(plan.meta.weeklyBudgetHours) }))),
    ).toBeVisible()
    await userEvent.click(again.getByRole('button', { name: m.whatif_show() }))
    await again.findByRole('table', { name: m.whatif_table() })
    await userEvent.click(again.getByRole('button', { name: m.whatif_keep() }))
    await waitFor(() => expect(args.whatIf?.keep).toHaveBeenCalledTimes(1))
    await expect(args.whatIf?.keep).toHaveBeenCalledWith(
      [expect.objectContaining({ kind: 'hours' })],
      expect.stringContaining(m.whatif_name({ changes: '' })),
      expect.any(String),
    )
    await expect(canvas.queryByRole('region', { name: m.whatif_title() })).toBeNull()
    await userEvent.click(await canvas.findByRole('button', { name: m.undo() }))
    await waitFor(() => expect(args.onTravel).toHaveBeenCalledWith(0))
  },
}

/** With quiet mode on the table keeps the finish dates and the days between, and has no column about dates or chances. */
export const WhatIfInQuietModeShowsDatesOnly: Story = {
  args: { view: viewOf({ ...plan, meta: { ...plan.meta, quiet: true } }, 'owner') },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: m.whatif_open() }))
    const region = await canvas.findByRole('region', { name: m.whatif_title() })
    const what = within(region)
    await userEvent.click(what.getByRole('button', { name: m.whatif_show() }))
    const table = await what.findByRole('table', { name: m.whatif_table() })
    await expect(within(table).getByRole('columnheader', { name: m.whatif_col_shift() })).toBeVisible()
    await expect(within(table).queryByRole('columnheader', { name: m.whatif_col_date() })).toBeNull()
    await expect(within(table).queryByRole('columnheader', { name: m.whatif_col_chance() })).toBeNull()
  },
}

/** Levers a link hands over (the forecast's advice) open the panel and are worked out at once; a lever kept in the tab comes back after a reload (WIF-advice, WIF-session). */
export const WhatIfOpensFromAHandOver: Story = {
  args: { whatIfHandOver: { kind: 'aside', calendar: 'hfllm' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const region = await canvas.findByRole('region', { name: m.whatif_title() })
    const what = within(region)
    await expect(what.getByRole('combobox', { name: m.whatif_course() })).toHaveValue('hfllm')
    const table = await what.findByRole('table', { name: m.whatif_table() })
    await expect(within(table).getByText(m.whatif_aside_row())).toBeVisible()
  },
}

/** A link sets two options side by side; swapped, the other is the one Apply stores, and dropped, one table stays (WIF-compare). */
export const WhatIfComparesTwoOptions: Story = {
  globals: { viewport: { value: 'phone375', isRotated: false } },
  args: {
    whatIfHandOver: { kind: 'queue' },
    whatIfAgainst: { kind: 'aside', calendar: 'hfllm' },
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    const what = within(await canvas.findByRole('region', { name: m.whatif_title() }))
    const table = await what.findByRole('table', { name: m.whatif_compare_table() })
    await expect(within(table).getAllByRole('columnheader')).toHaveLength(4)
    // Both options are on a phone's screen at once.
    await expect(table.getBoundingClientRect().right).toBeLessThanOrEqual(window.innerWidth)
    await expect(table.scrollWidth).toBeLessThanOrEqual(table.clientWidth)
    await expect(within(table).getAllByRole('columnheader').at(3)).toHaveTextContent(m.whatif_name_queue())
    await userEvent.click(what.getByRole('button', { name: m.whatif_compare_swap() }))
    await expect(within(table).getAllByRole('columnheader').at(2)).toHaveTextContent(m.whatif_name_queue())
    await userEvent.click(what.getByRole('button', { name: m.whatif_keep() }))
    await waitFor(() =>
      expect(args.whatIf?.keep).toHaveBeenCalledWith(
        [{ kind: 'aside', calendar: 'hfllm' }],
        expect.any(String),
        expect.any(String),
      ),
    )
  },
}
