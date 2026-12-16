import { fmtHours, fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { parseLocal, type HistoryStep, type HistoryView, type PlanChange } from '@lc/plan-domain'
import { fixtureNow } from '@lc/plan-domain/fixtures'
import { asRead } from '@lc/ui/testing'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import { digestText } from '../model/digest'
import { HistoryDialog } from './HistoryDialog'

const moved = (uid: string, day: string, hour: number): PlanChange => ({
  type: 'event.patch',
  uid,
  patch: { start: `${day}T${hour}:00`, end: `${day}T${hour + 1}:00` },
})
const done = (uid: string): PlanChange => ({ type: 'event.patch', uid, patch: { done: true } })
const was = { start: '2026-11-20T10:00', end: '2026-11-20T11:00' }

/**
 * Three weeks: an old step that a clear before 16 Dec 2026 folded 40 changes into without listing them, a week with a
 * kept point and a review, and this week with a detour (two moves that cancel out) and one undone step. Now is Wed,
 * 2 Dec: the week of 30 Nov is the current one.
 */
const weeks: HistoryView = {
  cursor: 9,
  steps: [
    { at: '2026-11-17T07:00:00Z', subject: 'Buffer', change: { type: 'event.remove', uid: 'buffer' }, folded: 40 },
    {
      at: '2026-11-18T15:00:00Z',
      subject: 'Gemini Certs',
      change: { type: 'events.shift', calendars: ['certs'], from: '2026-11-18', days: 1, hours: -1 },
    },
    { at: '2026-11-23T16:00:00Z', subject: 'ADK: tools (1/3)', change: moved('a', '2026-11-23', 13), was },
    { at: '2026-11-24T17:00:00Z', subject: 'ADK: agents', change: done('b'), name: 'Before the trip' },
    {
      at: '2026-11-26T08:00:00Z',
      subject: '',
      change: {
        type: 'events.move',
        paced: true,
        moves: [{ uid: 'c', start: '2026-11-27T12:00', end: '2026-11-27T13:00' }],
      },
    },
    {
      at: '2026-11-30T07:00:00Z',
      subject: '',
      change: { type: 'week.review', week: '2026-11-23', note: 'Tough week, but ADK moved on' },
    },
    { at: '2026-12-01T08:00:00Z', subject: 'English: unit 3', change: moved('e', '2026-12-03', 9), was },
    { at: '2026-12-01T08:02:00Z', subject: 'English: unit 3', change: moved('e', '2026-11-20', 10), was },
    { at: '2026-12-02T08:05:00Z', subject: 'GE Agent Dev — MCP', change: done('d') },
    { at: '2026-12-02T09:20:00Z', subject: 'Buffer', change: { type: 'event.remove', uid: 'buffer-2' } },
  ],
  loops: [[6, 7]],
  fidgets: [],
  roads: [],
  cleared: null,
}

const meta = {
  title: 'Planner/Features/HistoryDialog',
  component: HistoryDialog,
  parameters: { dialog: true, docs: { story: { inline: false, iframeHeight: 720 } } },
  args: {
    open: true,
    history: weeks,
    mod: 'Ctrl',
    now: fixtureNow,
    finished: [],
    onTravel: fn(async () => {}),
    onTidy: fn(async () => {}),
    onPutBack: fn(async () => {}),
    onName: fn(async () => {}),
    onFold: fn(async () => {}),
    onClose: fn(),
  },
  argTypes: { history: { control: false } },
} satisfies Meta<typeof HistoryDialog>

export default meta
type Story = StoryObj<typeof meta>

const rowOf = (canvasElement: HTMLElement, index: number) => {
  const row = canvasElement.ownerDocument.querySelector<HTMLElement>(`[data-step="${index}"]`)
  if (!row) throw new Error(`no step ${index}`)
  return row
}
const between = (from: number, to: number): HistoryStep[] => weeks.steps.slice(from, to)

/**
 * The window opens on the step the plan stands on. This week is open by day; an earlier week is one line that says
 * what it did and the sentence of its review, and still shows its kept point. Opened, the oldest week shows a step
 * that holds 40 changes it no longer lists: it reads 41 changes. Picking the kept point says what going back takes
 * before the plan moves; naming a point stores the name.
 */
export const WeeksFoldAndAMoveSaysWhatItTakes: Story = {
  play: async ({ canvasElement, args }) => {
    const body = within(canvasElement.ownerDocument.body)
    const current = await body.findByRole('button', { current: 'step' })
    await waitFor(() => expect(current).toHaveFocus())

    // The dialog fades in after it takes the focus.
    await waitFor(() => expect(body.getByText(digestText(between(2, 5)))).toBeVisible())
    await expect(body.getByText(m.history_week_note({ note: 'Tough week, but ADK moved on' }))).toBeVisible()
    await expect(body.getByRole('button', { name: m.history_rename({ name: 'Before the trip' }) })).toBeVisible()
    await expect(body.queryByText(m.history_moved({ name: 'ADK: tools (1/3)' }))).toBeNull()

    const oldest = parseLocal('2026-11-16T00:00')
    await userEvent.click(body.getByRole('button', { name: new RegExp(fmtShort(oldest)) }))
    const fold = await body.findByRole('button', {
      name: m.history_fold({ count: 41, digest: digestText(between(0, 1)) }),
    })
    await userEvent.click(fold)
    await expect(body.getByText(m.history_fold_unlisted({ count: 40 }))).toBeVisible()
    const amount = `+${m.duration_d({ count: 1 })} −${fmtHours(1)}`
    await expect(body.getByText(asRead(m.history_shifted({ amount, name: 'Gemini Certs' })))).toBeVisible()

    await userEvent.click(body.getByRole('button', { name: m.history_done({ name: 'ADK: agents' }) }))
    const strip = canvasElement.ownerDocument.querySelector<HTMLElement>('[data-strip]')
    if (!strip) throw new Error('no strip')
    await expect(within(strip).getByRole('status')).toHaveTextContent(
      `${m.history_back({ count: 5, digest: digestText(between(4, 9)) })} ${m.history_reopens()}`,
    )
    await expect(args.onTravel).not.toHaveBeenCalled()
    await userEvent.click(within(strip).getByRole('button', { name: m.history_move_there() }))
    await expect(args.onTravel).toHaveBeenCalledWith(4)

    await userEvent.click(within(rowOf(canvasElement, 8)).getByRole('button', { name: m.history_name_action() }))
    await userEvent.keyboard('Before the exam{Enter}')
    await expect(args.onName).toHaveBeenCalledWith(8, 'Before the exam')
  },
}

/**
 * Last week's three steps, a detour and fidgeting this week, and an undone step; an earlier tidy can still be put
 * back. `T` opens Tidy: every recipe says how many steps it would take, a recipe with none is off, and Detours is
 * ticked at first, since it loses nothing. What goes is struck out in the list with its recipe, and the total follows
 * each tick.
 */
export const TidyStrikesWhatGoesAndPutsItBack: Story = {
  args: {
    history: {
      cursor: 8,
      steps: [
        { at: '2026-11-24T08:00:00Z', subject: 'ADK: tools (1/3)', change: moved('a', '2026-11-25', 13), was },
        { at: '2026-11-25T08:00:00Z', subject: 'ADK: agents', change: done('b') },
        { at: '2026-11-26T08:00:00Z', subject: 'English: unit 2', change: moved('c', '2026-11-27', 9), was },
        { at: '2026-12-01T08:00:00Z', subject: 'English: unit 3', change: moved('e', '2026-12-03', 9), was },
        { at: '2026-12-01T08:01:00Z', subject: 'English: unit 3', change: moved('e', '2026-11-20', 10), was },
        { at: '2026-12-01T09:00:00Z', subject: 'ADK: state', change: moved('f', '2026-12-04', 14), was },
        { at: '2026-12-01T09:02:00Z', subject: 'ADK: state', change: moved('f', '2026-12-04', 15), was },
        { at: '2026-12-02T08:00:00Z', subject: 'GE Agent Dev — MCP', change: done('d') },
        { at: '2026-12-02T08:30:00Z', subject: 'Buffer', change: { type: 'event.remove', uid: 'buffer' } },
      ],
      loops: [[3, 4]],
      fidgets: [[5, 6]],
      roads: [],
      cleared: { at: '2026-12-01T10:00:00Z', count: 5 },
    },
  },
  play: async ({ canvasElement, args }) => {
    const body = within(canvasElement.ownerDocument.body)
    const cleared = asRead(`${m.history_cleared({ count: 5 })} ${m.history_cleared_days({ days: 30 })}`)
    await waitFor(() => expect(body.getByText(cleared)).toBeVisible())

    await waitFor(() => expect(body.getByRole('button', { current: 'step' })).toHaveFocus())
    await userEvent.keyboard('t')
    const recipe = (name: string, count: number) => body.getByRole('checkbox', { name: `${name} · ${count}` })
    await waitFor(() => expect(recipe(m.history_recipe_detours(), 2)).toBeChecked())
    await expect(recipe(m.history_recipe_fidgets(), 1)).not.toBeChecked()
    await expect(recipe(m.history_recipe_undone(), 1)).not.toBeChecked()
    await expect(recipe(m.history_recipe_weeks(), 2)).not.toBeChecked()
    await expect(recipe(m.history_recipe_finished(), 0)).toBeDisabled()

    const going = (index: number) => rowOf(canvasElement, index).dataset['going']
    await expect([3, 4, 8].map(going)).toEqual(['detours', 'detours', undefined])
    await expect(rowOf(canvasElement, 3).querySelector('.line-through')).not.toBeNull()
    const total = () => canvasElement.ownerDocument.querySelector('[data-tidy-total]')
    await expect(total()).toHaveTextContent(m.history_tidy_total({ from: 9, to: 7 }))

    await userEvent.click(recipe(m.history_recipe_undone(), 1))
    await expect(going(8)).toBe('undone')
    await expect(total()).toHaveTextContent(m.history_tidy_total({ from: 9, to: 6 }))
    await userEvent.click(body.getByRole('button', { name: m.history_tidy_run({ count: 3 }) }))
    await expect(args.onTidy).toHaveBeenCalledWith(['detours', 'undone'])

    await userEvent.click(body.getByRole('button', { name: m.history_put_back() }))
    await expect(args.onPutBack).toHaveBeenCalledOnce()
  },
}

export const Empty: Story = {
  args: { history: { cursor: 0, steps: [], loops: [], fidgets: [], roads: [], cleared: null } },
}
