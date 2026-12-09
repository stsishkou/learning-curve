import { m } from '@lc/i18n/messages'
import { isSession, parseLocal, type Plan } from '@lc/plan-domain'
import { fixturePlan, itemAt } from '@lc/plan-domain/fixtures'
import { dateTimeField, findDateTimeField, queryDateTimeField, typeDateTime } from '@lc/ui/testing'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import { DaysOffDialog } from './DaysOffDialog'

const NOW = parseLocal('2026-11-23T09:00')
const open = itemAt(fixturePlan.events.filter((e) => isSession(e) && !e.done && e.start >= '2026-11-24'))
const day = open.start.slice(0, 10)
const course = itemAt(fixturePlan.calendars.filter((c) => c.id === open.calendar))

const withDays: Plan = {
  ...fixturePlan,
  meta: {
    ...fixturePlan.meta,
    days: [
      { id: 'day-old', kind: 'sick', from: '2026-11-10', to: '2026-11-12' },
      { id: 'day-trip', kind: 'vacation', from: '2026-12-14', to: '2026-12-18', name: 'Trip' },
      { id: 'day-pause', kind: 'off', from: '2026-12-21', calendars: [course.id] },
      { id: 'day-pay', kind: 'note', from: '2026-12-05', name: 'Payday' },
    ],
  },
}

const meta = {
  title: 'Planner/Features/DaysOffDialog',
  component: DaysOffDialog,
  parameters: { dialog: true, docs: { story: { inline: false, iframeHeight: 640 } } },
  args: { plan: withDays, open: true, now: NOW, onApply: fn(async () => {}), onClose: fn() },
  argTypes: { plan: { control: false } },
} satisfies Meta<typeof DaysOffDialog>

export default meta
type Story = StoryObj<typeof meta>

const bodyOf = (canvasElement: HTMLElement) => within(canvasElement.ownerDocument.body)

/** Days ahead are listed with their kind and whom they hold for; the ones that passed are folded away. */
export const ListsDaysAheadAndFoldsThePast: Story = {
  play: async ({ canvasElement }) => {
    const body = bodyOf(canvasElement)
    const trip = await body.findByText('Trip')
    // The dialog fades in.
    await waitFor(() => expect(trip).toBeVisible())
    await expect(itemAt(body.getAllByText(course.name, { selector: 'span' }))).toBeVisible()
    await expect(body.getByText(m.days_off_earlier({ count: 1 }))).toBeVisible()
  },
}

/** A plan nobody set a day in still lists its own holidays, and one of them can be taken away. */
export const ThePlansOwnHolidaysCanBeRemoved: Story = {
  args: { plan: fixturePlan },
  play: async ({ args, canvasElement }) => {
    const body = bodyOf(canvasElement)
    const [remove] = await body.findAllByRole('button', {
      name: new RegExp(`^${m.days_off_remove({ name: m.day_kind_holiday() })}`),
    })
    if (!remove) throw new Error('No holiday to remove')
    await userEvent.click(remove)
    await expect(args.onApply).toHaveBeenCalledWith([
      { type: 'day.remove', id: `holiday-${itemAt(fixturePlan.meta.holidays)}` },
    ])
  },
}

/** A vacation for one course: the entry names that calendar, and the others go on. */
export const AddsAPauseForOneCourse: Story = {
  args: { plan: fixturePlan },
  play: async ({ args, canvasElement }) => {
    const body = bodyOf(canvasElement)
    await userEvent.click(await body.findByRole('radio', { name: m.day_kind_vacation() }))
    await typeDateTime(dateTimeField(document.body, m.days_off_from()), '2026-12-14')
    await typeDateTime(dateTimeField(document.body, m.days_off_to()), '2026-12-16')
    await userEvent.type(body.getByLabelText(m.days_off_name()), 'Trip')
    await userEvent.selectOptions(body.getByLabelText(m.days_off_scope()), course.id)
    await userEvent.click(body.getByRole('button', { name: m.add() }))
    await expect(args.onApply).toHaveBeenCalledWith([
      expect.objectContaining({
        type: 'day.save',
        entry: { kind: 'vacation', from: '2026-12-14', to: '2026-12-16', name: 'Trip', calendars: [course.id] },
      }),
    ])
  },
}

/** Before anything is stored, the form says how many open sessions sit on the chosen days. A label never asks. */
export const SaysHowManySessionsAreOnTheDays: Story = {
  args: { plan: fixturePlan },
  play: async ({ canvasElement }) => {
    const body = bodyOf(canvasElement)
    await typeDateTime(await findDateTimeField(document.body, m.days_off_from()), day)
    await expect(await body.findByRole('status')).toHaveTextContent(/\d/)
    await userEvent.click(body.getByRole('radio', { name: m.day_kind_note() }))
    await expect(body.queryByRole('status')).toBeNull()
    await expect(body.queryByLabelText(m.days_off_scope())).toBeNull()
  },
}

/** A day off over open sessions asks what to do with them, with sliding chosen: the entry and the slide go together. */
export const SlidesTheSessionsPastTheDay: Story = {
  args: { plan: fixturePlan },
  play: async ({ args, canvasElement }) => {
    const body = bodyOf(canvasElement)
    await typeDateTime(await findDateTimeField(document.body, m.days_off_from()), day)
    await expect(await body.findByRole('radio', { name: new RegExp(m.days_off_slide()) })).toBeChecked()
    await userEvent.click(body.getByRole('button', { name: m.add() }))
    await expect(args.onApply).toHaveBeenCalledWith([
      { type: 'day.save', entry: { kind: 'off', from: day }, slide: true },
    ])
  },
}

const deadlineDay = itemAt(
  fixturePlan.events.filter((e) => e.kind === 'milestone' && e.calendar === open.calendar),
).start.slice(0, 10)
const lastBefore = itemAt(
  fixturePlan.events
    .filter((e) => e.calendar === open.calendar && isSession(e) && !e.done && e.start.slice(0, 10) <= deadlineDay)
    .toSorted((a, b) => b.start.localeCompare(a.start)),
).start.slice(0, 10)

/**
 * A slide that would carry a course past its deadline says so, and a re-balance of that course is one choice away:
 * the days are stored, then Reschedule opens from their first day.
 */
export const OffersARebalanceWhenTheSlideIsLate: Story = {
  args: { plan: fixturePlan, onRebalance: fn() },
  play: async ({ args, canvasElement }) => {
    const body = bodyOf(canvasElement)
    await typeDateTime(await findDateTimeField(document.body, m.days_off_from()), lastBefore)
    await waitFor(() => expect(canvasElement.ownerDocument.querySelector('[data-late]')).not.toBeNull())
    await userEvent.click(body.getByRole('radio', { name: m.days_off_rebalance({ name: course.name }) }))
    await userEvent.click(body.getByRole('button', { name: m.add() }))
    await expect(args.onApply).toHaveBeenCalledWith([{ type: 'day.save', entry: { kind: 'off', from: lastBefore } }])
    await waitFor(() => expect(args.onRebalance).toHaveBeenCalledWith(lastBefore, course.id))
  },
}

/** Leaving them is one press away, and then only the entry is stored. */
export const LeavesTheSessionsWhenAsked: Story = {
  args: { plan: fixturePlan },
  play: async ({ args, canvasElement }) => {
    const body = bodyOf(canvasElement)
    await typeDateTime(await findDateTimeField(document.body, m.days_off_from()), day)
    await userEvent.click(await body.findByRole('radio', { name: new RegExp(m.days_off_leave()) }))
    await userEvent.click(body.getByRole('button', { name: m.add() }))
    await expect(args.onApply).toHaveBeenCalledWith([{ type: 'day.save', entry: { kind: 'off', from: day } }])
  },
}

/** The pencil loads an entry into the form, and Save stores it under the same id. */
export const ChangesAnEntryInPlace: Story = {
  play: async ({ args, canvasElement }) => {
    const body = bodyOf(canvasElement)
    await userEvent.click(
      await body.findByRole('button', { name: new RegExp(`^${m.days_off_change({ name: 'Trip' })}`) }),
    )
    await userEvent.click(body.getByRole('radio', { name: m.day_kind_sick() }))
    await userEvent.click(body.getByRole('button', { name: m.save() }))
    await expect(args.onApply).toHaveBeenCalledWith([
      expect.objectContaining({
        type: 'day.save',
        entry: { id: 'day-trip', kind: 'sick', from: '2026-12-14', to: '2026-12-18', name: 'Trip' },
      }),
    ])
  },
}

/** Without the right to change the plan the list is read only. */
export const ReadOnly: Story = {
  render: (args) => <DaysOffDialog {...args} onApply={undefined} />,
  play: async ({ canvasElement }) => {
    const body = bodyOf(canvasElement)
    await body.findByText('Trip')
    await expect(body.queryByRole('button', { name: m.add() })).toBeNull()
  },
}

/** Asked for from the form of an event, the dialog opens as that kind of time away on those days. */
export const OpensAsTheTimeAwayAskedFor: Story = {
  args: { day: '2026-12-14', preset: { kind: 'sick', to: '2026-12-16' } },
  play: async ({ canvasElement }) => {
    const body = bodyOf(canvasElement)
    await waitFor(() => expect(dateTimeField(document.body, m.days_off_from())).toBeVisible())
    await expect(body.getByRole('radio', { name: m.day_kind_sick() })).toBeChecked()
    await expect(dateTimeField(document.body, m.days_off_from())).toHaveAttribute('data-value', '2026-12-14')
    await expect(dateTimeField(document.body, m.days_off_to())).toHaveAttribute('data-value', '2026-12-16')
  },
}

/** Every second Friday off: the days come back every few weeks until a last day, as one entry. */
export const DaysThatComeBack: Story = {
  play: async ({ args, canvasElement }) => {
    const body = bodyOf(canvasElement)
    await typeDateTime(await findDateTimeField(document.body, m.days_off_from()), '2027-03-05')
    await expect(queryDateTimeField(document.body, m.days_off_repeat_until())).toBeNull()
    await userEvent.selectOptions(body.getByLabelText(m.days_off_repeat()), '2')
    await typeDateTime(dateTimeField(document.body, m.days_off_repeat_until()), '2027-04-30')
    await userEvent.click(body.getByRole('button', { name: m.add() }))
    await expect(args.onApply).toHaveBeenCalledWith([
      expect.objectContaining({
        type: 'day.save',
        entry: { kind: 'off', from: '2027-03-05', repeat: { weeks: 2, until: '2027-04-30' } },
      }),
    ])
  },
}

/** A repeat whose last day is not after its first is refused with the reason, and nothing is sent. */
export const ARepeatNeedsItsLastDay: Story = {
  play: async ({ args, canvasElement }) => {
    const body = bodyOf(canvasElement)
    await typeDateTime(await findDateTimeField(document.body, m.days_off_from()), '2027-03-05')
    await userEvent.selectOptions(body.getByLabelText(m.days_off_repeat()), '1')
    await typeDateTime(dateTimeField(document.body, m.days_off_repeat_until()), '2027-03-05')
    await userEvent.click(body.getByRole('button', { name: m.add() }))
    await expect(await body.findByRole('alert')).toHaveTextContent(m.days_off_error_repeat())
    await expect(args.onApply).not.toHaveBeenCalled()
  },
}

/** An entry may say otherwise than its kind: a vacation where study may happen keeps that switch as its own. */
export const AnEntryKeepsItsOwnSwitches: Story = {
  args: { plan: fixturePlan },
  play: async ({ args, canvasElement }) => {
    const body = bodyOf(canvasElement)
    await userEvent.click(await body.findByRole('radio', { name: m.day_kind_vacation() }))
    await typeDateTime(dateTimeField(document.body, m.days_off_from()), '2026-12-14')
    await expect(body.getByRole('checkbox', { name: m.away_day_off() })).toBeChecked()
    await userEvent.click(body.getByRole('checkbox', { name: m.away_study() }))
    await userEvent.click(body.getByRole('button', { name: m.add() }))
    await expect(args.onApply).toHaveBeenCalledWith([
      expect.objectContaining({ type: 'day.save', entry: { kind: 'vacation', from: '2026-12-14', study: true } }),
    ])
  },
}
