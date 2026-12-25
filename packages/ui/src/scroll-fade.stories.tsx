import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, waitFor } from 'storybook/test'

// Rows that take focus, as in the panels that use the fade: the keyboard reaches the box through them.
const rows = (count: number) =>
  Array.from({ length: count }, (_, i) => (
    <li key={i} className="border-b border-line-soft">
      <button type="button" className="w-full py-2 text-left text-[0.84375rem]">
        Занятие {i + 1}
      </button>
    </li>
  ))

/**
 * `lc-scroll-fade` on a box that scrolls up and down fades its content at an edge with more beyond it, and only
 * there: a box whose content fits does not fade, and the end the person has scrolled to stops fading.
 */
const meta = {
  title: 'UI kit/Scroll fade',
  render: ({ count }: { count: number }) => (
    <div
      data-scroller
      className="lc-scroll-fade h-48 w-64 overflow-y-auto rounded-2xl border border-line bg-surface px-4"
    >
      <ul>{rows(count)}</ul>
    </div>
  ),
  args: { count: 20 },
} satisfies Meta<{ count: number }>

export default meta
type Story = StoryObj<typeof meta>

const scrollerOf = (root: HTMLElement) => {
  const el = root.querySelector<HTMLElement>('[data-scroller]')
  if (!el) throw new Error('no scroller')
  return el
}
const fade = (el: HTMLElement, edge: 'start' | 'end') =>
  Number.parseFloat(getComputedStyle(el).getPropertyValue(`--lc-fade-${edge}`))

/** At the top, only the bottom fades; scrolled to the bottom, only the top does. */
export const MoreBelow: Story = {
  play: async ({ canvasElement }) => {
    const el = scrollerOf(canvasElement)
    await waitFor(() => expect(fade(el, 'end')).toBeGreaterThan(0))
    await expect(fade(el, 'start')).toBe(0)
    el.scrollTop = el.scrollHeight
    await waitFor(() => expect(fade(el, 'end')).toBe(0))
    await expect(fade(el, 'start')).toBeGreaterThan(0)
  },
}

/** Content that fits does not fade at all. */
export const Fits: Story = {
  args: { count: 3 },
  play: async ({ canvasElement }) => {
    const el = scrollerOf(canvasElement)
    await expect(el.scrollHeight).toBeLessThanOrEqual(el.clientHeight)
    await expect(fade(el, 'start')).toBe(0)
    await expect(fade(el, 'end')).toBe(0)
  },
}
