import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, within } from 'storybook/test'

import { TextSizeSwitch } from './text-size'

const clear = () => {
  localStorage.removeItem('lc-text-size')
  document.documentElement.removeAttribute('data-text-size')
}

const meta = {
  title: 'UI kit/TextSize',
  component: TextSizeSwitch,
  args: { label: 'Text size', names: ['Default', 'Large', 'Larger'] },
  beforeEach: () => {
    clear()
    return clear
  },
  render: (args) => (
    <div className="grid gap-3 p-6">
      <TextSizeSwitch {...args} />
      <p className="text-[0.9375rem]" data-sample>
        A sentence set in rem, as the app's text is. <small data-small>A small note.</small>
      </p>
    </div>
  ),
} satisfies Meta<typeof TextSizeSwitch>

export default meta
type Story = StoryObj<typeof meta>

const sizeOf = (el: Element) => Number.parseFloat(getComputedStyle(el).fontSize)

/**
 * A step scales every rem-sized text by its share of the browser's own size, and is kept in this browser: the next
 * visit opens at it, and the default step keeps nothing.
 */
export const ScalesTextAndIsRemembered: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    const sample = canvasElement.querySelector('[data-sample]')
    if (!sample) throw new Error('no sample')
    const base = sizeOf(sample)
    await userEvent.click(canvas.getByRole('button', { name: args.names[1] }))
    await expect(canvas.getByRole('button', { name: args.names[1] })).toHaveAttribute('aria-pressed', 'true')
    await expect(sizeOf(sample)).toBeCloseTo(base * 1.125, 2)
    const small = canvasElement.querySelector('[data-small]')
    if (!small) throw new Error('no small')
    await expect(sizeOf(small)).toBe(sizeOf(sample))
    await expect(localStorage.getItem('lc-text-size')).toBe('large')
    await userEvent.click(canvas.getByRole('button', { name: args.names[2] }))
    await expect(sizeOf(sample)).toBeCloseTo(base * 1.25, 2)
    await expect(document.documentElement).toHaveAttribute('data-text-size', 'larger')
    await userEvent.click(canvas.getByRole('button', { name: args.names[0] }))
    await expect(sizeOf(sample)).toBeCloseTo(base, 2)
    await expect(localStorage.getItem('lc-text-size')).toBeNull()
  },
}

/** A visit that finds a step stored opens at it, without a press. */
export const OpensAtTheRememberedStep: Story = {
  beforeEach: () => {
    localStorage.setItem('lc-text-size', 'larger')
    return clear
  },
  play: async ({ canvasElement, args }) => {
    await expect(within(canvasElement).getByRole('button', { name: args.names[2] })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(document.documentElement).toHaveAttribute('data-text-size', 'larger')
  },
}
