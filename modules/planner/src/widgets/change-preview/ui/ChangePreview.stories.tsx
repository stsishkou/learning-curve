import { m } from '@lc/i18n/messages'
import { DAY, HOUR, isSession, parseLocal, toLocalString, ymd, type PlanEvent } from '@lc/plan-domain'
import { fixtureNow, fixturePlan, fixtureWeek } from '@lc/plan-domain/fixtures'
import { previewUpdate } from '@lc/plan-domain/protocol'
import type { RebalanceReport } from '@lc/plan-domain/rebalance'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'

import { slotText, weekRows, type ChangePrice } from '../../../shared/ui'
import { ChangePreview } from './ChangePreview'

// Every open session of one course from the fixed now on, two days later: some stay in their week, some leave it.
const open = fixturePlan.events.filter(
  (e) => isSession(e) && !e.done && parseLocal(e.start) >= fixtureNow && !e.rrule && e.kind !== 'review',
)
const calendar = open[0]?.calendar ?? ''
const moving = open.filter((e) => e.calendar === calendar).slice(0, 14)
const preview = previewUpdate(fixturePlan, [
  {
    type: 'events.move',
    reason: 'rebalance',
    calendar,
    moves: moving.map((e) => ({
      uid: e.uid,
      start: toLocalString(parseLocal(e.start) + 2 * DAY),
      end: toLocalString(parseLocal(e.end) + 2 * DAY),
    })),
  },
])
const [first, second] = moving
const week = (n: number) => ymd(fixtureWeek + n * 7 * DAY)
const report: RebalanceReport = {
  finish: ymd(parseLocal(moving.at(-1)?.start ?? '') + 2 * DAY),
  finishBefore: moving.at(-1)?.start.slice(0, 10) ?? null,
  deadline: null,
  peakWeek: 12,
  peakWeekBefore: 12,
  peakDay: 2,
  overWeeks: [],
  moved: moving.length,
  late: 0,
  lateBefore: 0,
  unplaced: 0,
  provenBest: true,
  reasons: [],
  causes: Object.fromEntries(moving.map((e) => [e.uid, e === first ? ('day-off' as const) : ('pace' as const)])),
  weeks: [
    { week: week(0), left: 6, free: 9, used: 6 },
    { week: week(1), left: 12, free: 15, used: 5 },
    { week: week(2), left: 0, free: 15, used: 0 },
    { week: week(3), left: 12, free: 15, used: 4 },
  ],
}
const price: ChangePrice = {
  courses: [
    {
      calendar,
      moved: moving.length,
      finish: report.finish,
      finishBefore: report.finishBefore,
      deadline: null,
      late: 0,
      lateBefore: 0,
    },
  ],
  reasons: [],
  causes: report.causes,
  reports: [report],
}
const count = preview.diff.changed.length + preview.diff.added.length + preview.diff.removed.length

const meta = {
  title: 'Planner/Widgets/ChangePreview',
  component: ChangePreview,
  args: {
    before: fixturePlan,
    preview,
    price,
    current: week(0),
    lit: null,
    onLight: fn(),
    onChooseRow: fn(),
    onChooseWeek: fn(),
    storing: false,
    error: null,
    onEdit: fn(),
    onDiscard: fn(),
    onApply: fn(),
    variant: 'panel',
  },
  argTypes: { before: { control: false }, preview: { control: false }, price: { control: false } },
  decorators: [
    (Story) => (
      <div className="h-[720px] w-[300px]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ChangePreview>

export default meta
type Story = StoryObj<typeof meta>

/**
 * The panel lists every event the change moves under its week, with no cap; a cause other than pace stands under its
 * row and pace is said once. Each week of the change has its hours against its budget and its room, and a full week
 * the change skipped says the budget binds it. Its buttons wrap inside it.
 */
export const EveryMoveUnderItsWeek: Story = {
  play: async ({ canvasElement, args }) => {
    const panel = within(canvasElement)
    await expect(canvasElement.querySelectorAll('[data-change-row]')).toHaveLength(count)
    await expect(panel.getByText(m.reschedule_cause_day_off())).toBeVisible()
    await expect(panel.getByText(m.preview_pace())).toBeVisible()
    // The head keeps the week on screen between its steppers; the list under it has every week with what binds it.
    await expect(canvasElement.querySelector('[data-preview-head] [data-weeks="stepper"]')).not.toBeNull()
    const full = canvasElement.querySelector(`[data-preview-list] [data-week="${week(2)}"] [data-binding]`)
    await expect(full).toHaveTextContent(m.preview_bound_budget())
    await expect(canvasElement.querySelector(`[data-preview-list] [data-week="${week(0)}"]`)).toHaveAttribute(
      'aria-current',
      'date',
    )
    await expect(panel.getByRole('heading', { name: m.preview_title() })).toHaveFocus()
    // The three buttons stay inside the panel in the side column's width: they wrap rather than stick out.
    const edge = canvasElement.querySelector('[data-preview="panel"]')?.getBoundingClientRect().right ?? 0
    for (const name of [m.preview_edit(), m.timeline_discard(), m.reschedule_apply()])
      await expect(panel.getByRole('button', { name }).getBoundingClientRect().right).toBeLessThanOrEqual(edge)
    await userEvent.click(panel.getByRole('button', { name: m.reschedule_apply() }))
    await expect(args.onApply).toHaveBeenCalled()
  },
}

/** Pointing at a row lights it on the grid; choosing it turns the calendar to it; choosing a week turns to that week. */
export const ARowLightsAndTurnsTheCalendar: Story = {
  play: async ({ canvasElement, args }) => {
    if (!second) throw new Error('the fixture has too few sessions')
    const row = canvasElement.querySelector<HTMLElement>(`button[data-change-row="${second.uid}"]`)
    if (!row) throw new Error('no row')
    await userEvent.hover(row)
    await expect(args.onLight).toHaveBeenLastCalledWith(second.uid)
    await userEvent.click(row)
    await expect(args.onChooseRow).toHaveBeenCalledWith(expect.objectContaining({ uid: second.uid }))
    const next = canvasElement.querySelector<HTMLElement>(`button[data-week="${week(1)}"]`)
    if (!next) throw new Error('no week')
    await userEvent.click(next)
    await expect(args.onChooseWeek).toHaveBeenCalledWith(week(1))
  },
}

/**
 * A moved row reads its old slot and its new one apart at a glance: the old one quiet, the new one in ink; a move on the
 * same day names the day once.
 */
export const OldAndNewReadApart: Story = {
  args: {
    preview: previewUpdate(fixturePlan, [
      {
        type: 'events.move',
        reason: 'rebalance',
        calendar,
        moves: [first, second]
          .filter((e) => e !== undefined)
          .map((e, i) => ({
            uid: e.uid,
            start: toLocalString(parseLocal(e.start) + (i === 0 ? 2 * HOUR : 2 * DAY)),
            end: toLocalString(parseLocal(e.end) + (i === 0 ? 2 * HOUR : 2 * DAY)),
          })),
      },
    ]),
  },
  play: async ({ canvasElement }) => {
    if (!first || !second) throw new Error('the fixture has too few sessions')
    const row = canvasElement.querySelector<HTMLElement>(`[data-change-row="${second.uid}"]`)
    const was = row?.querySelector<HTMLElement>('[data-was]')
    const now = row?.querySelector<HTMLElement>('[data-now]')
    if (!was || !now) throw new Error('no old and new slot')
    await expect(was).toHaveTextContent(slotText(second))
    // Each slot wraps whole: a day is never parted from its hours.
    for (const part of canvasElement.querySelectorAll('[data-was], [data-now]'))
      await expect(part.getClientRects()).toHaveLength(1)
    await expect(getComputedStyle(was).color).not.toBe(getComputedStyle(now).color)
    await expect(Number(getComputedStyle(now).fontWeight)).toBeGreaterThan(Number(getComputedStyle(was).fontWeight))
    const sameDay = canvasElement.querySelector<HTMLElement>(`[data-change-row="${first.uid}"] [data-now]`)
    await expect(sameDay?.textContent).toMatch(/^\d{2}:\d{2}–\d{2}:\d{2}$/)
  },
}

/** The session lit on the grid marks its row. */
export const LitFromTheGrid: Story = {
  args: { lit: second?.uid ?? null },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector(`[data-change-row="${second?.uid ?? ''}"]`)).toHaveAttribute('data-lit')
  },
}

/** While it is stored Apply waits; a failed store says why and leaves everything as it was. */
export const StoringAndFailed: Story = {
  args: { storing: true, error: 'offline' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: m.preview_storing() })).toBeDisabled()
    await expect(canvas.getByRole('alert')).toHaveTextContent(m.proposal_failed({ reason: 'offline' }))
  },
}

/** A move has no price: the panel counts the events and still lists them all. */
export const AMoveWithoutPrice: StoryObj<typeof ChangePreview> = {
  args: { price: null, onEdit: undefined },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText(m.preview_moves({ count }))).toBeVisible()
    await expect(canvas.queryByRole('button', { name: m.preview_edit() })).toBeNull()
    await expect(canvasElement.querySelector('[data-binding]')).toBeNull()
  },
}

/**
 * On a phone the preview is a sheet at the bottom: the price, a stepper over the weeks of the change and the buttons;
 * the list opens inside it, and nothing scrolls sideways at 375 px.
 */
export const OnAPhone: Story = {
  args: { variant: 'sheet' },
  globals: { viewport: { value: 'mobile2', isRotated: false } },
  decorators: [(Story) => <Story />],
  play: async ({ canvasElement, args }) => {
    const sheet = canvasElement.ownerDocument.querySelector<HTMLElement>('[data-preview="sheet"]')
    if (!sheet) throw new Error('no sheet')
    const inside = within(sheet)
    await expect(sheet.querySelectorAll('[data-change-row]')).toHaveLength(0)
    // The week on screen says its room or what bound it, as a row of the list does.
    await expect(sheet.querySelector('[data-weeks="stepper"] [data-room]')).not.toBeNull()
    await userEvent.click(inside.getByRole('button', { name: m.reschedule_list({ count }) }))
    await expect(sheet.querySelectorAll('[data-change-row]')).toHaveLength(count)
    await expect(sheet.scrollWidth).toBeLessThanOrEqual(sheet.clientWidth)
    // Open, the list keeps the sheet to 60 % of the screen: the calendar stays in sight above it.
    await expect(sheet.getBoundingClientRect().height).toBeLessThanOrEqual(window.innerHeight * 0.6 + 1)
    await userEvent.click(inside.getByRole('button', { name: m.preview_week_next() }))
    await expect(args.onChooseWeek).toHaveBeenCalledWith(week(1))
  },
}

/**
 * Each week says in words what leaves it, arrives and moves inside it, leaving out a count of none, and what used its
 * room up.
 */
export const EachWeekInWords: Story = {
  play: async ({ canvasElement }) => {
    const [shown] = weekRows(fixturePlan, preview.after, preview.diff, price)
    if (!shown) throw new Error('no week')
    const row = canvasElement.querySelector<HTMLElement>(`[data-week="${shown.week}"]`)
    if (!row) throw new Error('no row')
    const words = [
      shown.out > 0 ? m.preview_week_out({ count: shown.out }) : null,
      shown.in > 0 ? m.preview_week_in({ count: shown.in }) : null,
      shown.within > 0 ? m.preview_week_within({ count: shown.within }) : null,
    ].filter((word) => word !== null)
    await expect(words.length).toBeGreaterThan(0)
    for (const word of words) await expect(row).toHaveTextContent(word)
    await expect(canvasElement.querySelector(`[data-week="${week(2)}"] [data-binding]`)).toHaveTextContent(
      m.preview_bound_budget(),
    )
    // In the side column's width the week and its hours each keep to one line, the words under them.
    for (const part of canvasElement.querySelectorAll(
      '[data-weeks="list"] [data-week-name], [data-weeks="list"] [data-hours]',
    ))
      await expect(part.getClientRects()).toHaveLength(1)
    await expect(canvasElement.querySelectorAll('[data-weeks="list"] [data-week-name]').length).toBeGreaterThan(0)
  },
}

const sameFinish: RebalanceReport = {
  ...report,
  finish: report.finishBefore,
  causes: Object.fromEntries(moving.map((e) => [e.uid, 'pace' as const])),
}

/**
 * A re-balance that gains nothing says so, as its form did, instead of the line about pace; a course it moves nothing
 * of is left out.
 */
export const AReBalanceThatGainsNothing: Story = {
  args: {
    price: {
      ...price,
      courses: [
        {
          calendar,
          moved: moving.length,
          finish: sameFinish.finish,
          finishBefore: sameFinish.finishBefore,
          deadline: null,
          late: 0,
          lateBefore: 0,
        },
        { calendar: 'personal', moved: 0, finish: null, finishBefore: null, deadline: null, late: 0, lateBefore: 0 },
      ],
      causes: sameFinish.causes,
      reports: [sameFinish],
    },
  },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText(m.reschedule_gain_none())).toBeVisible()
    await expect(canvas.queryByText(m.preview_pace())).toBeNull()
    await expect(canvasElement.querySelectorAll('[data-price] li')).toHaveLength(1)
  },
}

const allPace = Object.fromEntries(moving.map((e) => [e.uid, 'pace' as const]))

/** When every move is for pace, the price says so once, plainly. */
export const EveryMoveForPace: Story = {
  args: { price: { ...price, causes: allPace, reports: [{ ...report, causes: allPace }] } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(m.preview_pace_all())).toBeVisible()
    await expect(canvas.queryByText(m.preview_pace())).toBeNull()
  },
}

const dayOff: PlanEvent = {
  uid: 'day-off@story',
  calendar: 'personal',
  title: 'Выходной',
  start: `${week(1)}T00:00`,
  end: toLocalString(parseLocal(`${week(1)}T00:00`) + DAY),
  description: '',
  kind: 'personal',
  availability: 'free',
  allDay: true,
}
const withDayOff = { ...preview, diff: { ...preview.diff, added: [...preview.diff.added, dayOff] } }
const moves = preview.diff.changed.filter((c) => c.before.start !== c.after.start).length

/** A day off the change adds is a row of its own, «весь день», and does not count as a move. */
export const ADayOffIsNoMove: StoryObj<typeof ChangePreview> = {
  args: { price: null, preview: withDayOff },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText(m.preview_moves({ count: moves }))).toBeVisible()
    const row = canvasElement.querySelector(`[data-change-row="${dayOff.uid}"]`)
    await expect(row).toHaveTextContent(m.all_day())
    await expect(row).not.toHaveTextContent('00:00')
  },
}

/** In help mode the preview explains itself beside its title, in place of the hint line it had. */
export const ExplainsItselfInHelpMode: Story = {
  beforeEach: () => {
    localStorage.setItem('lc-help', '1')
    return () => localStorage.removeItem('lc-help')
  },
  play: async ({ canvasElement }) => {
    const head = canvasElement.querySelector<HTMLElement>('[data-preview-head]')
    if (!head) throw new Error('no head')
    await expect(within(head).getByRole('button', { name: m.help_preview_title() })).toBeVisible()
  },
}
