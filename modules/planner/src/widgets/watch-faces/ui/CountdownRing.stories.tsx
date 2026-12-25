import { fixturePlan } from '@lc/plan-domain/fixtures'
import { calendarColor } from '@lc/ui'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'

import { CountdownRing } from './CountdownRing'

const meta = {
  title: 'Planner/Widgets/CountdownRing',
  component: CountdownRing,
  args: { left: 0.4, session: 0.6, tone: 'work', className: 'w-[240px]' },
  argTypes: { children: { control: false } },
  render: (args) => (
    <div style={calendarColor(fixturePlan.calendars[0]?.color)}>
      <CountdownRing {...args}>
        <b className="font-display text-[2.5rem] tabular-nums">10:00</b>
      </CountdownRing>
    </div>
  ),
} satisfies Meta<typeof CountdownRing>

export default meta
type Story = StoryObj<typeof meta>

const arc = (root: HTMLElement, name: string) => root.querySelector<SVGCircleElement>(`[data-arc="${name}"]`)
/** The drawn share of an arc, from its dashes */
const share = (circle: SVGCircleElement | null) => {
  const [dash = 0, whole = 1] = (circle?.getAttribute('stroke-dasharray') ?? '').split(' ').map(Number)
  return dash / whole
}

/** The thick arc is what is left of the block, the thin one the session done; the digits sit in the middle. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    await expect(share(arc(canvasElement, 'block'))).toBeCloseTo(0.4)
    await expect(share(arc(canvasElement, 'session'))).toBeCloseTo(0.6)
    const ring = canvasElement.querySelector('svg')?.getBoundingClientRect()
    const digits = within(canvasElement).getByText('10:00').getBoundingClientRect()
    await expect(digits.left).toBeGreaterThan(ring?.left ?? 0)
    await expect(digits.right).toBeLessThan(ring?.right ?? 0)
  },
}

/** A rest runs out in the colour of what is done. */
export const Rest: Story = {
  args: { tone: 'rest' },
  play: async ({ canvasElement }) => {
    await expect(arc(canvasElement, 'block')).toHaveClass('stroke-done')
  },
}

/** A block that has run out leaves the track alone: no dot where the arc ended. */
export const RunOut: Story = {
  args: { left: 0, session: 1 },
  play: async ({ canvasElement }) => {
    await expect(arc(canvasElement, 'block')).toBeNull()
  },
}
