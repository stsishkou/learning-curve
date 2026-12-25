import { m } from '@lc/i18n/messages'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'

import { PullOfferBar } from './PullOfferBar'

const meta = {
  title: 'Planner/Features/PullOfferBar',
  component: PullOfferBar,
  args: {
    offer: { key: '2026-12-14T11:05:00.000Z', title: 'Ch 3: Fine-tuning (1/4)', calendar: 'hfllm', count: 12 },
    course: 'Hugging Face: LLM Course',
    onRebalance: fn(),
    onDismiss: fn(),
  },
} satisfies Meta<typeof PullOfferBar>

export default meta
type Story = StoryObj<typeof meta>

/**
 * After a take ahead: what was taken, and the question whether to re-balance the rest of its course. The button
 * only opens the re-balance with its preview; ✕ lets the offer go.
 */
export const OffersTheRestOfTheCourse: Story = {
  play: async ({ args, canvasElement }) => {
    const bar = within(canvasElement)
    const status = bar.getByRole('status')
    await expect(status).toHaveTextContent(m.pull_offer_title({ title: args.offer.title }))
    await expect(status).toHaveTextContent(m.pull_offer({ course: args.course, count: 12 }))
    await userEvent.click(bar.getByRole('button', { name: m.pull_offer_rebalance_course({ course: args.course }) }))
    await expect(args.onRebalance).toHaveBeenCalledTimes(1)
    await userEvent.click(bar.getByRole('button', { name: m.close() }))
    await expect(args.onDismiss).toHaveBeenCalledTimes(1)
  },
}

/** At 375 px the text wraps over the first lines and the buttons keep the last; nothing scrolls sideways. */
export const OnAPhone: Story = {
  decorators: [
    (Story) => (
      <div className="w-[343px]">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const bar = canvasElement.querySelector<HTMLElement>('[data-pull-offer]')
    if (!bar) throw new Error('no bar')
    await expect(bar.scrollWidth).toBeLessThanOrEqual(bar.clientWidth)
  },
}
