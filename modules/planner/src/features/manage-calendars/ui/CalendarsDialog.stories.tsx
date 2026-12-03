import { m } from '@lc/i18n/messages'
import { fixturePlan } from '@lc/plan-domain/fixtures'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'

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
