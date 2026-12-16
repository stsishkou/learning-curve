import { fmtHours, fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { parseLocal, type HistoryStep, type HistoryView, type PlanChange } from '@lc/plan-domain'
import { fixtureNow } from '@lc/plan-domain/fixtures'
import { asRead } from '@lc/ui/testing'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fireEvent, fn, userEvent, waitFor, within } from 'storybook/test'

import { digestText } from '../model/digest'
import { HistoryDialog } from './HistoryDialog'

const hh = (hour: number) => String(hour).padStart(2, '0')
const moved = (uid: string, day: string, hour: number): PlanChange => ({
  type: 'event.patch',
  uid,
  patch: { start: `${day}T${hh(hour)}:00`, end: `${day}T${hh(hour + 1)}:00` },
})
const done = (uid: string): PlanChange => ({ type: 'event.patch', uid, patch: { done: true } })
const was = { start: '2026-11-20T10:00', end: '2026-11-20T11:00' }

/**
 * Three weeks: an old step that a clear before 16 Dec 2026 folded 40 changes into without listing them, a week with a
 * kept point, an emptied trash and a review, and this week with a detour (two moves that cancel out), a step that
 * holds two earlier changes and one undone step. Now is Wed, 2 Dec: the week of 30 Nov is the current one. Two roads not taken: three changes undone and written
 * over on Tuesday, one the week before.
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
    { at: '2026-11-26T08:00:00Z', subject: '', change: { type: 'trash.empty' } },
    {
      at: '2026-11-30T07:00:00Z',
      subject: '',
      change: { type: 'week.review', week: '2026-11-23', note: 'Tough week, but ADK moved on' },
    },
    { at: '2026-12-01T08:00:00Z', subject: 'English: unit 3', change: moved('e', '2026-12-03', 9), was },
    { at: '2026-12-01T08:02:00Z', subject: 'English: unit 3', change: moved('e', '2026-11-20', 10), was },
    { at: '2026-12-02T08:05:00Z', subject: 'GE Agent Dev — MCP', change: done('d'), folded: 2 },
    { at: '2026-12-02T09:20:00Z', subject: 'Buffer', change: { type: 'event.remove', uid: 'buffer-2' } },
  ],
  detours: [[6, 7]],
  fidgets: [],
  roads: [
    {
      id: 'tuesday',
      at: '2026-12-01T09:30:00Z',
      steps: [
        { at: '2026-12-01T09:00:00Z', subject: 'ADK: state', change: moved('f', '2026-12-04', 14), was },
        { at: '2026-12-01T09:05:00Z', subject: 'ADK: memory', change: done('g') },
        { at: '2026-12-01T09:10:00Z', subject: 'Buffer', change: { type: 'event.remove', uid: 'buffer-3' } },
      ],
    },
    {
      id: 'last-week',
      at: '2026-11-25T10:00:00Z',
      steps: [{ at: '2026-11-25T09:50:00Z', subject: 'English: unit 2', change: done('c') }],
    },
  ],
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
    calendarNames: new Map<string, string>(),
    onTravel: fn(async () => 'stored' as const),
    onTidy: fn(async () => 'stored' as const),
    onPutBack: fn(async () => {}),
    onName: fn(async () => 'stored' as const),
    onFold: fn(async () => 'stored' as const),
    onForgetRoad: fn(async () => {}),
    onChanges: fn(async () => {}),
    onClose: fn(),
    onOpenStudyTime: fn(),
    onReschedule: fn(),
  },
  argTypes: { history: { control: false }, calendarNames: { control: false } },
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
 * The window opens on the step the plan stands on, and Ctrl+Z there says in the strip what undoing a step that holds
 * others takes before anything moves. This week is open by day; an earlier week is one line that says
 * what it did and the sentence of its review, and still shows its kept point. Opened, the oldest week shows a step
 * that holds 40 changes it no longer lists: it reads 41 changes. With fewer than 20 changes the steps say nothing yet.
 * Picking the kept point says what going back takes before the plan moves, and going back over the emptied trash does
 * not bring anything out of it; naming a point stores the name.
 */
export const WeeksFoldAndAMoveSaysWhatItTakes: Story = {
  play: async ({ canvasElement, args }) => {
    const body = within(canvasElement.ownerDocument.body)
    const current = await body.findByRole('button', { current: 'step' })
    await waitFor(() => expect(current).toHaveFocus())
    await userEvent.keyboard('{Control>}z{/Control}')
    await expect(body.getByRole('status')).toHaveTextContent(
      m.history_back({ count: 3, digest: digestText(between(8, 9)) }),
    )

    // The dialog fades in after it takes the focus.
    await waitFor(() => expect(body.getByText(digestText(between(2, 5)))).toBeVisible())
    await expect(body.getByText(m.history_week_note({ note: 'Tough week, but ADK moved on' }))).toBeVisible()
    await expect(body.getByRole('button', { name: m.history_rename({ name: 'Before the trip' }) })).toBeVisible()
    await expect(body.queryByText(m.history_moved({ name: 'ADK: tools (1/3)' }))).toBeNull()
    await expect(body.getByText(m.history_findings_few())).toBeVisible()

    const oldest = parseLocal('2026-11-16T00:00')
    await userEvent.click(body.getByRole('button', { name: new RegExp(fmtShort(oldest)) }))
    const digest = `${m.history_kind_unlisted({ count: 40 })} · ${m.history_kind_removed({ count: 1 })}`
    const fold = await body.findByRole('button', { name: m.history_fold({ count: 41, digest }) })
    await userEvent.click(fold)
    await expect(body.getByText(m.history_fold_unlisted({ count: 40 }))).toBeVisible()
    const amount = `+${m.duration_d({ count: 1 })} −${fmtHours(1)}`
    await expect(body.getByText(asRead(m.history_shifted({ amount, name: 'Gemini Certs' })))).toBeVisible()

    await userEvent.click(body.getByRole('button', { name: m.history_done({ name: 'ADK: agents' }) }))
    const strip = canvasElement.ownerDocument.querySelector<HTMLElement>('[data-strip]')
    if (!strip) throw new Error('no strip')
    await expect(within(strip).getByRole('status')).toHaveTextContent(
      `${m.history_back({ count: 7, digest: digestText(between(4, 9)) })} ${m.history_reopens()}`,
    )
    await expect(within(strip).getByRole('status')).not.toHaveTextContent(m.history_untrashes())
    await expect(args.onTravel).not.toHaveBeenCalled()
    await userEvent.click(within(strip).getByRole('button', { name: m.history_move_there() }))
    await expect(args.onTravel).toHaveBeenCalledWith(4)

    await userEvent.click(within(rowOf(canvasElement, 8)).getByRole('button', { name: m.history_name_action() }))
    await userEvent.keyboard('Before the exam{Enter}')
    await expect(args.onName).toHaveBeenCalledWith(8, 'Before the exam')
  },
}

/**
 * The same steps as a line of days, with eleven more undone on 2 Dec. A day whose dots would overlap says how many
 * changes its steps hold, the ones folded into them too, and a press on it picks its last step. The range under it picks an earlier point without moving
 * the plan, the strip says what going back there takes and the point's row is drawn under the line; `L` goes back to
 * the list, where the pick is kept.
 */
export const TheLinePicksAPoint: Story = {
  args: {
    history: {
      ...weeks,
      steps: [
        ...weeks.steps,
        ...Array.from({ length: 11 }, (_, i) => ({
          at: `2026-12-02T10:${10 + i}:00Z`,
          subject: `ADK: tools (${i + 1}/11)`,
          change: done(`t${i}`),
        })),
      ],
    },
  },
  play: async ({ canvasElement, args }) => {
    const body = within(canvasElement.ownerDocument.body)
    await waitFor(() => expect(body.getByRole('button', { current: 'step' })).toHaveFocus())
    await userEvent.click(body.getByRole('button', { name: m.history_view_line() }))
    const scrubber = await body.findByRole('slider', { name: m.history_line_scrub() })
    await expect(scrubber).toHaveValue('9')

    const crowded = canvasElement.ownerDocument.querySelector('[data-crowded]')
    if (!crowded) throw new Error('no crowded day')
    await userEvent.click(crowded)
    await expect(scrubber).toHaveValue('21')
    const count = m.history_line_crowded({ count: 15, day: fmtShort(parseLocal('2026-12-02T00:00')) })
    await expect(scrubber).toHaveAttribute('aria-valuetext', expect.stringContaining(count))

    await fireEvent.change(scrubber, { target: { value: '4' } })
    const said = `${m.history_back({ count: 7, digest: digestText(between(4, 9)) })} ${m.history_reopens()}`
    const strip = () =>
      within(canvasElement.ownerDocument.querySelector<HTMLElement>('[data-strip]') ?? body.getByRole('dialog'))
    await expect(strip().getByRole('status')).toHaveTextContent(said)
    // The dialog fades in after it takes the focus.
    await waitFor(() => expect(body.getByText(m.history_done({ name: 'ADK: agents' }))).toBeVisible())
    await expect(args.onTravel).not.toHaveBeenCalled()

    await userEvent.keyboard('l')
    await expect(body.queryByRole('slider')).toBeNull()
    await expect(strip().getByRole('status')).toHaveTextContent(said)
    await expect(rowOf(canvasElement, 3)).toHaveClass('border-dashed')
  },
}

/**
 * Last week's three steps, a detour and fidgeting this week, and an undone step; an earlier tidy can still be put
 * back. `T` opens Tidy: every recipe says how many steps it would take, a recipe with none is off, and Detours is
 * ticked at first, since it loses nothing. What goes is struck out in the list with its recipe, the total follows
 * each tick, and the footer says that tidying again lets the earlier tidy go. A fold that reaches below the tidied
 * steps says the same of itself.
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
      detours: [[3, 4]],
      fidgets: [[5, 6]],
      roads: [],
      cleared: { at: '2026-12-01T10:00:00Z', count: 5, kept: 7 },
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
    await expect(body.getByText(m.history_tidy_replaces({ count: 5 }))).toBeVisible()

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

    const deep = m.history_moved({ name: 'ADK: state' })
    await userEvent.click(within(rowOf(canvasElement, 5)).getByRole('button', { name: deep }))
    await expect(body.getByRole('status')).toHaveTextContent(m.history_fold_forgets({ count: 5 }))
  },
}

/**
 * Under the list, a road not taken opens to its changes. Walking a road of three says what it makes first; when the
 * update is refused, the window says why, and Forget lets the road go.
 */
export const ARoadIsWalkedAgain: Story = {
  args: { onChanges: fn(() => Promise.reject(new Error('No event f in the plan'))) },
  play: async ({ canvasElement, args }) => {
    const body = within(canvasElement.ownerDocument.body)
    const tuesday = weeks.roads[0]
    if (!tuesday) throw new Error('no road')
    const road = await waitFor(() => {
      const card = canvasElement.ownerDocument.querySelector<HTMLElement>('[data-road="tuesday"]')
      if (!card) throw new Error('no road card')
      return card
    })
    const header = within(road).getByRole('button', { name: new RegExp(m.history_changes({ count: 3 })) })
    await waitFor(() => expect(header).toBeVisible())
    await expect(within(road).getByText(digestText(tuesday.steps))).toBeVisible()

    await userEvent.click(header)
    await expect(within(road).getByText(m.history_moved({ name: 'ADK: state' }))).toBeVisible()
    await userEvent.click(within(road).getByRole('button', { name: m.history_road_walk() }))
    await expect(within(road).getByRole('status')).toHaveTextContent(
      m.history_road_walk_ask({ count: 3, digest: digestText(tuesday.steps) }),
    )
    await expect(args.onChanges).not.toHaveBeenCalled()

    await userEvent.click(within(road).getByRole('button', { name: m.history_road_walk_run({ count: 3 }) }))
    await expect(args.onChanges).toHaveBeenCalledWith(tuesday.steps.map((line) => line.change))
    await expect(await body.findByRole('alert')).toHaveTextContent(
      m.history_road_failed({ reason: 'No event f in the plan' }),
    )

    await userEvent.click(within(road).getByRole('button', { name: m.history_road_forget() }))
    await expect(args.onForgetRoad).toHaveBeenCalledWith('tuesday')
  },
}

const noon = (day: string) => ({ start: `${day}T12:00`, end: `${day}T13:00` })
const longer = (uid: string, day: string): PlanChange => ({ type: 'event.patch', uid, patch: { end: `${day}T13:30` } })
const slotAt = (day: string, hour: number) => ({ start: `${day}T${hh(hour)}:00`, end: `${day}T${hh(hour + 1)}:00` })

/**
 * Three weeks with 22 steps: three English sessions moved out of Thursday evening, three sessions of the agents course
 * made longer, and two detours made after 21:00 Minsk time.
 */
const told: HistoryView = {
  cursor: 22,
  steps: [
    {
      at: '2026-11-17T07:00:00Z',
      subject: 'Unit 0: Onboarding',
      change: longer('x', '2026-11-17'),
      was: noon('2026-11-17'),
      calendar: 'hfagents',
    },
    { at: '2026-11-18T09:00:00Z', subject: 'GE Agent Dev — MCP', change: done('d1') },
    {
      at: '2026-11-19T15:00:00Z',
      subject: 'English: unit 1',
      change: moved('t1', '2026-11-20', 19),
      was: slotAt('2026-11-19', 19),
      calendar: 'english',
    },
    {
      at: '2026-11-20T08:00:00Z',
      subject: 'Unit 1: Intro to Agents (1/4)',
      change: longer('y', '2026-11-20'),
      was: noon('2026-11-20'),
      calendar: 'hfagents',
    },
    { at: '2026-11-23T08:00:00Z', subject: 'ADK: tools (1/3)', change: done('d2') },
    {
      at: '2026-11-24T18:10:00Z',
      subject: 'ADK: tools (2/3)',
      change: moved('a2', '2026-11-27', 12),
      was: noon('2026-11-25'),
    },
    {
      at: '2026-11-24T18:14:00Z',
      subject: 'ADK: tools (2/3)',
      change: moved('a2', '2026-11-25', 12),
      was: noon('2026-11-27'),
    },
    { at: '2026-11-25T08:00:00Z', subject: 'ADK: tools (2/3)', change: done('a2') },
    {
      at: '2026-11-26T14:00:00Z',
      subject: 'English: unit 2',
      change: moved('t2', '2026-11-28', 11),
      was: slotAt('2026-11-26', 19),
      calendar: 'english',
    },
    {
      at: '2026-11-26T14:01:00Z',
      subject: 'English: unit 3',
      change: moved('t3', '2026-11-27', 18),
      was: slotAt('2026-11-26', 20),
      calendar: 'english',
    },
    {
      at: '2026-11-27T09:00:00Z',
      subject: 'Unit 1: Intro to Agents (2/4)',
      change: longer('z', '2026-11-27'),
      was: noon('2026-11-27'),
      calendar: 'hfagents',
    },
    {
      at: '2026-11-27T19:30:00Z',
      subject: 'ADK: state',
      change: moved('f', '2026-12-04', 14),
      was: slotAt('2026-12-03', 14),
    },
    {
      at: '2026-11-27T19:35:00Z',
      subject: 'ADK: state',
      change: moved('f', '2026-12-03', 14),
      was: slotAt('2026-12-04', 14),
    },
    { at: '2026-11-28T08:00:00Z', subject: 'GE Agent Dev — A2A', change: done('d3') },
    {
      at: '2026-11-30T07:00:00Z',
      subject: '',
      change: { type: 'week.review', week: '2026-11-23', note: 'Evenings keep slipping' },
    },
    { at: '2026-11-30T09:00:00Z', subject: 'ADK: agents', change: done('d4') },
    { at: '2026-12-01T08:00:00Z', subject: 'English: unit 4', change: done('e4') },
    { at: '2026-12-01T10:00:00Z', subject: 'Buffer', change: { type: 'event.remove', uid: 'buffer' } },
    { at: '2026-12-01T12:00:00Z', subject: 'ADK: callbacks', change: done('d5') },
    { at: '2026-12-02T07:00:00Z', subject: 'GE Agent Dev — MCP', change: done('d6') },
    { at: '2026-12-02T08:05:00Z', subject: 'English: unit 5', change: done('e5') },
    { at: '2026-12-02T09:20:00Z', subject: 'ADK: memory', change: done('d7') },
  ],
  detours: [
    [5, 6],
    [11, 12],
  ],
  fidgets: [],
  roads: [],
  cleared: null,
}

/**
 * Past twenty changes the window says what they show, folded to one line above the list. Opened, a finding lists the
 * steps it was read from, and its button closes the window and opens Reschedule for the course it names.
 */
export const FindingsOpenTheirSteps: Story = {
  args: { history: told, calendarNames: new Map([['hfagents', 'Hugging Face: AI Agents Course']]) },
  play: async ({ canvasElement, args }) => {
    const doc = canvasElement.ownerDocument
    const body = within(doc.body)
    const line = await body.findByRole('button', { name: new RegExp(m.history_findings_count({ count: 3 })) })
    await waitFor(() => expect(line).toBeVisible())
    await expect(doc.querySelector('[data-finding]')).toBeNull()

    await userEvent.click(line)
    const cards = [...doc.querySelectorAll<HTMLElement>('[data-finding]')]
    await expect(cards.map((card) => card.dataset['finding'])).toEqual(['slot', 'longer', 'late-detours'])
    const course = cards[1]
    if (!course) throw new Error('no finding')
    const name = 'Hugging Face: AI Agents Course'
    await expect(within(course).getByText(m.history_finding_longer({ count: 3, name }))).toBeVisible()

    await userEvent.click(within(course).getByRole('button', { name: m.history_finding_show({ count: 3 }) }))
    const rows = [...course.querySelectorAll<HTMLElement>('[data-step]')].map((row) => row.dataset['step'])
    await expect(rows).toEqual(['0', '3', '10'])
    await userEvent.click(within(course).getByRole('button', { name: m.history_finding_reschedule() }))
    await expect(args.onClose).toHaveBeenCalledOnce()
    await expect(args.onReschedule).toHaveBeenCalledWith('hfagents')
  },
}

export const Empty: Story = {
  args: { history: { cursor: 0, steps: [], detours: [], fidgets: [], roads: [], cleared: null } },
}
