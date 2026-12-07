import { fixturePlan } from '@lc/plan-domain/fixtures'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, waitFor } from 'storybook/test'

import { COLUMNS, ROWS } from '../model/strip'
import { SandStrip } from './SandStrip'

const meta = {
  title: 'Planner/Widgets/SandStrip',
  component: SandStrip,
  args: { share: 0.5, color: fixturePlan.calendars[0]?.color, className: 'h-[30px] w-[420px]' },
} satisfies Meta<typeof SandStrip>

export default meta
type Story = StoryObj<typeof meta>

const canvasOf = (root: HTMLElement) => {
  const canvas = root.querySelector('canvas')
  if (!canvas) throw new Error('No canvas')
  return canvas
}
const pixel = (canvas: HTMLCanvasElement, x: number, y: number) => [
  ...(canvas.getContext('2d')?.getImageData(x, y, 1, 1).data ?? []),
]
/** Sand is drawn opaque, the empty strip as a veil of the ink */
const sandAt = (canvas: HTMLCanvasElement, x: number, y: number) => pixel(canvas, x, y)[3] === 255

/** Half the session: sand from the left to the middle, on whole device pixels as the hourglass is. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = canvasOf(canvasElement)
    await waitFor(() => expect(sandAt(canvas, 2, ROWS - 1)).toBe(true))
    await expect(sandAt(canvas, COLUMNS - 2, ROWS - 1)).toBe(false)
    const { width, height } = canvas.getBoundingClientRect()
    await expect(Number.isInteger((width / COLUMNS) * window.devicePixelRatio)).toBe(true)
    await expect(height / ROWS).toBe(width / COLUMNS)
  },
}

/** The earlier sittings of a session come first, paler than the sand of this one. */
export const AfterAnEarlierSitting: Story = {
  args: { share: 0.6, before: 0.3 },
  play: async ({ canvasElement }) => {
    const canvas = canvasOf(canvasElement)
    await waitFor(() => expect(sandAt(canvas, 2, ROWS - 1)).toBe(true))
    await expect(sandAt(canvas, 40, ROWS - 1)).toBe(true)
    await expect(pixel(canvas, 2, ROWS - 1)).not.toEqual(pixel(canvas, 40, ROWS - 1))
  },
}

/** A green mark is the next break, a grey one where sessions like this usually end. */
export const BreakAndTypicalLength: Story = {
  args: { share: 0.2, breakAt: 0.4, typical: 0.9 },
  play: async ({ canvasElement }) => {
    const canvas = canvasOf(canvasElement)
    await waitFor(() => expect(canvasElement.querySelector('[data-tick="break"]')).not.toBeNull())
    const box = canvas.getBoundingClientRect()
    const at = (name: string) => {
      const tick = canvasElement.querySelector(`[data-tick="${name}"]`)?.getBoundingClientRect()
      return tick ? (tick.left + tick.width / 2 - box.left) / box.width : -1
    }
    await expect(at('break')).toBeCloseTo(0.4, 1)
    await expect(at('typical')).toBeCloseTo(0.9, 1)
  },
}

/** Past the plan the strip is full and its sand turns the colour of today's line. */
export const OverThePlan: Story = {
  args: { share: 1, over: true },
  play: async ({ canvasElement }) => {
    const canvas = canvasOf(canvasElement)
    await waitFor(() => expect(sandAt(canvas, COLUMNS - 1, 0)).toBe(true))
    const [red = 0, green = 0] = pixel(canvas, COLUMNS - 1, ROWS - 1)
    await expect(red).toBeGreaterThan(green * 1.5)
  },
}

/** In a narrow box the cells shrink, still on whole device pixels. */
export const Narrow: Story = { args: { className: 'h-[30px] w-[250px]' } }
