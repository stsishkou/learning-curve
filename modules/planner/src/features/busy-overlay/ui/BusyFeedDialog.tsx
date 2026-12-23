import { m } from '@lc/i18n/messages'
import { Button, FIELD, INPUT, Modal } from '@lc/ui'
import { useId, useState, type SubmitEvent } from 'react'

interface Props {
  open: boolean
  /** Host of the calendar that is connected now; null for none */
  host: string | null
  /** Sets the address, or forgets it when given null. Absent where it cannot be changed. Rejects with the reason */
  onSave?: ((url: string | null) => Promise<void>) | undefined
  onClose: () => void
}

/**
 * Connects the person's own calendar by its secret iCal address, so its busy time shows behind the plan. The
 * address is never shown again once it is saved: only the host it points at.
 */
export function BusyFeedDialog({ open, host, onSave, onClose }: Props) {
  const formId = useId()
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function save(next: string | null) {
    if (!onSave) return
    setBusy(true)
    setError('')
    try {
      await onSave(next)
      setUrl('')
    } catch (err) {
      setError(m.busy_failed({ reason: err instanceof Error ? err.message : String(err) }))
    } finally {
      setBusy(false)
    }
  }

  function submit(e: SubmitEvent) {
    e.preventDefault()
    if (url.trim()) void save(url.trim())
  }

  return (
    <Modal
      open={open}
      title={m.busy_calendar()}
      closeLabel={m.close()}
      meta={m.busy_hint()}
      footer={
        <>
          {onSave && host && (
            <Button type="button" className="mr-auto text-today-ink" disabled={busy} onClick={() => void save(null)}>
              {m.busy_disconnect()}
            </Button>
          )}
          <Button type="button" onClick={onClose}>
            {m.close()}
          </Button>
          {onSave && (
            <Button primary type="submit" form={formId} disabled={busy || !url.trim()}>
              {host ? m.busy_replace() : m.busy_connect()}
            </Button>
          )}
        </>
      }
      onClose={onClose}
    >
      <form id={formId} onSubmit={submit}>
        {host && (
          <p className="mt-3.5 rounded-[10px] bg-surface-2 px-3.5 py-2.5 text-[0.875rem]">
            {m.busy_connected({ host })}
          </p>
        )}
        {onSave && (
          <>
            <label className={`${FIELD} mt-4`}>
              {m.busy_address()}
              <input
                className={INPUT}
                type="url"
                inputMode="url"
                autoComplete="off"
                spellCheck={false}
                placeholder="https://calendar.google.com/calendar/ical/…/basic.ics"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
              />
            </label>
            <p className="mt-2 text-[0.78125rem]/[1.5] text-muted">{m.busy_where()}</p>
          </>
        )}
        {error && (
          <p className="mt-2 text-[0.8125rem] text-today-ink" role="alert">
            {error}
          </p>
        )}
      </form>
    </Modal>
  )
}
