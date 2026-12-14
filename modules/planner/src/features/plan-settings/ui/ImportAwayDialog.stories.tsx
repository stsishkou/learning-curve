import { m } from '@lc/i18n/messages'
import { addDays, AWAY_CATEGORIES, isSession, slideMoves, type PlanChange } from '@lc/plan-domain'
import { fixturePlan, itemAt } from '@lc/plan-domain/fixtures'
import type { RebalanceAnswer } from '@lc/plan-domain/rebalance'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import type { Rebalance } from '../../../shared/ui'
import { ImportAwayDialog } from './ImportAwayDialog'

const meta = {
  title: 'Planner/Features/ImportAwayDialog',
  component: ImportAwayDialog,
  parameters: { dialog: true, docs: { story: { inline: false, iframeHeight: 520 } } },
  args: { plan: fixturePlan, open: true, onApply: fn(async () => {}), onClose: fn() },
  argTypes: { plan: { control: false } },
} satisfies Meta<typeof ImportAwayDialog>

export default meta
type Story = StoryObj<typeof meta>

const FILE = [
  'BEGIN:VCALENDAR',
  'BEGIN:VEVENT',
  'DTSTART;VALUE=DATE:20261228',
  'DTEND;VALUE=DATE:20261231',
  'SUMMARY:Горы',
  'CATEGORIES:Отпуск',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'DTSTART;VALUE=DATE:20270108',
  'DTEND;VALUE=DATE:20270109',
  'SUMMARY:Переезд',
  'END:VEVENT',
  'END:VCALENDAR',
].join('\r\n')

/** A file's whole days are listed with a kind each; one is left out, one changes its kind and a switch, and both go. */
export const PicksKindsAndSwitchesBeforeStoring: Story = {
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const file = new File([FILE], 'away.ics', { type: 'text/calendar' })
    await userEvent.upload(await body.findByLabelText(m.away_import_file()), file)
    await expect(await body.findByRole('combobox', { name: m.away_import_kind({ title: 'Горы' }) })).toHaveValue(
      'vacation',
    )
    await userEvent.selectOptions(
      body.getByRole('combobox', { name: m.away_import_kind({ title: 'Переезд' }) }),
      'note',
    )
    await userEvent.click(body.getByRole('button', { name: m.away_import_store({ count: 2 }) }))
    await expect(args.onApply).toHaveBeenCalledWith([
      { type: 'day.save', entry: { kind: 'vacation', from: '2026-12-28', to: '2026-12-30', name: 'Горы' } },
      { type: 'day.save', entry: { kind: 'note', from: '2027-01-08', name: 'Переезд' } },
    ])
  },
}

const openDays = [
  ...new Set(
    fixturePlan.events
      .filter((e) => isSession(e) && !e.done && !e.rrule && e.start >= '2026-11-24')
      .map((e) => e.start.slice(0, 10)),
  ),
]
const first = itemAt(openDays)
const second = itemAt(openDays.filter((d) => d >= addDays(first, 7)))
const dateOf = (day: string) => day.replaceAll('-', '')
const OVER_SESSIONS = [
  'BEGIN:VCALENDAR',
  ...[first, second].flatMap((day, i) => [
    'BEGIN:VEVENT',
    `DTSTART;VALUE=DATE:${dateOf(day)}`,
    `DTEND;VALUE=DATE:${dateOf(addDays(day, 1))}`,
    `SUMMARY:Day ${i + 1}`,
    `CATEGORIES:${AWAY_CATEGORIES.off}`,
    'END:VEVENT',
  ]),
  'END:VCALENDAR',
].join('\r\n')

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

/**
 * Days of a file over open sessions ask once, over all the days picked, as Days off does; Store sends the days with
 * the moves riding on the last of them, so each day stays one step and the moves go with the last.
 */
const stored = fn((_changes: PlanChange[]) => Promise.resolve())
export const AsksOnceOverAllTheDays: Story = {
  args: { onApply: stored, rebalance: fn(sliding) },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const file = new File([OVER_SESSIONS], 'away.ics', { type: 'text/calendar' })
    await userEvent.upload(await body.findByLabelText(m.away_import_file()), file)
    await expect(await body.findByRole('radio', { name: m.day_off_ask_rebalance() })).toBeChecked()
    await body.findByText(m.day_off_ask_what_moves())
    await userEvent.click(body.getByRole('button', { name: m.away_import_store({ count: 2 }) }))
    await waitFor(() => expect(stored).toHaveBeenCalled())
    const [day1, day2] = stored.mock.lastCall?.[0] ?? []
    await expect(day1).toEqual({ type: 'day.save', entry: { kind: 'off', from: first, name: 'Day 1' } })
    await expect(day2).toMatchObject({ type: 'day.save', entry: { kind: 'off', from: second, name: 'Day 2' } })
    const moved = day2?.type === 'day.save' ? (day2.moves ?? []).map((move) => move.uid) : []
    const under = fixturePlan.events.filter(
      (e) =>
        isSession(e) && !e.done && e.kind !== 'review' && (e.start.startsWith(first) || e.start.startsWith(second)),
    )
    await expect(moved).toEqual(expect.arrayContaining(under.map((e) => e.uid)))
  },
}
