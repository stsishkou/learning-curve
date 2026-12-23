import { m } from '@lc/i18n/messages'
import { DAY, HOUR, nowMinsk, startOfDay, toLocalString, type Plan } from '@lc/plan-domain'
import { fixturePlan } from '@lc/plan-domain/fixtures'
import type { PlanShare } from '@lc/plan-domain/ics'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import type { ShareSource } from './ShareAddresses'
import { ShareDialog } from './ShareDialog'

const noon = startOfDay(nowMinsk()) + DAY + 12 * HOUR
/** A doctor's visit tomorrow by the real clock, which the preview reads */
const plan: Plan = {
  ...fixturePlan,
  events: [
    {
      uid: 'doctor',
      calendar: 'personal',
      title: 'Кардиолог',
      start: toLocalString(noon),
      end: toLocalString(noon + HOUR),
      description: '',
      kind: 'personal',
      availability: 'busy',
    },
  ],
}

/** Keeps the addresses the way the server does, with a counter for the secrets. */
function memorySource(): ShareSource {
  let shares: PlanShare[] = []
  let made = 0
  const key = () => `secret-${(made += 1)}`
  const set = (next: PlanShare[]): Promise<PlanShare[]> => {
    shares = next
    return Promise.resolve(next)
  }
  return {
    list: fn(() => Promise.resolve(shares)),
    save: fn(({ id, ...share }: Parameters<ShareSource['save']>[0]) =>
      set(
        id === undefined
          ? [...shares, { ...share, id: `id-${made}`, key: key(), created: 0 }]
          : shares.map((one) => (one.id === id ? { ...one, ...share } : one)),
      ),
    ),
    renew: fn((id: string) => set(shares.map((one) => (one.id === id ? { ...one, key: key() } : one)))),
    remove: fn((id: string) => set(shares.filter((one) => one.id !== id))),
    addressOf: (secret) => `https://plan.example/api/shared/${secret}.ics`,
  }
}

const meta = {
  title: 'Calendar export/ShareDialog',
  component: ShareDialog,
  parameters: { docs: { story: { inline: false, iframeHeight: 720 } } },
  args: { plan, open: true, source: memorySource(), onClose: fn() },
  argTypes: { plan: { control: false }, source: { control: false } },
} satisfies Meta<typeof ShareDialog>

export default meta
type Story = StoryObj<typeof meta>

/** Nobody has an address yet. */
export const Default: Story = {}

/**
 * A new address says only when the person is busy. What a subscriber sees stands under the levels and follows them,
 * and a new secret is given only after saying what it breaks.
 */
export const AnAddressStartsBusyOnly: Story = {
  args: { source: memorySource() },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const add = await body.findByRole('button', { name: m.share_add() })
    // The dialog grows in: its content is visible once that is over.
    await waitFor(() => expect(add).toBeVisible())
    await waitFor(() => expect(add).toBeEnabled())
    await userEvent.click(add)
    const preview = within(await body.findByRole('region', { name: m.share_preview() }))
    await expect(preview.getByText(m.share_word_busy())).toBeVisible()
    await expect(preview.queryByText('Кардиолог')).toBeNull()
    await expect(body.getByRole('textbox', { name: m.share_name() })).toHaveValue(m.share_name_default())

    const outside = within(body.getByRole('group', { name: m.calendars_outside() }))
    await userEvent.click(outside.getByRole('button', { name: m.share_level_kind() }))
    await expect(await preview.findByText(m.share_word_personal())).toBeVisible()
    await userEvent.click(outside.getByRole('button', { name: m.share_level_none() }))
    await expect(await preview.findByText(m.share_preview_none())).toBeVisible()
    await userEvent.click(outside.getByRole('button', { name: m.share_level_full() }))
    await expect(await preview.findByText('Кардиолог')).toBeVisible()

    await expect(body.getByText('https://plan.example/api/shared/secret-1.ics')).toBeVisible()
    await userEvent.click(body.getByRole('button', { name: m.share_renew() }))
    await expect(body.getByRole('alert')).toHaveTextContent(m.share_renew_ask())
    await userEvent.click(within(body.getByRole('alert')).getByRole('button', { name: m.share_renew() }))
    await expect(await body.findByText('https://plan.example/api/shared/secret-2.ics')).toBeVisible()
  },
}
