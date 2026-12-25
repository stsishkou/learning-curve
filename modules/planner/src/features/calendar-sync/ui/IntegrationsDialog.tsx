import { m } from '@lc/i18n/messages'
import type { CalendarProvider } from '@lc/plan-domain'
import { CalendarDays, CalendarSync, ChevronRight, Download, Modal, Button, Plus } from '@lc/ui'
import type { ReactNode } from 'react'

import { appName, connectionTitle } from '../../../shared/lib'
import { attentionOf, type CalendarSyncStatus } from '../model/source'
import { moment } from './CalendarSyncDialog'

interface Props {
  open: boolean
  /**
   * The calendar connections the plan can be kept in here, an app without one as one not connected; none on a host
   * where the plan cannot change
   */
  apps: CalendarSyncStatus[]
  /** A round runs for the connection */
  working: (connection: string) => boolean
  /** Present when the person's own busy time can be shown: `host` is where it comes from now */
  busy?: { host: string | null } | undefined
  /** Present when the plan can be exported as files */
  onExport?: (() => void) | undefined
  onApp: (connection: string) => void
  /** Signs in to another account of an app that has one connected */
  onAdd: (provider: CalendarProvider) => void
  /** Opens the edits that wait for a decision, from every app */
  onReview: () => void
  onBusy: () => void
  onClose: () => void
}

const ICON = { size: 17, 'aria-hidden': true } as const

function Row(props: {
  icon: ReactNode
  title: string
  detail: string
  /** The detail asks for the person's attention */
  alert?: boolean
  action: string
  onOpen: () => void
}) {
  const { icon, title, detail, alert, action, onOpen } = props
  return (
    <li>
      <button
        type="button"
        className="grid w-full grid-cols-[18px_minmax(0,1fr)_auto] items-center gap-x-3 rounded-xl border border-line-soft px-3.5 py-2.5 text-left text-[0.875rem] hover:bg-surface-2 active:scale-[0.99]"
        onClick={onOpen}
      >
        <span className="flex text-muted">{icon}</span>
        <span className="min-w-0">
          <span className="block font-medium text-pretty">{title}</span>
          <span className={`block text-[0.78125rem] text-pretty ${alert ? 'text-today-ink' : 'text-muted'}`}>
            {detail}
          </span>
        </span>
        <span className="flex items-center gap-0.5 text-[0.8125rem] font-medium whitespace-nowrap text-focus">
          {action}
          <ChevronRight size={15} aria-hidden />
        </span>
      </button>
    </li>
  )
}

/** How one connection's sync stands, in a few words. */
function appDetail(status: CalendarSyncStatus, working: boolean): { detail: string; alert: boolean } {
  const attention = attentionOf(status)
  if (attention === 'waiting') return { detail: m.integrations_waiting({ count: status.inbox.length }), alert: true }
  if (attention === 'choose') return { detail: m.integrations_choose(), alert: true }
  if (attention === 'problem') return { detail: m.integrations_attention(), alert: true }
  if (status.connectedAt === null) return { detail: m.integrations_off(), alert: false }
  if (working) return { detail: m.sync_syncing(), alert: false }
  const when = status.lastRound
  const synced = when ? m.integrations_synced({ when: moment(when) }) : m.sync_not_synced()
  const shown = status.reads ? status.choices.shown.length : 0
  return { detail: shown ? `${synced} · ${m.integrations_shown({ count: shown })}` : synced, alert: false }
}

/** Where a connection's row leads: to the edits that wait when there are some, else to its own dialog. */
function appAction(
  status: CalendarSyncStatus,
  onApp: () => void,
  onReview: () => void,
): { action: string; onOpen: () => void } {
  if (status.inbox.length) return { action: m.sync_review(), onOpen: onReview }
  return { action: status.connectedAt === null ? m.integrations_set_up() : m.integrations_open(), onOpen: onApp }
}

/** Each calendar connection with how it stands and the way into it, then the accounts that can be added. */
export function ConnectionRows({
  apps,
  working,
  onApp,
  onAdd,
  onReview,
}: Pick<Props, 'apps' | 'working' | 'onApp' | 'onAdd' | 'onReview'>) {
  const addable = [...new Set(apps.filter((s) => s.connectedAt !== null && s.writable).map((s) => s.provider))]
  return (
    <ul className="grid gap-1.5">
      {apps.map((status) => (
        <Row
          key={status.connection}
          icon={<CalendarSync {...ICON} />}
          title={connectionTitle(status)}
          {...appDetail(status, working(status.connection))}
          {...appAction(status, () => onApp(status.connection), onReview)}
        />
      ))}
      {addable.map((provider) => (
        <li key={`add-${provider}`}>
          <button
            type="button"
            className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2 text-left text-[0.84375rem] font-medium text-focus hover:bg-surface-2"
            onClick={() => onAdd(provider)}
          >
            <Plus {...ICON} />
            {m.integrations_add_account({ app: appName(provider) })}
          </button>
        </li>
      ))}
    </ul>
  )
}

const HEADING = 'mt-4 mb-1.5 text-[0.75rem] font-semibold tracking-wide text-muted uppercase'
const HINT = 'mb-2 text-[0.78125rem]/[1.45] text-pretty text-muted'

/**
 * The one place the plan meets other calendars: the accounts it is kept in, both ways, then what goes one way only
 * (the person's own busy time drawn behind the plan, and files to import once). Each row says how it stands and opens
 * it. An app with an account connected offers another: its sign-in leads to that account's calendar choice.
 */
export function IntegrationsDialog(props: Props) {
  const { open, apps, working, busy, onExport, onApp, onAdd, onReview, onBusy, onClose } = props
  return (
    <Modal
      open={open}
      title={m.integrations_title()}
      closeLabel={m.close()}
      meta={m.integrations_hint()}
      footer={<Button onClick={onClose}>{m.close()}</Button>}
      onClose={onClose}
    >
      {apps.length > 0 && (
        <>
          <h3 className={HEADING}>{m.integrations_sync()}</h3>
          <p className={HINT}>{m.integrations_sync_hint()}</p>
          <ConnectionRows apps={apps} working={working} onApp={onApp} onAdd={onAdd} onReview={onReview} />
        </>
      )}
      {(busy !== undefined || onExport !== undefined) && (
        <>
          <h3 className={HEADING}>{m.integrations_one_way()}</h3>
          <p className={HINT}>{m.integrations_one_way_hint()}</p>
          <ul className="grid gap-1.5">
            {busy && (
              <Row
                icon={<CalendarDays {...ICON} />}
                title={m.busy_calendar()}
                detail={busy.host ? m.busy_connected({ host: busy.host }) : m.integrations_off()}
                action={busy.host ? m.integrations_open() : m.integrations_set_up()}
                onOpen={onBusy}
              />
            )}
            {onExport && (
              <Row
                icon={<Download {...ICON} />}
                title={m.export_to_calendar()}
                detail={m.integrations_export()}
                action={m.integrations_open()}
                onOpen={onExport}
              />
            )}
          </ul>
        </>
      )}
    </Modal>
  )
}
