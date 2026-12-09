import { m } from '@lc/i18n/messages'
import { fixturePlan } from '@lc/plan-domain/fixtures'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'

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
