import { m } from '@lc/i18n/messages'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import { UndoBar } from './UndoBar'

const pause = async (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const meta = {
  title: 'Planner/Page/UndoBar',
  component: UndoBar,
  args: { label: 'Moved “ADK: agents” to Thu, 3 Dec', hideAfter: 300, onUndo: fn(), onHistory: fn(), onDismiss: fn() },
} satisfies Meta<typeof UndoBar>

export default meta
type Story = StoryObj<typeof meta>

/** It floats over the page for a moment and then goes by itself: the Undo button of the toolbar stays. */
export const GoesByItself: Story = {
  play: async ({ args, canvasElement }) => {
    await expect(within(canvasElement).getByRole('status')).toBeVisible()
    await expect(args.onDismiss).not.toHaveBeenCalled()
    await waitFor(() => expect(args.onDismiss).toHaveBeenCalledOnce())
  },
}

/** While the pointer is on it, it waits: a person reaching for Undo is not raced. */
export const WaitsUnderThePointer: Story = {
  play: async ({ args, canvasElement }) => {
    const bar = within(canvasElement).getByRole('status')
    await userEvent.hover(bar)
    await pause(600)
    await expect(args.onDismiss).not.toHaveBeenCalled()
    await userEvent.unhover(bar)
    await waitFor(() => expect(args.onDismiss).toHaveBeenCalledOnce())
  },
}

/** Nor does it go while the keyboard is in it. */
export const WaitsWhileFocused: Story = {
  play: async ({ args, canvasElement }) => {
    const undo = within(canvasElement).getByRole('button', { name: m.undo() })
    undo.focus()
    await pause(600)
    await expect(args.onDismiss).not.toHaveBeenCalled()
    undo.blur()
    await waitFor(() => expect(args.onDismiss).toHaveBeenCalledOnce())
  },
}

/** What nobody asked for, such as changes taken from a calendar app, stays in the page until it is answered. */
export const StaysAsANotice: Story = {
  args: { notice: true },
  play: async ({ args, canvasElement }) => {
    const bar = within(canvasElement).getByRole('status')
    await pause(600)
    await expect(args.onDismiss).not.toHaveBeenCalled()
    await expect(getComputedStyle(bar.parentElement ?? bar).position).not.toBe('fixed')
  },
}

/**
 * One answer is one message: the live region is the bar's words, with what else the step brought (the close of the
 * day) read after them and not shown, and none of its buttons.
 */
export const OneMessageWithoutTheButtons: Story = {
  args: { label: 'Done: ADK: agents (1/3)', said: 'Done 3 of 3 · 3 h', hideAfter: 60_000 },
  play: async ({ canvasElement }) => {
    const said = within(canvasElement).getByRole('status')
    await expect(said).toHaveTextContent('Done: ADK: agents (1/3). Done 3 of 3 · 3 h')
    await expect(within(said).queryAllByRole('button')).toEqual([])
    await expect(within(said).getByText('. Done 3 of 3 · 3 h', { exact: false })).toHaveClass('sr-only')
  },
}
