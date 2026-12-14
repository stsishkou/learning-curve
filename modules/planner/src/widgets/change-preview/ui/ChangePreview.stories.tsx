import { m } from '@lc/i18n/messages'
import { DAY, isSession, parseLocal, toLocalString, ymd } from '@lc/plan-domain'
import { fixtureNow, fixturePlan, fixtureWeek } from '@lc/plan-domain/fixtures'
import { previewUpdate } from '@lc/plan-domain/protocol'
import type { RebalanceReport } from '@lc/plan-domain/rebalance'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'

import type { ChangePrice } from '../../../shared/ui'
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
      <div className="h-[720px] w-[340px]">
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
    const full = canvasElement.querySelector(`[data-week="${week(2)}"] [data-binding]`)
    await expect(full).toHaveTextContent(m.preview_binding_budget())
    await expect(canvasElement.querySelector(`[data-week="${week(0)}"]`)).toHaveAttribute('aria-current', 'date')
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
    await userEvent.click(inside.getByRole('button', { name: m.reschedule_list({ count }) }))
    await expect(sheet.querySelectorAll('[data-change-row]')).toHaveLength(count)
    await expect(sheet.scrollWidth).toBeLessThanOrEqual(sheet.clientWidth)
    await userEvent.click(inside.getByRole('button', { name: m.preview_week_next() }))
    await expect(args.onChooseWeek).toHaveBeenCalledWith(week(1))
  },
}
