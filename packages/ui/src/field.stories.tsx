import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'

import { FIELD, INPUT } from './field'

const meta = {
  title: 'UI kit/Field classes',
  parameters: {
    docs: {
      description: {
        component:
          'Form controls stay native. `FIELD` is the class string of a `<label>` that wraps its control, `INPUT` the one of the control itself: an input, a select or a textarea.',
      },
    },
  },
} satisfies Meta

export default meta

export const Form: StoryObj = {
  render: () => (
    <form className="grid max-w-[420px] gap-3">
      <label className={FIELD}>
        Title
        <input className={INPUT} defaultValue="GE Agent Dev — ADK: tools" />
      </label>
      <label className={FIELD}>
        Calendar
        <select className={INPUT} defaultValue="certs">
          <option value="certs">Gemini Certs</option>
          <option value="pypy">Practical Python</option>
        </select>
      </label>
      <label className={FIELD}>
        Starts
        <input className={INPUT} type="datetime-local" defaultValue="2026-12-02T12:00" />
      </label>
      <label className={FIELD}>
        Description
        <textarea className={INPUT} rows={3} defaultValue="Done: the agent calls its own tool." />
      </label>
    </form>
  ),
}

/**
 * A utility next to `INPUT` overrides the field's own size, width and colour, whatever order Tailwind writes them in:
 * a small select keeps its line inside its 32 px.
 */
export const UtilitiesWinOverTheField: StoryObj = {
  render: () => (
    <div className="grid justify-items-start gap-2">
      <label className={FIELD}>
        Rhythm
        <select className={`${INPUT} h-8 w-auto bg-surface py-0 text-[0.8125rem]`} defaultValue="keep">
          <option value="keep">As now, to Mon 22 Feb</option>
          <option value="one">One a day</option>
        </select>
      </label>
      <span className="bg-surface px-2 text-[0.8125rem] text-muted">bg-surface</span>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const select = canvas.getByRole('combobox', { name: 'Rhythm' })
    const style = getComputedStyle(select)
    await expect([style.paddingTop, style.paddingBottom, style.fontSize]).toEqual(['0px', '0px', '13px'])
    await expect(style.backgroundColor).toBe(getComputedStyle(canvas.getByText('bg-surface')).backgroundColor)
    await expect(select.getBoundingClientRect().width).toBeLessThan(canvasElement.getBoundingClientRect().width / 2)
    await expect(select.clientHeight).toBeGreaterThanOrEqual(
      Number.parseFloat(style.lineHeight) || 1.2 * Number.parseFloat(style.fontSize),
    )
  },
}
