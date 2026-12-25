import { fmtDay } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { hm, toMinsk, type CalendarProvider } from '@lc/plan-domain'
import { Button, Modal } from '@lc/ui'
import { useId, useState, useSyncExternalStore, type ComponentType, type ReactNode, type SubmitEvent } from 'react'

import { appName, connectionName, connectionTitle } from '../../../shared/lib'
import type { CalendarSyncStatus, ChoicesDraft, SignInEnd } from '../model/source'
import { CalendarChoices } from './CalendarChoices'
import { CONSOLE_PAGES, GoogleSetup } from './GoogleSetup'
import { ENTRA_PAGES, OutlookSetup } from './OutlookSetup'
import { NOTE, PageLink, type SetupProps } from './setup-parts'

interface Props {
  open: boolean
  status: CalendarSyncStatus
  /** The plan's calendars, which the connection can receive */
  planCalendars: readonly { readonly id: string; readonly name: string }[]
  /** Where the browser goes to sign in to this connection's account */
  connectUrl: string
  /** Where the app's sign-in comes back, on the address the planner is open at */
  callbackPath: string
  /** How the sign-in that just came back ended; null when none did */
  ended: SignInEnd | null
  /** A round or a call is running */
  working: boolean
  /** Why the last call failed; empty when it did not */
  error: string
  /** Rejects with the reason */
  onSaveClient: (id: string, secret: string) => Promise<void>
  onSync: () => void
  /** Keeps what the connection receives; rejects with the reason */
  onSaveChoices: (choices: ChoicesDraft) => Promise<void>
  /** Rejects with the reason */
  onDisconnect: () => Promise<void>
  onClose: () => void
}

const SETUP: Record<CalendarProvider, { Steps: ComponentType<SetupProps>; hint: () => string }> = {
  google: { Steps: GoogleSetup, hint: m.google_setup_hint },
  outlook: { Steps: OutlookSetup, hint: m.outlook_setup_hint },
}

export const moment = (utc: number) => `${fmtDay(toMinsk(utc))} ${hm(toMinsk(utc))}`
const CONNECT =
  'rounded-[10px] border border-ink bg-ink px-3.5 py-2 font-medium whitespace-nowrap text-bg shadow-card hover:opacity-90'
// The page's own address is known only in the browser, and does not change while the page is open.
function subscribe() {
  return () => {
    // nothing to stop listening to
  }
}
const useOrigin = () =>
  useSyncExternalStore(
    subscribe,
    () => window.location.origin,
    () => '',
  )

/** What went wrong, in words that say what to do about it. */
function problemNote(
  code: string,
  status: CalendarSyncStatus,
  connectUrl: string,
): { text: ReactNode; quiet?: boolean } {
  const { provider, errorCalendar, signInError } = status
  const app = appName(provider)
  const account = connectionName(status)
  switch (code) {
    case 'reconnect':
      return { text: m.sync_reconnect({ app: account }) }
    case 'client':
      return {
        text:
          provider === 'outlook'
            ? `${m.sync_problem_client({ app })} ${m.outlook_client_value()}`
            : m.sync_problem_client({ app }),
      }
    case 'denied':
      return { text: m.sync_denied({ app }) }
    case 'no-read':
      return {
        text: (
          <>
            {m.sync_no_read({ app })}{' '}
            <a className="font-medium text-focus hover:underline" href={readUrlOf(connectUrl)}>
              {m.sync_from_allow()}
            </a>
          </>
        ),
      }
    case 'failed':
      return {
        text: signInError ? m.sync_connect_failed_said({ app, words: signInError }) : m.sync_connect_failed({ app }),
      }
    case 'offline':
      return { text: m.sync_problem_offline({ app }), quiet: true }
    case 'mailbox':
      return { text: m.outlook_problem_mailbox() }
    case 'name-taken':
      return {
        text: errorCalendar
          ? m.sync_problem_name_taken({ app: account, name: errorCalendar })
          : m.sync_failed({ reason: code }),
      }
    case 'one-directory':
      return {
        text: (
          <>
            {m.outlook_problem_one_directory()} <PageLink href={ENTRA_PAGES.apps}>{m.outlook_link_apps()}</PageLink>
          </>
        ),
      }
    case 'secret-id':
      return { text: m.outlook_problem_secret_id() }
    case 'secret-expired':
      return { text: m.outlook_problem_secret_expired() }
    case 'api-off':
      return {
        text: (
          <>
            {m.google_problem_api()} <PageLink href={CONSOLE_PAGES.api}>{m.google_turn_on()}</PageLink>
          </>
        ),
      }
    case 'scope':
      return {
        text: (
          <>
            {m.sync_problem_scope({ app })}{' '}
            <a className="font-medium text-focus hover:underline" href={connectUrl}>
              {m.sync_connect({ app })}
            </a>
          </>
        ),
      }
    default:
      return { text: m.sync_failed({ reason: code }) }
  }
}

const readUrlOf = (connectUrl: string) => `${connectUrl}${connectUrl.includes('?') ? '&' : '?'}read=1`

/**
 * What the last read of the account's own calendars found wrong, one note each: the read that failed, which keeps the
 * events read before, and each shown calendar the account no longer has. A problem a round meets too (a sign-in to
 * renew, a client refused) is told once, by the round's note.
 */
function readNotes(status: CalendarSyncStatus, connectUrl: string): { key: string; text: ReactNode }[] {
  const { readError, readAt, readGone, accountCalendars } = status
  const app = appName(status.provider)
  const account = connectionName(status)
  const notes: { key: string; text: ReactNode }[] = []
  if (readError === 'scope') {
    notes.push({
      key: 'read',
      text: (
        <>
          {m.sync_read_scope({ app })}{' '}
          <a className="font-medium text-focus hover:underline" href={readUrlOf(connectUrl)}>
            {m.sync_from_allow()}
          </a>
        </>
      ),
    })
  } else if (readError && !SHARED_WITH_ROUND.has(readError)) {
    const reason = readError === 'offline' ? m.sync_read_offline() : readError
    notes.push({ key: 'read', text: m.sync_read_failed({ account, reason, when: readAt ? moment(readAt) : '—' }) })
  }
  for (const id of readGone) {
    const name = accountCalendars.find((c) => c.id === id)?.name ?? id
    notes.push({ key: `gone-${id}`, text: m.sync_read_gone({ name, account }) })
  }
  return notes
}

const SHARED_WITH_ROUND = new Set(['reconnect', 'client', 'api-off', 'mailbox'])

/**
 * One calendar connection: signs its account in with the person's own OAuth client and shows how its sync stands and
 * which plan calendars it receives. Without a client it walks through making one, each step with its page of the
 * app's console and the value to paste there; saving the client goes straight on to the app's sign-in. A connection
 * just signed in opens on its calendar choice, and nothing is written to the account until that is saved.
 */
export function CalendarSyncDialog(props: Props) {
  const { open, status, planCalendars, connectUrl, callbackPath, ended, working, error } = props
  const { onSaveClient, onSync, onSaveChoices, onDisconnect, onClose } = props
  const { provider } = status
  const app = appName(provider)
  const target = connectionName(status)
  const { Steps, hint } = SETUP[provider]
  const origin = useOrigin()
  const formId = useId()
  const [id, setId] = useState('')
  const [secret, setSecret] = useState('')
  const [changing, setChanging] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState('')
  // How the last sign-in ended is old news once another client is saved.
  const [retried, setRetried] = useState(false)
  const connected = status.connectedAt !== null
  const choosing = connected && status.writable && status.choosing
  const asking = status.writable && !connected && (!status.configured || changing)
  const ready = status.writable && !connected && status.configured && !changing

  async function attempt(work: () => Promise<void>) {
    setBusy(true)
    setFailure('')
    try {
      await work()
    } catch (err) {
      setFailure(err instanceof Error ? err.message : String(err))
      setBusy(false)
    }
  }

  async function saveChoices(choices: ChoicesDraft) {
    setFailure('')
    try {
      await onSaveChoices(choices)
    } catch (err) {
      setFailure(err instanceof Error ? err.message : String(err))
    }
  }

  function submit(e: SubmitEvent) {
    e.preventDefault()
    if (!id.trim() || !secret.trim()) return
    void attempt(async () => {
      await onSaveClient(id, secret)
      setRetried(true)
      window.location.assign(connectUrl)
    })
  }

  // A sign-in for another account of the app that failed comes back here too, so it shows while this one is connected.
  const signIn = ended && ended !== 'connected' && !retried ? ended : null
  const round = status.error === 'reconnect' && connected ? null : status.error
  const code = failure || error ? 'call' : (signIn ?? round)
  const note =
    code === 'call'
      ? { text: m.sync_failed({ reason: failure || error }) }
      : code && problemNote(code, status, connectUrl)
  const reading = connected && status.writable && !choosing ? readNotes(status, connectUrl) : []

  return (
    <Modal
      open={open}
      size={asking ? 'wide' : 'normal'}
      title={connectionTitle(status)}
      closeLabel={m.close()}
      meta={asking ? hint() : choosing ? m.sync_choose_intro({ target }) : m.sync_hint({ app })}
      footer={
        <>
          {connected && (
            <Button
              type="button"
              className="mr-auto text-today-ink"
              disabled={busy}
              onClick={() => void attempt(onDisconnect)}
            >
              {m.sync_disconnect()}
            </Button>
          )}
          {ready && (
            <Button type="button" className="mr-auto" onClick={() => setChanging(true)}>
              {m.sync_other_client()}
            </Button>
          )}
          <Button type="button" onClick={onClose}>
            {m.close()}
          </Button>
          {connected && !choosing && (
            <Button primary type="button" disabled={working} onClick={onSync}>
              {working ? m.sync_syncing() : m.sync_sync_now()}
            </Button>
          )}
          {asking && (
            <Button primary type="submit" form={formId} disabled={busy || !id.trim() || !secret.trim()}>
              {m.sync_save_connect()}
            </Button>
          )}
          {ready && (
            <a className={CONNECT} href={connectUrl}>
              {m.sync_connect({ app })}
            </a>
          )}
        </>
      }
      onClose={onClose}
    >
      <form id={formId} onSubmit={submit}>
        {!status.writable && <p className="mt-3 text-[0.8125rem] text-muted">{m.sync_read_only({ app })}</p>}
        {asking && (
          <Steps
            callback={origin && `${origin}${callbackPath}`}
            id={id}
            secret={secret}
            onClient={(nextId, nextSecret) => {
              setId(nextId)
              setSecret(nextSecret)
            }}
          />
        )}
        {connected && !choosing && (
          <div className="mt-3.5 grid gap-0.5 rounded-[10px] bg-surface-2 px-3.5 py-2.5 text-[0.875rem]">
            {status.account && <p className="font-medium">{status.account}</p>}
            <p>{m.sync_connected({ date: fmtDay(toMinsk(status.connectedAt ?? 0)) })}</p>
            <p className="text-[0.8125rem] text-muted">
              {m.sync_counts({ calendars: status.calendars, events: status.events })}
            </p>
            <p className="text-[0.8125rem] text-muted">
              {working
                ? m.sync_syncing()
                : status.lastRound
                  ? m.sync_last_sync({ when: moment(status.lastRound) })
                  : m.sync_not_synced()}
            </p>
          </div>
        )}
        {connected && status.writable && (
          <CalendarChoices
            // A saved choice comes back as the connection's: the ticks start again from it.
            key={JSON.stringify(status.choices)}
            calendars={planCalendars}
            choices={status.choices}
            app={app}
            target={target}
            first={choosing}
            saving={working}
            saveLabel={choosing ? m.sync_save_and_sync() : m.sync_save_choices()}
            accountCalendars={status.readAt === null ? null : status.accountCalendars}
            readUrl={status.reads ? null : readUrlOf(connectUrl)}
            onSave={(choices) => void saveChoices(choices)}
          />
        )}
        {connected && !choosing && (
          <details className="mt-3 text-[0.8125rem]/[1.45]">
            <summary className="cursor-pointer text-muted hover:text-ink">{m.sync_safe_title()}</summary>
            <ul className="mt-1.5 grid list-disc gap-1 pl-5 text-[0.78125rem] text-muted">
              <li>{m.sync_safe_other({ app })}</li>
              <li>{m.sync_safe_ours({ app })}</li>
              <li>{m.sync_safe_event({ app })}</li>
              <li>{m.sync_safe_disconnect({ app })}</li>
              <li>{m.sync_safe_planner({ app })}</li>
            </ul>
          </details>
        )}
        {note && (
          <p className={`mt-3 ${note.quiet ? 'text-[0.8125rem]/[1.45] text-muted' : NOTE}`} role="alert">
            {note.text}
          </p>
        )}
        {reading.map((read) => (
          <p key={read.key} className={`mt-3 ${NOTE}`} role="alert">
            {read.text}
          </p>
        ))}
      </form>
    </Modal>
  )
}
