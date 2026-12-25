import { m } from '@lc/i18n/messages'
import { LEGACY_CHOICES } from '@lc/plan-domain/sync'
import { asRead } from '@lc/ui/testing'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import type { CalendarSyncStatus } from '../model/source'
import { CalendarSyncDialog } from './CalendarSyncDialog'

const fresh: CalendarSyncStatus = {
  connection: 'google',
  provider: 'google',
  account: null,
  writable: true,
  configured: false,
  connectedAt: null,
  calendars: 0,
  events: 0,
  inbox: [],
  lastRound: null,
  takenAt: null,
  error: null,
  errorCalendar: null,
  signInError: null,
  choices: { calendars: {}, sendNew: true, saved: false, shown: [] },
  choosing: true,
  reads: false,
  accountCalendars: [],
  readAt: null,
  readError: null,
  readFailed: [],
  readGone: [],
}
/** An Outlook account's own calendars, as a read lists them */
const OWN = [
  { id: 'AAMk-main', name: 'Calendar', color: '#0078d4', main: true },
  { id: 'AAMk-birthdays', name: 'Birthdays', color: '#e3008c', main: false },
  { id: 'AAMk-holidays', name: 'Праздники Беларуси', color: null, main: false },
]
const connected: CalendarSyncStatus = {
  ...fresh,
  account: 'me@gmail.example',
  choices: LEGACY_CHOICES,
  choosing: false,
  configured: true,
  connectedAt: Date.UTC(2026, 10, 20, 9),
  calendars: 6,
  events: 148,
  lastRound: Date.UTC(2026, 10, 23, 10, 15),
}
const outlook: CalendarSyncStatus = { ...fresh, connection: 'outlook', provider: 'outlook', reads: true }
/** The plan's calendars, as the choice lists them */
const PLAN_CALENDARS = [
  { id: 'python', name: 'Practical Python' },
  { id: 'agents', name: 'AI Journey' },
  { id: 'llm', name: 'Hugging Face: LLM Course' },
  { id: 'personal', name: 'Личное' },
]
/** A second Outlook account, signed in a moment ago: its choice waits to be saved */
const work: CalendarSyncStatus = {
  ...outlook,
  connection: 'outlook-0a1b2c3d',
  account: 'work@example.com',
  configured: true,
  connectedAt: Date.UTC(2026, 11, 10, 9),
  accountCalendars: OWN,
  readAt: Date.UTC(2026, 11, 10, 9),
}
/** The first Outlook account, connected and syncing, which reads its own calendars with the same sign-in */
const reading: CalendarSyncStatus = {
  ...connected,
  connection: 'outlook',
  provider: 'outlook',
  account: 'me@outlook.example',
  reads: true,
  accountCalendars: OWN,
  readAt: Date.UTC(2026, 11, 15, 6, 40),
}
const CALLBACK = '/api/google/callback'
/** The JSON Google offers when a client is made */
const clientFile = (kind: 'web' | 'installed', redirect: string) =>
  JSON.stringify({
    [kind]: { client_id: 'client.apps.googleusercontent.com', client_secret: 'secret', redirect_uris: [redirect] },
  })

const meta = {
  title: 'Planner/Features/CalendarSyncDialog',
  component: CalendarSyncDialog,
  parameters: { dialog: true, docs: { story: { inline: false, iframeHeight: 720 } } },
  args: {
    open: true,
    status: fresh,
    // A fragment: saving the client goes on to it without leaving the story.
    connectUrl: '#connect',
    planCalendars: PLAN_CALENDARS,
    callbackPath: CALLBACK,
    ended: null,
    working: false,
    error: '',
    onSaveClient: fn(async () => {}),
    onSync: fn(),
    onSaveChoices: fn(async () => {}),
    onDisconnect: fn(async () => {}),
    onClose: fn(),
  },
  argTypes: { status: { control: false } },
} satisfies Meta<typeof CalendarSyncDialog>

export default meta
type Story = StoryObj<typeof meta>

/**
 * Google, nothing set up yet: each step opens its page of Google's console and gives the value to paste there. The
 * client's JSON pasted into the ID field fills both fields, and saving goes on to Google's sign-in.
 */
export const NotSetUp: Story = {
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await waitFor(() => expect(body.getByRole('link', { name: m.google_link_api() })).toBeVisible())
    await expect(body.getByRole('link', { name: m.google_link_api() })).toHaveAttribute(
      'href',
      'https://console.cloud.google.com/flows/enableapi?apiid=calendar-json.googleapis.com',
    )
    const callback = `${window.location.origin}${CALLBACK}`
    await expect(body.getByText(callback)).toBeVisible()
    await userEvent.click(body.getByLabelText(m.sync_client_id()))
    await userEvent.paste(clientFile('web', callback))
    await expect(body.getByLabelText(m.sync_client_id())).toHaveValue('client.apps.googleusercontent.com')
    await expect(body.queryByRole('alert')).toBeNull()
    await userEvent.click(body.getByRole('button', { name: m.sync_save_connect() }))
    await expect(args.onSaveClient).toHaveBeenCalledWith('client.apps.googleusercontent.com', 'secret')
  },
}

/** A client file that would not work here says so before Google refuses the sign-in. */
export const WrongClientFile: Story = {
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const input = await waitFor(() => body.getByLabelText(m.google_load_file()))
    await userEvent.upload(input, new File([clientFile('web', 'http://example.test/cb')], 'client.json'))
    await waitFor(() => expect(body.getByText(m.google_file_redirect())).toBeVisible())
    await userEvent.upload(input, new File([clientFile('installed', 'http://localhost')], 'client.json'))
    await waitFor(() => expect(body.getByText(m.google_file_desktop())).toBeVisible())
    await userEvent.upload(input, new File(['{}'], 'other.json'))
    await waitFor(() => expect(body.getByText(m.google_file_wrong())).toBeVisible())
  },
}

/** Outlook, nothing set up yet: the steps go through Microsoft Entra, where the app is registered. */
export const OutlookNotSetUp: Story = {
  args: { status: outlook, callbackPath: '/api/outlook/callback' },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await waitFor(() => expect(body.getByRole('link', { name: m.outlook_link_register() })).toBeVisible())
    await expect(body.getByText(`${window.location.origin}/api/outlook/callback`)).toBeVisible()
    await expect(body.getByText(m.outlook_step_register_fix())).toBeVisible()
    await userEvent.type(body.getByLabelText(m.sync_client_id()), '00000000-0000-0000-0000-000000000000')
    await userEvent.type(body.getByLabelText(m.sync_client_secret()), 'secret')
    await userEvent.click(body.getByRole('button', { name: m.sync_save_connect() }))
    await expect(args.onSaveClient).toHaveBeenCalledWith('00000000-0000-0000-0000-000000000000', 'secret')
  },
}

/** A client is saved: signing in to the app is one link away. */
export const ReadyToConnect: Story = {
  args: { status: { ...fresh, configured: true } },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await expect(body.getByRole('link', { name: m.sync_connect({ app: m.sync_app_google() }) })).toHaveAttribute(
      'href',
      '#connect',
    )
    await expect(body.queryByLabelText(m.sync_client_id())).toBeNull()
  },
}

/** The person cancelled on the app's sign-in page. */
export const SignInCancelled: Story = {
  args: { status: { ...outlook, configured: true }, ended: 'denied' },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await waitFor(() => expect(body.getByText(m.sync_denied({ app: m.sync_app_outlook() }))).toBeVisible())
  },
}

/** Connected: what the sync holds, and what deleting and disconnecting do, a click away. */
export const Connected: Story = {
  args: { status: connected },
  play: async ({ args, canvasElement }) => {
    const app = m.sync_app_google()
    const body = within(canvasElement.ownerDocument.body)
    await waitFor(() => expect(body.getByText(m.sync_counts({ calendars: 6, events: 148 }))).toBeVisible())
    await expect(body.getByText(asRead(m.sync_safe_event({ app })))).not.toBeVisible()
    await userEvent.click(body.getByText(m.sync_safe_title()))
    await expect(body.getByText(asRead(m.sync_safe_event({ app })))).toBeVisible()
    await expect(body.getByText(m.sync_safe_planner({ app }))).toBeVisible()
    await userEvent.click(body.getByRole('button', { name: m.sync_sync_now() }))
    await expect(args.onSync).toHaveBeenCalled()
  },
}

/** Outlook already has a calendar named like one of the plan's: the note names it and says what to do. */
export const NameTaken: Story = {
  args: {
    status: {
      ...connected,
      connection: 'outlook',
      provider: 'outlook',
      account: 'me@outlook.example',
      error: 'name-taken',
      errorCalendar: 'AI Journey',
    },
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    // The connection that stopped is named by its account: another account of Outlook goes on.
    const note = m.sync_problem_name_taken({ app: `${m.sync_app_outlook()} · me@outlook.example`, name: 'AI Journey' })
    await waitFor(() => expect(body.getByText(note)).toBeVisible())
  },
}

/** The app registration lets in one directory only: the note says where to change that, and the way round. */
export const OutlookOneDirectory: Story = {
  args: { status: { ...outlook, configured: true }, ended: 'one-directory' },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await waitFor(() => expect(body.getByText(m.outlook_problem_one_directory())).toBeVisible())
    await expect(body.getByRole('link', { name: m.outlook_link_apps() })).toBeVisible()
  },
}

/** The secret's ID was pasted for the secret: the note says to paste the Value. */
export const OutlookSecretId: Story = {
  args: { status: { ...outlook, configured: true }, ended: 'secret-id' },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await waitFor(() => expect(body.getByText(m.outlook_problem_secret_id())).toBeVisible())
  },
}

/** A refusal the planner has no advice for shows the app's own words, which the server kept. */
export const SignInFailedWithReason: Story = {
  args: { status: { ...outlook, configured: true, signInError: 'AADSTS90002: Tenant not found.' }, ended: 'failed' },
  play: async ({ canvasElement }) => {
    const app = m.sync_app_outlook()
    const body = within(canvasElement.ownerDocument.body)
    const note = m.sync_connect_failed_said({ app, words: 'AADSTS90002: Tenant not found.' })
    await waitFor(() => expect(body.getByText(note)).toBeVisible())
  },
}

/** The Calendar API is off in the Google client's project: the note links to the page that turns it on. */
export const ApiOff: Story = {
  args: { status: { ...connected, error: 'api-off' } },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await waitFor(() => expect(body.getByRole('link', { name: m.google_turn_on() })).toBeVisible())
  },
}

/** A Microsoft account without an Outlook mailbox has no calendar to keep the plan in. */
export const NoMailbox: Story = {
  args: { status: { ...connected, provider: 'outlook', calendars: 0, events: 0, error: 'mailbox' } },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await waitFor(() => expect(body.getByText(m.outlook_problem_mailbox())).toBeVisible())
  },
}

/** The app ended the sign-in, as Google does every week for an app left in testing. */
export const SignInEnded: Story = {
  args: { status: { ...connected, connectedAt: null, error: 'reconnect' } },
  play: async ({ canvasElement }) => {
    const app = m.sync_app_google()
    const body = within(canvasElement.ownerDocument.body)
    await waitFor(() => expect(body.getByText(m.sync_reconnect({ app: `${app} · me@gmail.example` }))).toBeVisible())
    await expect(body.getByRole('link', { name: m.sync_connect({ app }) })).toBeVisible()
  },
}

/**
 * A second Outlook account just signed in: the dialog opens on its calendar choice, every plan calendar ticked
 * Two-way. Nothing is written to the account until Save; here «Личное» stays out and «AI Journey» goes One-way.
 */
export const ChoosingCalendars: Story = {
  args: { status: work, ended: 'connected' },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await waitFor(() =>
      expect(body.getByText(m.sync_choose_intro({ target: 'Outlook · work@example.com' }))).toBeVisible(),
    )
    await expect(body.queryByRole('button', { name: m.sync_sync_now() })).toBeNull()
    for (const calendar of PLAN_CALENDARS)
      await expect(body.getByRole('checkbox', { name: calendar.name })).toBeChecked()
    await userEvent.click(body.getByRole('checkbox', { name: 'Личное' }))
    await userEvent.selectOptions(body.getByLabelText(m.sync_mode_of({ name: 'AI Journey' })), 'one-way')
    // The account's own calendars are offered in the same step, none ticked at first.
    await expect(body.getByRole('checkbox', { name: /^Calendar/ })).not.toBeChecked()
    await userEvent.click(body.getByRole('checkbox', { name: /^Calendar/ }))
    // Nothing was sent yet, so unticking asks nothing.
    await userEvent.click(body.getByRole('button', { name: m.sync_save_and_sync() }))
    await expect(args.onSaveChoices).toHaveBeenCalledWith({
      calendars: { python: 'two-way', agents: 'one-way', llm: 'two-way', personal: 'off' },
      sendNew: true,
      shown: ['AAMk-main'],
    })
  },
}

/** A connected account shows what it receives, with the One-way copies marked; nothing changed, nothing to save. */
export const ConnectedWithChoices: Story = {
  args: {
    status: {
      ...connected,
      connection: 'outlook',
      provider: 'outlook',
      account: 'me@outlook.example',
      choices: { calendars: { agents: 'one-way', personal: 'off' }, sendNew: false, saved: true, shown: [] },
    },
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await waitFor(() => expect(body.getByText('me@outlook.example')).toBeVisible())
    await expect(body.getByLabelText(m.sync_mode_of({ name: 'AI Journey' }))).toHaveValue('one-way')
    await expect(body.getByRole('checkbox', { name: 'Личное' })).not.toBeChecked()
    // A calendar never chosen follows Send new plan calendars, which is off here.
    await expect(body.getByRole('checkbox', { name: 'Practical Python' })).not.toBeChecked()
    await expect(body.getByRole('button', { name: m.sync_saved_choices() })).toBeDisabled()
  },
}

/** Unticking a calendar the account receives asks first, naming the copy it deletes; Back keeps it ticked. */
export const UntickAsksFirst: Story = {
  args: { status: { ...connected, connection: 'outlook', provider: 'outlook', account: 'me@outlook.example' } },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const box = await waitFor(() => body.getByRole('checkbox', { name: 'AI Journey' }))
    await userEvent.click(box)
    await userEvent.click(body.getByRole('button', { name: m.sync_save_choices() }))
    const asked = m.sync_untick_confirm({ target: 'Outlook · me@outlook.example', names: 'AI Journey' })
    await waitFor(() => expect(body.getByText(asked)).toBeVisible())
    await expect(args.onSaveChoices).not.toHaveBeenCalled()
    await userEvent.click(body.getByRole('button', { name: m.sync_back() }))
    await expect(body.queryByText(asked)).toBeNull()
    await userEvent.click(body.getByRole('button', { name: m.sync_save_choices() }))
    await userEvent.click(body.getByRole('button', { name: m.sync_untick_delete() }))
    await expect(args.onSaveChoices).toHaveBeenCalledWith({
      calendars: { python: 'two-way', agents: 'off', llm: 'two-way', personal: 'two-way' },
      sendNew: true,
      shown: [],
    })
  },
}

/**
 * From Outlook: the account's own calendars, the default first and marked, each in its colour, none shown yet. Ticking
 * one deletes nothing, so Save asks nothing; the fold says what showing does.
 */
export const ShowsOwnCalendars: Story = {
  args: { status: reading },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const box = await waitFor(() => body.getByRole('checkbox', { name: /^Birthdays/ }))
    await waitFor(() => expect(body.getByText(m.sync_from_main())).toBeVisible())
    await expect(body.getByText(m.sync_from_hint())).toBeVisible()
    await userEvent.click(body.getByText(m.sync_from_what()))
    await expect(body.getByText(m.sync_from_what_titles())).toBeVisible()
    await userEvent.click(box)
    await userEvent.click(body.getByRole('button', { name: m.sync_save_choices() }))
    await expect(body.queryByRole('button', { name: m.sync_untick_delete() })).toBeNull()
    await expect(args.onSaveChoices).toHaveBeenCalledWith({
      calendars: { python: 'two-way', agents: 'two-way', llm: 'two-way', personal: 'two-way' },
      sendNew: true,
      shown: ['AAMk-birthdays'],
    })
  },
}

const LONG = 'Generative AI for Software Development: Pair-Coding with an LLM, Testing and Documentation'

/** A long calendar name is cut short in its row: the row's mode and box stay inside the dialog. */
export const LongCalendarNames: Story = {
  args: {
    status: { ...reading, accountCalendars: [...OWN, { id: 'AAMk-long', name: LONG, color: null, main: false }] },
    planCalendars: [...PLAN_CALENDARS, { id: 'long', name: LONG }],
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const mode = await waitFor(() => body.getByLabelText(m.sync_mode_of({ name: LONG })))
    const dialog = body.getByRole('dialog').getBoundingClientRect()
    await expect(mode.getBoundingClientRect().right).toBeLessThanOrEqual(dialog.right)
    // Its box to send it and its box to show it.
    const boxes = body.getAllByRole('checkbox', { name: new RegExp(`^${LONG}`) })
    await expect(boxes).toHaveLength(2)
    for (const box of boxes) await expect(box.getBoundingClientRect().left).toBeGreaterThanOrEqual(dialog.left)
    await expect(canvasElement.ownerDocument.body.scrollWidth).toBeLessThanOrEqual(window.innerWidth)
  },
}

/** Before the first read the list is on its way. */
export const ListLoading: Story = {
  args: { status: { ...reading, readAt: null, accountCalendars: [] } },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await waitFor(() => expect(body.getByText(m.sync_from_loading())).toBeVisible())
  },
}

/**
 * A Google connection signed in to sync only cannot read the person's calendars: the section explains the second
 * sign-in, read-only, and offers it; no tick is offered.
 */
export const GoogleCannotReadYet: Story = {
  args: { status: connected },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await waitFor(() => expect(body.getByText(m.sync_from_no_read({ app: 'Google' }))).toBeVisible())
    await expect(body.getByRole('link', { name: m.sync_from_allow() })).toHaveAttribute('href', '#connect?read=1')
    await expect(body.queryByText(m.sync_from_hint())).toBeNull()
  },
}

/** The second sign-in came back without reading: unticked on Google's page. Syncing goes on; it can be asked again. */
export const ReadingRefused: Story = {
  args: { status: connected, ended: 'no-read' },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await waitFor(() => expect(body.getByRole('alert')).toBeVisible())
    await expect(body.getByRole('alert')).toHaveTextContent(m.sync_no_read({ app: 'Google' }))
    await expect(within(body.getByRole('alert')).getByRole('link', { name: m.sync_from_allow() })).toBeVisible()
  },
}

/**
 * A read that failed keeps the events read before, still shown and still blocking, and says when they were read; a
 * shown calendar gone from the account is named, to be unticked.
 */
export const ReadFailed: Story = {
  args: {
    status: {
      ...reading,
      choices: { ...reading.choices, shown: ['AAMk-main', 'AAMk-birthdays'] },
      readError: 'offline',
      readGone: ['AAMk-birthdays'],
    },
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const alerts = await waitFor(() => body.getAllByRole('alert'))
    await expect(alerts.map((a) => a.textContent)).toEqual([
      expect.stringContaining(m.sync_read_offline()),
      m.sync_read_gone({ name: 'Birthdays', account: 'Outlook · me@outlook.example' }),
    ])
  },
}

/** Google took back the right to read, as when the person removed it in their account: the note offers it again. */
export const ReadingTakenBack: Story = {
  args: { status: { ...connected, reads: true, readAt: Date.parse('2026-12-15T07:00:00Z'), readError: 'scope' } },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const alert = await waitFor(() => body.getByRole('alert'))
    await expect(alert).toHaveTextContent(m.sync_read_scope({ app: 'Google' }))
    await expect(within(alert).getByRole('link', { name: m.sync_from_allow() })).toHaveAttribute(
      'href',
      '#connect?read=1',
    )
  },
}
