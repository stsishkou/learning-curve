import { m } from '@lc/i18n/messages'
import { fixturePlan } from '@lc/plan-domain/fixtures'
import { dateTimeField, typeDateTime } from '@lc/ui/testing'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import { CalendarsDialog } from './CalendarsDialog'

const meta = {
  title: 'Planner/Features/CalendarsDialog',
  component: CalendarsDialog,
  parameters: { dialog: true, docs: { story: { inline: false, iframeHeight: 640 } } },
  args: {
    open: true,
    plan: fixturePlan,
    onChange: fn(async () => {}),
    undo: null,
    trashCount: 0,
    onOpenTrash: fn(),
    onClose: fn(),
  },
  argTypes: { plan: { control: false }, undo: { control: false } },
} satisfies Meta<typeof CalendarsDialog>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

/** After a removal: the last change can be taken back from inside the dialog, and the trash shows its count. */
export const WithUndoAndTrash: Story = {
  args: { undo: { label: 'AI Journey moved to the trash', run: fn(async () => {}) }, trashCount: 3 },
}

/** The host rejects every change: rename a calendar to see the reason in the dialog. */
export const SaveFails: Story = {
  args: { onChange: fn(async () => Promise.reject(new Error('The plan is read-only on this host'))) },
}

/**
 * A calendar's short name is the course in a feed and in a synced calendar. It is saved with the name and the
 * color, as one change.
 */
export const AShortNameIsSavedWithTheCalendar: Story = {
  play: async ({ args }) => {
    const dialog = within(document.body)
    const fields = await dialog.findAllByLabelText<HTMLInputElement>(m.field_calendar_short())
    const named = fields.find((field) => field.value === 'HF LLM')
    if (!named) throw new Error('no calendar shows its short name')
    await userEvent.clear(named)
    await userEvent.type(named, 'LLM{Enter}')
    await expect(args.onChange).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'calendar.save', id: 'hfllm', short: 'LLM' }),
    )
  },
}

/**
 * «Личное» is the calendar of time away: it leads the list with a lock, and offers no hide, no remove and no handle
 * to move it. It may still be renamed and recoloured.
 */
export const TheSystemCalendarIsLocked: Story = {
  play: async () => {
    const dialog = within(document.body)
    const lock = await dialog.findByRole('img', { name: m.calendar_system_locked({ name: 'Личное' }) })
    await waitFor(() => expect(lock).toBeVisible())
    await expect(dialog.queryByLabelText(m.calendar_hide({ name: 'Личное' }))).toBeNull()
    await expect(dialog.queryByLabelText(m.delete_calendar({ name: 'Личное' }))).toBeNull()
    await expect(dialog.queryByLabelText(m.calendar_move({ name: 'Личное' }))).toBeNull()
    const rows = dialog.getAllByLabelText<HTMLInputElement>(m.field_calendar_name())
    await expect(rows[0]?.value).toBe('Личное')
  },
}

const paused = fixturePlan.calendars.find((c) => c.id === 'certs') ?? fixturePlan.calendars[1]

/**
 * A course is paused in its own row, under its name: the pause keeps its sessions off those days while the others go
 * on. Each pause is a chip that ends it; «Личное» has none.
 */
export const ACourseIsPausedInItsRow: Story = {
  args: {
    plan: {
      ...fixturePlan,
      calendars: fixturePlan.calendars.map((c) =>
        c.id === paused?.id ? { ...c, pauses: [{ from: '2026-12-21', to: '2026-12-23' }] } : c,
      ),
    },
  },
  play: async ({ args }) => {
    if (!paused) throw new Error('The fixture plan has no course')
    const dialog = within(document.body)
    const pauseButtons = await dialog.findAllByRole('button', { name: m.course_pause() })
    await expect(pauseButtons).toHaveLength(fixturePlan.calendars.filter((c) => !c.system).length)
    await userEvent.click(
      dialog.getByRole('button', { name: new RegExp(m.course_pause_end({ name: paused.name, days: '' })) }),
    )
    await expect(args.onChange).toHaveBeenCalledWith({ type: 'calendar.pause', id: paused.id, pauses: [] })
    const index = fixturePlan.calendars.filter((c) => !c.system).findIndex((c) => c.id === paused.id)
    const open = pauseButtons[index]
    if (!open) throw new Error('No pause button for the course')
    await userEvent.click(open)
    await typeDateTime(dateTimeField(document.body, m.course_pause_from()), '2027-01-04')
    await typeDateTime(dateTimeField(document.body, m.course_pause_to()), '2027-01-06')
    await userEvent.click(dialog.getByRole('button', { name: m.course_pause_add() }))
    await expect(args.onChange).toHaveBeenCalledWith({
      type: 'calendar.pause',
      id: paused.id,
      pauses: [
        { from: '2026-12-21', to: '2026-12-23' },
        { from: '2027-01-04', to: '2027-01-06' },
      ],
    })
  },
}

/** Every control of a row is inside the dialog, and the name keeps the most room: a row never runs out of it. */
export const ARowFitsTheDialog: Story = {
  play: async () => {
    const dialog = within(document.body)
    const names = await dialog.findAllByLabelText<HTMLInputElement>(m.field_calendar_name())
    const name = names.find((field) => field.value === 'Hugging Face: LLM Course')
    const row = name?.closest('form')
    const box = name?.closest('dialog')?.getBoundingClientRect()
    if (!name || !row || !box) throw new Error('no row of the calendar')
    const short = within(row).getByLabelText(m.field_calendar_short())
    await expect(name.getBoundingClientRect().width).toBeGreaterThan(short.getBoundingClientRect().width)
    const outside = [...row.querySelectorAll<HTMLElement>('input, button')]
      .map((control) => control.getBoundingClientRect())
      .filter((at) => at.left < box.left || at.right > box.right)
    await expect(outside).toEqual([])
  },
}
