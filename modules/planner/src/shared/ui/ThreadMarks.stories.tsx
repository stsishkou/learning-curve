import { calendarColor } from '@lc/ui'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect } from 'storybook/test'

import { ThreadMarks, type ThreadStop } from './ThreadMarks'

const RADIUS = 7

const card = (left: number): ThreadStop['box'] => ({ left, right: left + 120, top: 20, bottom: 60 })

const meta = {
  title: 'Planner/Shared/ThreadMarks',
  component: ThreadMarks,
  args: {
    radius: RADIUS,
    inset: 1,
    stops: [
      { box: card(20), label: '9', tied: false },
      { box: card(180), label: '10a', tied: false },
      { box: card(340), label: '10b', tied: true },
    ],
  },
  decorators: [
    (Story) => (
      <div className="relative h-24 w-[500px]" style={calendarColor('#2F5BEA')}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ThreadMarks>

export default meta
type Story = StoryObj<typeof meta>

/**
 * A label past two characters stretches its circle into a pill that holds it, and only the link into a sitting tied
 * to the one before it is dashed.
 */
export const LongLabelsStayInside: Story = {
  play: async ({ canvasElement }) => {
    const marks = [...canvasElement.querySelectorAll('rect')]
    const texts = [...canvasElement.querySelectorAll('text')]
    await expect(texts.map((t) => t.textContent)).toEqual(['9', '10a', '10b'])
    await expect(marks.map((mark) => mark.getBoundingClientRect().width > 2 * RADIUS + 2)).toEqual([false, true, true])
    const inside = texts.map((text, i) => {
      const glyphs = text.getBoundingClientRect()
      const mark = marks[i]?.getBoundingClientRect()
      return mark !== undefined && glyphs.left >= mark.left && glyphs.right <= mark.right
    })
    await expect(inside).toEqual([true, true, true])
    const links = [...canvasElement.querySelectorAll('[data-thread-link]')]
    await expect(links.map((link) => link.hasAttribute('stroke-dasharray'))).toEqual([false, true])
  },
}
