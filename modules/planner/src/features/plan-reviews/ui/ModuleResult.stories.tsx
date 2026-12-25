import { fmtDuration } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { asRead } from '@lc/ui/testing'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'

import { ModuleResult } from './ModuleResult'

const review = (start: string, n: number) => ({
  calendar: 'certs',
  title: `GE Agent Dev — Повтор: ADK: агенты, инструменты, runner (${n}/3)`,
  description: '',
  start,
  end: start.replace(':00', ':30'),
  availability: 'busy' as const,
})

const meta = {
  title: 'Planner/Features/ModuleResult',
  component: ModuleResult,
  args: {
    offer: {
      key: 'certs\nGE Agent Dev — ADK: агенты, инструменты, runner',
      calendar: 'certs',
      title: 'ADK: агенты, инструменты, runner',
      reviews: [review('2026-11-26T14:00', 1), review('2026-11-28T13:00', 2), review('2026-12-02T14:00', 3)],
    },
    more: 0,
    onPlan: fn(),
    onDismiss: fn(),
  },
} satisfies Meta<typeof ModuleResult>

export default meta
type Story = StoryObj<typeof meta>

const NUMBERS = {
  calendar: 'certs',
  title: 'ADK: агенты, инструменты, runner',
  sessions: 8,
  done: 8,
  logged: 8,
  planned: 8,
  spent: 7 + 5 / 60,
  ratio: (7 + 5 / 60) / 8,
  added: 0,
  unfinished: 0,
}

/**
 * Shown once every session of a module is done, led by what it took: its sessions and its logged hours against the
 * plan. Reviews one, three and seven days later stay its action, sent as one `reviews.plan` change.
 */
export const Default: Story = {
  args: { numbers: NUMBERS },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(
      canvas.getByText(
        asRead(
          m.module_result({
            title: NUMBERS.title,
            sessions: m.module_result_sessions({ count: 8 }),
            time: m.module_result_spent({
              spent: fmtDuration((7 * 60 + 5) * 60_000),
              planned: fmtDuration(8 * 3_600_000),
            }),
          }),
        ),
        { exact: false },
      ),
    ).toBeInTheDocument()
    await userEvent.click(canvas.getByRole('button', { name: m.reviews_plan() }))
    await expect(args.onPlan).toHaveBeenCalled()
    await userEvent.click(canvas.getByRole('button', { name: m.reviews_decline() }))
    await expect(args.onDismiss).toHaveBeenCalled()
  },
}

/** A session without a time leaves the hours to the plan alone. */
export const PlanAloneWithoutEveryTime: Story = {
  args: { numbers: { ...NUMBERS, logged: 6, spent: 5, ratio: null } },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText(asRead(m.module_result_planned({ planned: fmtDuration(8 * 3_600_000) })), {
        exact: false,
      }),
    ).toBeInTheDocument()
  },
}

/** Other finished modules wait their turn: the bar offers one at a time. */
export const MoreWaiting: Story = { args: { more: 2 } }

const longTitle =
  'ADK: агенты, инструменты, runner, сессии, память, артефакты, колбэки, оценка и развёртывание на Agent Engine'

/** From a tablet up the offer is one line, however long the module's name: the whole sentence is its tooltip. */
export const OneLineFromMd: Story = {
  globals: { viewport: { value: 'desktop', isRotated: false } },
  decorators: [
    (Story) => (
      <div style={{ width: 700 }}>
        <Story />
      </div>
    ),
  ],
  args: { offer: { ...meta.args.offer, title: longTitle } },
  play: async ({ canvasElement }) => {
    const text = canvasElement.querySelector<HTMLElement>('span[data-tip]')
    await expect(text?.parentElement?.getBoundingClientRect().height).toBeLessThanOrEqual(24)
    await expect(text?.dataset.tip).toContain(m.module_result_bare({ title: longTitle }))
    await expect(text?.dataset.tip).toBe(text?.textContent)
  },
}
