import { m } from '@lc/i18n/messages'
import { getLocale } from '@lc/i18n/runtime'
import { nowMinsk, type Plan } from '@lc/plan-domain'
import type { PlanShare, ShareLevels } from '@lc/plan-domain/ics'
import { Button, Modal, Plus } from '@lc/ui'
import { useEffect, useState } from 'react'

import { ShareCard } from './ShareCard'

/** How the host keeps the addresses. Every call answers with all of them as they stand after it. */
export interface ShareSource {
  list: () => Promise<PlanShare[]>
  /** Adds an address, or with an `id` changes what it shows */
  save: (share: ShareLevels & { id?: string; name: string; locale: string }) => Promise<PlanShare[]>
  renew: (id: string) => Promise<PlanShare[]>
  remove: (id: string) => Promise<PlanShare[]>
  /** The whole address a calendar app subscribes to */
  addressOf: (key: string) => string
}

interface Props {
  plan: Plan
  open: boolean
  source: ShareSource
  onClose: () => void
}

const isLocal = (address: string) => /^https?:\/\/(localhost|127\.|\[::1\])/.test(address)

/**
 * The addresses of this calendar given to other people. A new one says only when the person is busy; each side, study
 * and time outside it, is opened up on its own, with what a subscriber sees shown under it.
 */
export function ShareDialog({ plan, open, source, onClose }: Props) {
  const [shares, setShares] = useState<PlanShare[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run(work: Promise<PlanShare[]>) {
    setBusy(true)
    setError(null)
    try {
      setShares(await work)
    } catch (err) {
      setError(m.save_failed({ reason: err instanceof Error ? err.message : String(err) }))
    } finally {
      setBusy(false)
    }
  }
  useEffect(() => {
    if (open) void run(source.list())
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- read once per opening; the host makes `source` anew
  }, [open])

  const save = (share: PlanShare, next: Partial<ShareLevels> & { name?: string }) => {
    const { id, name, study, personal } = { ...share, ...next }
    void run(source.save({ id, name, study, personal, locale: getLocale() }))
  }

  return (
    <Modal
      open={open}
      title={m.share_calendar()}
      closeLabel={m.close()}
      meta={m.share_hint()}
      footer={
        <>
          <Button
            className="mr-auto inline-flex items-center gap-1.5"
            icon={<Plus size={15} aria-hidden />}
            label={m.share_add()}
            disabled={busy || shares === null}
            onClick={() =>
              void run(
                source.save({ name: m.share_name_default(), study: 'busy', personal: 'busy', locale: getLocale() }),
              )
            }
          />
          <Button onClick={onClose}>{m.close()}</Button>
        </>
      }
      onClose={onClose}
    >
      <div className="mt-3 grid gap-3">
        {shares?.length === 0 && <p className="text-[13.5px] text-muted">{m.share_empty()}</p>}
        {shares !== null && shares.length > 0 && (
          <>
            <ul className="grid gap-3">
              {shares.map((share) => (
                <ShareCard
                  key={share.id}
                  share={share}
                  plan={plan}
                  now={nowMinsk()}
                  address={source.addressOf(share.key)}
                  busy={busy}
                  onChange={(next) => save(share, next)}
                  onRenew={() => void run(source.renew(share.id))}
                  onRemove={() => void run(source.remove(share.id))}
                />
              ))}
            </ul>
            <p className="text-[12.5px] text-muted">{m.share_slow()}</p>
            {isLocal(source.addressOf('')) && <p className="text-[12.5px] text-today-ink">{m.share_local_only()}</p>}
          </>
        )}
        {error && (
          <p className="text-[13px] text-today-ink" role="alert">
            {error}
          </p>
        )}
      </div>
    </Modal>
  )
}
