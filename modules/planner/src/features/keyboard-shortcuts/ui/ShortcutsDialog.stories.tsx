import { m } from '@lc/i18n/messages'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import { ShortcutsDialog } from './ShortcutsDialog'

const meta = {
  title: 'Planner/Features/ShortcutsDialog',
  component: ShortcutsDialog,
  parameters: {
    dialog: true,
    docs: {
      story: { inline: false, iframeHeight: 460 },
    },
  },
  args: {
    open: true,
    rows: [
      { keys: '⌘ K', label: 'Search' },
      { keys: 'T', label: 'Today' },
      { keys: '←', label: 'Previous week' },
      { keys: '→', label: 'Next week' },
      { keys: 'W', label: 'Week' },
      { keys: 'M', label: 'Month' },
      { keys: 'L', label: 'List' },
      { keys: 'N', label: 'New event' },
      { keys: 'Alt ← ↑ ↓ →', label: 'Move the focused event' },
      { keys: 'Delete', label: 'Remove the focused event' },
    ],
    onClose: fn(),
  },
} satisfies Meta<typeof ShortcutsDialog>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

/**
 * The letter keys switch heads the list. Turned off, every character shortcut's row is grey and says «выкл.»; ⌘ K
 * and the arrows are not touched. The switch is the browser's, so it is turned back on at the end.
 */
export const LetterKeysSwitchedOff: Story = {
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const toggle = await body.findByRole('switch', { name: new RegExp(m.letter_keys()) })
    await expect(toggle).toBeChecked()
    await expect(body.queryAllByText(m.letter_keys_off())).toHaveLength(0)
    await userEvent.click(toggle)
    try {
      await waitFor(() => expect(toggle).not.toBeChecked())
      const off = canvasElement.ownerDocument.querySelectorAll('[data-off]')
      await expect([...off].map((row) => row.querySelector('kbd')?.textContent)).toEqual(['T', 'W', 'M', 'L', 'N'])
      await expect(body.getAllByText(m.letter_keys_off())).toHaveLength(5)
    } finally {
      await userEvent.click(toggle)
    }
    await waitFor(() => expect(toggle).toBeChecked())
  },
}
