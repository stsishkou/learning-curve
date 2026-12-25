import { fmtDay } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { shareWords } from '@lc/i18n/share-words'
import { DAY, hm, occurrences, startOfDay, type Plan } from '@lc/plan-domain'
import { sharedEvents, type PlanShare, type ShareLevel, type ShareLevels } from '@lc/plan-domain/ics'
import { Button, CopyValue, FIELD, INPUT, Segmented } from '@lc/ui'
import { useId, useMemo, useState } from 'react'

const LEVELS = (): { value: ShareLevel; label: string }[] => [
  { value: 'busy', label: m.share_level_busy() },
  { value: 'kind', label: m.share_level_kind() },
  { value: 'full', label: m.share_level_full() },
  { value: 'none', label: m.share_level_none() },
]
/** How far ahead the preview looks, and how many rows it shows */
const AHEAD = 14 * DAY
const ROWS = 5

interface Props {
  share: PlanShare
  plan: Plan
  /** Minsk wall-clock ms */
  now: number
  /** The address a calendar app subscribes to */
  address: string
  busy: boolean
  onChange: (next: Partial<ShareLevels> & { name?: string }) => void
  onRenew: () => void
  onRemove: () => void
}

/** One address: what it shows of study and of time away, what that looks like, and the ways to take it back. */
export function ShareCard({ share, plan, now, address, busy, onChange, onRenew, onRemove }: Props) {
  const id = useId()
  const [name, setName] = useState(share.name)
  const [asking, setAsking] = useState<'renew' | 'remove' | null>(null)
  const { study, personal, locale } = share
  const seen = useMemo(() => {
    const events = sharedEvents(plan, { study, personal }, shareWords(locale))
    return occurrences({ ...plan, events }, now, now + AHEAD, new Set())
      .toSorted((a, b) => a.s - b.s)
      .slice(0, ROWS)
  }, [plan, study, personal, locale, now])

  const confirm = () => {
    if (asking === 'renew') onRenew()
    if (asking === 'remove') onRemove()
    setAsking(null)
  }

  return (
    <li className="grid gap-3 rounded-xl border border-line p-3.5" aria-labelledby={`${id}-title`}>
      <h3 id={`${id}-title`} className="sr-only">
        {share.name}
      </h3>
      <div className={FIELD}>
        <label htmlFor={`${id}-name`}>{m.share_name()}</label>
        <input
          id={`${id}-name`}
          className={INPUT}
          maxLength={80}
          value={name}
          aria-describedby={`${id}-name-hint`}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => {
            const next = name.trim()
            if (!next) setName(share.name)
            else if (next !== share.name) onChange({ name: next })
          }}
        />
        <p id={`${id}-name-hint`}>{m.share_name_hint()}</p>
      </div>
      {(
        [
          ['study', m.share_study()],
          ['personal', m.calendars_outside()],
        ] as const
      ).map(([side, label]) => (
        <div key={side} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 text-[0.8125rem]">
          <span className="text-muted">{label}</span>
          <Segmented
            label={label}
            value={share[side]}
            options={LEVELS()}
            onChange={(level) => {
              if (level !== share[side] && !busy) onChange({ [side]: level })
            }}
          />
        </div>
      ))}
      {(study === 'full' || personal === 'full') && (
        <p className="text-[0.78125rem] text-muted">{m.share_full_warning()}</p>
      )}
      <section aria-label={m.share_preview()} className="rounded-lg bg-surface-2 px-3 py-2.5 text-[0.8125rem]">
        <h4 className="text-[0.75rem] font-semibold text-muted">{m.share_preview()}</h4>
        {seen.length === 0 ? (
          <p className="mt-1 text-muted">{m.share_preview_none()}</p>
        ) : (
          <ul className="mt-1 grid gap-0.5">
            {seen.map((o) => (
              <li key={`${o.uid}-${o.s}`} className="flex gap-3">
                <span className="w-40 flex-none text-muted tabular-nums">
                  {fmtDay(startOfDay(o.s))}
                  {!o.allDay && ` · ${hm(o.s)}–${hm(o.e)}`}
                </span>
                <span className="min-w-0 truncate">{o.title}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <div className="grid gap-1 text-[0.8125rem]">
        <span className="text-muted">{m.share_address()}</span>
        <CopyValue value={address} labels={{ copy: m.sync_copy(), copied: m.sync_copied() }} />
      </div>
      {asking === null ? (
        <div className="flex flex-wrap gap-2 text-[0.8125rem]">
          <Button disabled={busy} onClick={() => setAsking('renew')}>
            {m.share_renew()}
          </Button>
          <Button disabled={busy} onClick={() => setAsking('remove')}>
            {m.share_remove()}
          </Button>
        </div>
      ) : (
        <div role="alert" className="flex flex-wrap items-center gap-2 text-[0.8125rem]">
          <p className="min-w-0 flex-[1_1_16rem]">{asking === 'renew' ? m.share_renew_ask() : m.share_remove_ask()}</p>
          <Button onClick={() => setAsking(null)}>{m.cancel()}</Button>
          <Button primary onClick={confirm}>
            {asking === 'renew' ? m.share_renew() : m.share_remove()}
          </Button>
        </div>
      )}
    </li>
  )
}
