import { m } from '@lc/i18n/messages'
import { CopyValue as Copied, ExternalLink, FIELD, INPUT } from '@lc/ui'
import type { ReactNode } from 'react'

export const NOTE = 'text-[0.8125rem]/[1.45] text-today-ink'

/** A page of the app's console, opened beside the planner. */
export function PageLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      className="inline-flex items-center gap-1 font-medium whitespace-nowrap text-focus hover:underline"
      href={href}
      target="_blank"
      rel="noreferrer"
    >
      {children}
      <ExternalLink size={13} aria-hidden />
    </a>
  )
}

/** A value to paste into the app's console, with a button that copies it. */
export const CopyValue = ({ value }: { value: string }) => (
  <Copied value={value} labels={{ copy: m.sync_copy(), copied: m.sync_copied() }} />
)

export function Step({ n, text, children }: { n: number; text: string; children?: ReactNode }) {
  return (
    <li className="grid grid-cols-[22px_minmax(0,1fr)] gap-x-2.5">
      <span
        aria-hidden
        className="grid size-[22px] place-items-center rounded-full bg-surface-2 text-[0.75rem] font-semibold text-muted tabular-nums"
      >
        {n}
      </span>
      <div className="grid min-w-0 gap-1.5 pt-px">
        <p>{text}</p>
        {children}
      </div>
    </li>
  )
}

/** The client's ID and secret, typed or pasted; `onId` may take what is pasted into the ID field whole. */
export function ClientFields({
  id,
  secret,
  placeholder,
  onId,
  onSecret,
}: {
  id: string
  secret: string
  placeholder: string
  onId: (value: string) => void
  onSecret: (value: string) => void
}) {
  return (
    <>
      <label className={`${FIELD} mt-1`}>
        {m.sync_client_id()}
        <input
          className={INPUT}
          autoComplete="off"
          spellCheck={false}
          placeholder={placeholder}
          value={id}
          onChange={(e) => onId(e.target.value)}
        />
      </label>
      <label className={FIELD}>
        {m.sync_client_secret()}
        <input
          className={INPUT}
          type="password"
          autoComplete="off"
          spellCheck={false}
          value={secret}
          onChange={(e) => onSecret(e.target.value)}
        />
      </label>
      <p className="text-[0.78125rem] text-muted">{m.sync_client_kept()}</p>
    </>
  )
}

/** The props every app's setup steps take. */
export interface SetupProps {
  /** Where the app's sign-in comes back: the redirect URI the client must list */
  callback: string
  id: string
  secret: string
  onClient: (id: string, secret: string) => void
}
