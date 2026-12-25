import { m } from '@lc/i18n/messages'
import { LEGACY_CHOICES } from '@lc/plan-domain/sync'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import type { CalendarSyncStatus } from '../model/source'
import { IntegrationsDialog } from './IntegrationsDialog'

const google: CalendarSyncStatus = {
  connection: 'google',
  provider: 'google',
  account: null,
  writable: true,
  configured: true,
  connectedAt: Date.UTC(2026, 10, 20, 9),
  calendars: 6,
  events: 148,
  inbox: [],
  lastRound: Date.UTC(2026, 10, 23, 10, 15),
  takenAt: null,
  error: null,
  errorCalendar: null,
  signInError: null,
  choices: LEGACY_CHOICES,
  choosing: false,
  reads: false,
  accountCalendars: [],
  readAt: null,
  readError: null,
  readFailed: [],
  readGone: [],
}
const outlook: CalendarSyncStatus = {
  ...google,
  connection: 'outlook',
  provider: 'outlook',
  configured: false,
  connectedAt: null,
}

const meta = {
  title: 'Planner/Features/IntegrationsDialog',
  component: IntegrationsDialog,
  parameters: { dialog: true, docs: { story: { inline: false, iframeHeight: 560 } } },
  args: {
    open: true,
    apps: [google, outlook],
    working: () => false,
    busy: { host: null },
    onExport: fn(),
    onApp: fn(),
    onAdd: fn(),
    onReview: fn(),
    onBusy: fn(),
    onClose: fn(),
  },
  argTypes: { apps: { control: false } },
} satisfies Meta<typeof IntegrationsDialog>

export default meta
type Story = StoryObj<typeof meta>

/** Google kept in sync, Outlook not set up yet; each row opens its own dialog. */
export const Default: Story = {
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await waitFor(() => expect(body.getByText(m.outlook_calendar())).toBeVisible())
    // Each heading says what its integrations do, and what they leave alone.
    await expect(body.getByText(m.integrations_sync_hint())).toBeVisible()
    await expect(body.getByText(m.integrations_one_way_hint())).toBeVisible()
    await userEvent.click(body.getByRole('button', { name: new RegExp(m.outlook_calendar()) }))
    await expect(args.onApp).toHaveBeenCalledWith('outlook')
    await userEvent.click(body.getByRole('button', { name: new RegExp(m.export_to_calendar()) }))
    await expect(args.onExport).toHaveBeenCalled()
  },
}

/** Edits from Outlook wait for a decision and Google needs a new sign-in: both rows say so. */
export const NeedsAttention: Story = {
  args: {
    apps: [
      { ...google, connectedAt: null, error: 'reconnect' },
      {
        ...outlook,
        configured: true,
        connectedAt: google.connectedAt,
        inbox: [{ id: 'a', uid: 'a', source: 'a', change: null, etag: '"1"', basis: 'b' }],
      },
    ],
  },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await waitFor(() => expect(body.getByText(m.integrations_waiting({ count: 1 }))).toBeVisible())
    await expect(body.getByText(m.integrations_attention())).toBeVisible()
    await userEvent.click(body.getByRole('button', { name: new RegExp(m.sync_review()) }))
    await expect(args.onReview).toHaveBeenCalled()
  },
}

/** Where the plan cannot change, only what goes one way is offered. */
export const ReadOnly: Story = { args: { apps: [], busy: undefined } }

/** A calendar name Outlook already has stopped its sync: the row asks for attention. */
export const NameTaken: Story = {
  args: {
    apps: [
      google,
      {
        ...outlook,
        configured: true,
        connectedAt: google.connectedAt,
        error: 'name-taken',
        errorCalendar: 'AI Journey',
      },
    ],
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await waitFor(() => expect(body.getByText(m.integrations_attention())).toBeVisible())
  },
}

/**
 * Two Outlook accounts, each a row named by its address, the work one waiting for its calendar choice; Outlook offers
 * another account, Google, not connected, offers its setup.
 */
export const SeveralAccounts: Story = {
  args: {
    apps: [
      { ...google, connectedAt: null, choosing: true },
      { ...outlook, account: 'me@outlook.example', configured: true, connectedAt: google.connectedAt, choosing: false },
      {
        ...outlook,
        connection: 'outlook-0a1b2c3d',
        account: 'work@example.com',
        configured: true,
        connectedAt: google.connectedAt,
        lastRound: null,
        choosing: true,
      },
    ],
  },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const work = `${m.outlook_calendar()} · work@example.com`
    await waitFor(() => expect(body.getByText(work)).toBeVisible())
    await expect(body.getByText(`${m.outlook_calendar()} · me@outlook.example`)).toBeVisible()
    await expect(body.getByText(m.integrations_choose())).toBeVisible()
    await userEvent.click(body.getByRole('button', { name: new RegExp(work) }))
    await expect(args.onApp).toHaveBeenCalledWith('outlook-0a1b2c3d')
    await expect(body.queryByText(m.integrations_add_account({ app: m.sync_app_google() }))).toBeNull()
    await userEvent.click(body.getByRole('button', { name: m.integrations_add_account({ app: m.sync_app_outlook() }) }))
    await expect(args.onAdd).toHaveBeenCalledWith('outlook')
  },
}

/** A connection that shows its account's own calendars in the planner says how many, after how it syncs. */
export const ShowsCalendars: Story = {
  args: {
    apps: [
      {
        ...google,
        reads: true,
        choices: { ...LEGACY_CHOICES, shown: ['me@gmail.example'] },
        accountCalendars: [{ id: 'me@gmail.example', name: 'me@gmail.example', color: '#039be5', main: true }],
        readAt: Date.UTC(2026, 11, 15, 6, 40),
      },
      outlook,
    ],
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await waitFor(() => expect(body.getByText(new RegExp(m.integrations_shown({ count: 1 })))).toBeVisible())
  },
}
