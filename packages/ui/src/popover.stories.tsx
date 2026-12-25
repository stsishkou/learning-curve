import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import { Settings } from './icons'
import { Popover } from './popover'
import { Segmented } from './segmented'

const guide = fn()

function Display() {
  const [size, setSize] = useState<'s' | 'l'>('s')
  const [hints, setHints] = useState(false)
  return (
    <div className="grid gap-2 text-[0.84375rem]">
      <Segmented
        label="Text size"
        value={size}
        options={[
          { value: 's', label: 'Small' },
          { value: 'l', label: 'Large' },
        ]}
        onChange={setSize}
      />
      <button type="button" aria-pressed={hints} onClick={() => setHints(!hints)}>
        Hints
      </button>
      <button type="button" onClick={guide}>
        Guide
      </button>
    </div>
  )
}

const meta = {
  title: 'UI kit/Popover',
  component: Popover,
  parameters: { layout: 'centered', docs: { story: { inline: false, iframeHeight: 260 } } },
  args: { label: 'Display', icon: <Settings size={17} aria-hidden />, children: null },
  render: (args) => (
    <Popover {...args}>
      <Display />
    </Popover>
  ),
} satisfies Meta<typeof Popover>

export default meta
type Story = StoryObj<typeof meta>

const parts = (canvasElement: HTMLElement) => {
  const canvas = within(canvasElement)
  return { canvas, trigger: canvas.getByRole('button', { name: 'Display' }) }
}

/** A button that opens a small panel of controls under itself, with the focus on the first of them. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const { canvas, trigger } = parts(canvasElement)
    await userEvent.click(trigger)
    await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'true'))
    await waitFor(() => expect(canvas.getByRole('dialog', { name: 'Display' })).toBeVisible())
    await waitFor(() => expect(canvas.getByRole('button', { name: 'Small' })).toHaveFocus())
  },
}

/** A choice or a switch changes in place and leaves the panel open, so the next one is a press away. */
export const SwitchesKeepItOpen: Story = {
  play: async ({ canvasElement }) => {
    const { canvas, trigger } = parts(canvasElement)
    await userEvent.click(trigger)
    await userEvent.click(canvas.getByRole('button', { name: 'Large' }))
    await userEvent.click(canvas.getByRole('button', { name: 'Hints' }))
    await expect(canvas.getByRole('button', { name: 'Hints' })).toHaveAttribute('aria-pressed', 'true')
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')
  },
}

/** A button that goes somewhere else closes it, as a menu item does. */
export const ActionClosesIt: Story = {
  play: async ({ canvasElement }) => {
    const { canvas, trigger } = parts(canvasElement)
    await userEvent.click(trigger)
    await userEvent.click(canvas.getByRole('button', { name: 'Guide' }))
    await expect(guide).toHaveBeenCalled()
    await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'false'))
  },
}

/** Tab past its last control closes it: the panel does not hold the focus. */
export const TabLeaves: Story = {
  play: async ({ canvasElement }) => {
    const { canvas, trigger } = parts(canvasElement)
    await userEvent.click(trigger)
    await waitFor(() => expect(canvas.getByRole('button', { name: 'Small' })).toHaveFocus())
    // Large, Hints, Guide, then out.
    await userEvent.tab()
    await userEvent.tab()
    await userEvent.tab()
    await userEvent.tab()
    await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'false'))
  },
}

/** With a face the trigger shows its word and is named by what it shows; the label names the panel. */
export const WithAFace: Story = {
  args: { icon: undefined, face: <span>Calendars · 3</span> },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const trigger = canvas.getByRole('button', { name: 'Calendars · 3' })
    await expect(trigger).not.toHaveAttribute('aria-label')
    await userEvent.click(trigger)
    const panel = await canvas.findByRole('dialog', { name: 'Display' })
    await waitFor(() => expect(panel).toBeVisible())
  },
}

/** Low on the screen, the panel opens upward rather than running off its bottom. */
export const LowOnTheScreenItOpensUpward: Story = {
  render: (args) => (
    <div className="flex h-[90vh] items-end">
      <Popover {...args}>
        <Display />
      </Popover>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const { canvas, trigger } = parts(canvasElement)
    await userEvent.click(trigger)
    const panel = await canvas.findByRole('dialog', { name: 'Display' })
    await waitFor(() => expect(panel).toBeVisible())
    await expect(panel.getBoundingClientRect().bottom).toBeLessThanOrEqual(window.innerHeight)
    await expect(panel.getBoundingClientRect().bottom).toBeLessThanOrEqual(trigger.getBoundingClientRect().top)
  },
}

/** With `align="start"` the panel lines up with the trigger's start, for a trigger at the start of a bar. */
export const AlignedToTheStart: Story = {
  args: { align: 'start' },
  play: async ({ canvasElement }) => {
    const { canvas, trigger } = parts(canvasElement)
    await userEvent.click(trigger)
    const panel = await canvas.findByRole('dialog', { name: 'Display' })
    // The panel scales in from its centre: its edge is where it stays once the scale is done.
    await waitFor(() =>
      expect(Math.abs(panel.getBoundingClientRect().left - trigger.getBoundingClientRect().left)).toBeLessThan(2),
    )
  },
}

/**
 * In the middle of a short screen, a panel taller than either side's room opens where there is more and scrolls
 * inside, instead of running off the screen.
 */
export const ATallPanelFitsTheScreen: Story = {
  render: (args) => (
    <div className="flex h-[100dvh] items-center">
      <Popover {...args}>
        <div className="h-[150dvh]">
          <Display />
        </div>
      </Popover>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const { canvas, trigger } = parts(canvasElement)
    await userEvent.click(trigger)
    const panel = await canvas.findByRole('dialog', { name: 'Display' })
    await waitFor(() => expect(panel).toBeVisible())
    await waitFor(() => expect(panel.getBoundingClientRect().top).toBeGreaterThanOrEqual(0))
    await expect(panel.getBoundingClientRect().bottom).toBeLessThanOrEqual(window.innerHeight)
    await expect(panel.scrollHeight).toBeGreaterThan(panel.clientHeight)
  },
}
