import { fmtDay, fmtDuration } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { hm, parseLocal, type Plan, type PlanChange, type PlanEvent } from '@lc/plan-domain'
import { Button, calendarColor, Dot, Modal } from '@lc/ui'
import { useState } from 'react'

import { useKept } from '../../../shared/lib'
import { TimeChoices } from '../../../shared/ui'

const MINUTE = 60_000

interface Props {
  plan: Plan
  /** The sessions to mark done, or done sessions to log the time of; the dialog is open while there are any */
  uids: string[]
  /** Stores the change. Rejects with the reason when it cannot be stored: the dialog shows it */
  onChange: (change: PlanChange) => Promise<void>
  onClose: () => void
}

/**
 * Marks several sessions done at once and asks how long each took, so a bulk action does not leave them all
 * without a time. Each open session starts with its planned length chosen (LOOP-tick-planned); a row whose time is
 * taken back is marked done without one, as a choice the dialog counts. Given sessions that are all done already,
 * it only fills in the times that are chosen.
 */
export function LogDoneDialog({ plan, uids, onChange, onClose }: Props) {
  const { value, open, generation } = useKept(uids.length > 0 ? uids : null, (a, b) => a.join() === b.join())
  return <Rows key={generation} plan={plan} uids={value ?? []} open={open} onChange={onChange} onClose={onClose} />
}

const plannedOf = (e: PlanEvent) => (parseLocal(e.end) - parseLocal(e.start)) / MINUTE

function Rows({ plan, uids, open, onChange, onClose }: Props & { open: boolean }) {
  const sessions = uids.flatMap((uid) => plan.events.find((e) => e.uid === uid) ?? [])
  const filling = sessions.every((e) => e.done)
  // A done session keeps what it has: only an open one is given its plan to start from.
  const [times, setTimes] = useState<Record<string, number>>(() =>
    Object.fromEntries(sessions.filter((e) => !e.done).map((e) => [e.uid, plannedOf(e)])),
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const unlogged = sessions.filter((e) => times[e.uid] === undefined).length

  async function save() {
    const timed = Object.keys(times)
    // Done sessions left without a choice stay as they are: there is nothing to store for them.
    const marked = filling ? timed : uids
    if (!marked.length) {
      onClose()
      return
    }
    setBusy(true)
    setError('')
    try {
      await onChange({ type: 'events.done', uids: marked, done: true, ...(timed.length ? { actual: times } : {}) })
      onClose()
    } catch (err) {
      setError(m.save_failed({ reason: err instanceof Error ? err.message : String(err) }))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      title={filling ? m.log_fill_title({ count: sessions.length }) : m.log_done_title({ count: sessions.length })}
      closeLabel={m.close()}
      meta={filling ? m.log_fill_hint() : m.log_done_hint()}
      footer={
        <>
          {unlogged > 0 && (
            <span className="mr-auto text-[13px] text-muted">{m.log_done_unlogged({ count: unlogged })}</span>
          )}
          <Button onClick={onClose}>{m.cancel()}</Button>
          <Button primary disabled={busy} onClick={() => void save()}>
            {filling ? m.save() : m.mark_done()}
          </Button>
        </>
      }
      onClose={onClose}
    >
      <ul className="mt-3 grid max-h-[55dvh] gap-3 overflow-y-auto">
        {sessions.map((e) => {
          const s = parseLocal(e.start)
          const planned = plannedOf(e)
          const chosen = times[e.uid]
          return (
            <li
              key={e.uid}
              className="grid gap-1.5 border-b border-line-soft pb-3 last:border-b-0"
              style={calendarColor(plan.calendars.find((c) => c.id === e.calendar)?.color ?? '')}
            >
              <span className="flex min-w-0 items-baseline gap-2 text-[13.5px]">
                <Dot className="size-2.5 shrink-0 -translate-y-px" />
                <b className="truncate font-semibold">{e.title}</b>
              </span>
              <span className="text-[12.5px] text-muted tabular-nums">
                {fmtDay(s)} {hm(s)} · {m.spent_planned({ time: fmtDuration(planned * MINUTE) })} ·{' '}
                {chosen === undefined ? m.spent_not_logged() : fmtDuration(chosen * MINUTE)}
              </span>
              <TimeChoices
                planned={planned}
                chosen={chosen}
                disabled={busy}
                onChoose={(minutes) => setTimes((sofar) => ({ ...sofar, [e.uid]: minutes }))}
                onClear={
                  filling
                    ? undefined
                    : () =>
                        setTimes((sofar) => Object.fromEntries(Object.entries(sofar).filter(([uid]) => uid !== e.uid)))
                }
              />
            </li>
          )
        })}
      </ul>
      {error && (
        <p className="mt-2 text-[13px] text-today-ink" role="alert">
          {error}
        </p>
      )}
    </Modal>
  )
}
