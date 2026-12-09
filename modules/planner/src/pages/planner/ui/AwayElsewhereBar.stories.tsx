import { m } from '@lc/i18n/messages'
import type { PlanEvent } from '@lc/plan-domain'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'

import { AwayElsewhereBar } from './AwayElsewhereBar'

const trip: PlanEvent = {
  uid: 'trip@story',
  calendar: 'certs',
  title: 'Командировка',
  start: '2026-12-19T00:00',
  end: '2026-12-20T00:00',
  description: '',
  kind: 'personal',
  availability: 'busy',
  allDay: true,
}

const meta = {
  title: 'Planner/Pages/AwayElsewhereBar',
  component: AwayElsewhereBar,
  args: { events: [trip], personal: 'Личное', busy: false, error: null, onMove: fn(), onKeep: fn() },
} satisfies Meta<typeof AwayElsewhereBar>

export default meta
type Story = StoryObj<typeof meta>

/** Time away kept in a course's calendar is offered a move to «Личное», by name; nothing moves unasked. */
export const OffersAMoveToPersonal: Story = {
  play: async ({ canvasElement, args }) => {
    const bar = within(canvasElement)
    await expect(bar.getByText('Командировка')).toBeVisible()
    await userEvent.click(bar.getByRole('button', { name: m.away_elsewhere_move({ name: 'Личное' }) }))
    await expect(args.onMove).toHaveBeenCalled()
    await userEvent.click(bar.getByRole('button', { name: m.away_elsewhere_keep() }))
    await expect(args.onKeep).toHaveBeenCalled()
  },
}
