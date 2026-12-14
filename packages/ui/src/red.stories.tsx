import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect } from 'storybook/test'

import { contrast, paintedRgb } from './testing'

/** The grounds red text sits on: the surfaces, the red tint of a warning, and the focus tints of a busy day. */
const GROUNDS = [
  'var(--bg)',
  'var(--surface)',
  'var(--surface-2)',
  'color-mix(in srgb, var(--today) 14%, var(--surface))',
  'color-mix(in srgb, var(--focus) 25%, var(--surface))',
]

function Red() {
  return (
    <div className="grid gap-2 text-[13px]">
      {GROUNDS.map((ground) => (
        <p key={ground} className="rounded-md px-2 py-1 font-semibold text-today-ink" style={{ background: ground }}>
          <span data-ground>{ground}</span>
        </p>
      ))}
      <p className="w-fit rounded-full bg-today px-2 py-1 font-semibold text-surface" data-fill>
        surface on red
      </p>
      <p className="flex gap-2">
        {['var(--bg)', 'var(--surface)', 'var(--surface-2)'].map((ground) => (
          <i key={ground} className="block size-6 p-1.5" style={{ background: ground }} data-mark-ground>
            <b className="block size-3 rounded-full bg-today" />
          </i>
        ))}
      </p>
    </div>
  )
}

const meta = {
  title: 'UI kit/Red',
  component: Red,
  parameters: {
    docs: {
      description: {
        component:
          'Red says act: now, late and missed. `--today-ink` is its text, at 4.5:1 or more on every ground it sits on; `--today` is its fill and mark, carrying text in the surface colour at 4.5:1 and keeping 3:1 on every surface.',
      },
    },
  },
} satisfies Meta<typeof Red>

export default meta
type Story = StoryObj<typeof meta>

const painted = (el: Element, property: 'color' | 'backgroundColor') => paintedRgb(getComputedStyle(el)[property])

/** Red text reads at 4.5:1 on each ground, and a red mark keeps 3:1 on each surface, in the theme the run uses. */
export const RedKeepsItsContrast: Story = {
  play: async ({ canvasElement }) => {
    for (const label of canvasElement.querySelectorAll('[data-ground]')) {
      const row = label.parentElement
      if (!row) continue
      await expect(
        contrast(painted(row, 'color'), painted(row, 'backgroundColor')),
        label.textContent,
      ).toBeGreaterThanOrEqual(4.5)
    }
    const fill = canvasElement.querySelector('[data-fill]')
    if (fill) {
      await expect(contrast(painted(fill, 'color'), painted(fill, 'backgroundColor'))).toBeGreaterThanOrEqual(4.5)
    }
    for (const ground of canvasElement.querySelectorAll('[data-mark-ground]')) {
      const mark = ground.firstElementChild
      if (!mark) continue
      await expect(
        contrast(painted(mark, 'backgroundColor'), painted(ground, 'backgroundColor')),
      ).toBeGreaterThanOrEqual(3)
    }
  },
}
