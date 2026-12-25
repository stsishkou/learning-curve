import { fmtDay } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { hm, parseLocal, TRASH_DAYS, type Plan, type PlanChange, type PlanTrash } from '@lc/plan-domain'
import { Button, calendarColor, Dot, Modal, Trash2 } from '@lc/ui'
import { useEffect, useRef, useState, type ReactNode } from 'react'

interface Props {
  /** The plan on screen: where a removed event's calendar gets its name and color */
  plan: Plan
  /** The removed events and calendars, each with the day it was removed */
  trash: PlanTrash
  /** The parent owns it and sets it to false in `onClose` */
  open: boolean
  /** Stores one change. Rejects with the reason when it cannot be stored: the dialog shows it */
  onChange: (change: PlanChange) => Promise<void>
  onClose: () => void
}

/** What is ticked: calendar ids and event uids, only ever ones still in the trash. */
interface Picked {
  calendars: ReadonlySet<string>
  events: ReadonlySet<string>
}

const NOTHING: Picked = { calendars: new Set(), events: new Set() }

const keep = (picked: Picked, trash: PlanTrash): Picked => ({
  calendars: new Set(trash.calendars.map((t) => t.calendar.id).filter((id) => picked.calendars.has(id))),
  events: new Set(trash.events.map((t) => t.event.uid).filter((uid) => picked.events.has(uid))),
})

/**
 * Removed events and calendars wait here for `TRASH_DAYS` days. Each can be restored or deleted for good; ticked ones
 * can be restored or deleted together, and so can the whole trash.
 */
export function TrashDialog({ plan, trash, open, onChange, onClose }: Props) {
  const [error, setError] = useState('')
  const [picked, setPicked] = useState<Picked>(NOTHING)
  const [asking, setAsking] = useState<'picked' | 'all' | null>(null)
  const [busy, setBusy] = useState(false)
  const cancel = useRef<HTMLSpanElement>(null)
  const [seen, setSeen] = useState({ trash, open })
  const chosen = {
    calendars: trash.calendars.map((t) => t.calendar.id).filter((id) => picked.calendars.has(id)),
    events: trash.events.map((t) => t.event.uid).filter((uid) => picked.events.has(uid)),
  }
  const count = chosen.calendars.length + chosen.events.length
  const total = trash.calendars.length + trash.events.length
  const all = total > 0 && count === total

  // An item that left the trash leaves the choice, so it is not ticked if it comes back; closing forgets the choice.
  if (seen.trash !== trash || seen.open !== open) {
    setSeen({ trash, open })
    const kept = open ? keep(picked, trash) : NOTHING
    setPicked(kept)
    if (!open || kept.calendars.size + kept.events.size !== picked.calendars.size + picked.events.size) setAsking(null)
  }

  // The button that asked is gone; Cancel takes the focus, as the safe answer. It sits in the footer that stays in view,
  // and focusing it would otherwise scroll the list away from the rows the person was looking at.
  useEffect(() => {
    if (asking) cancel.current?.querySelector('button')?.focus({ preventScroll: true })
  }, [asking])

  function choose(next: Picked) {
    setPicked(next)
    // The number asked has to be the number deleted.
    setAsking(null)
  }

  function toggle(kind: keyof Picked, id: string) {
    const ids = new Set(picked[kind])
    if (!ids.delete(id)) ids.add(id)
    choose(kind === 'calendars' ? { ...picked, calendars: ids } : { ...picked, events: ids })
  }

  async function run(change: PlanChange) {
    setBusy(true)
    try {
      await onChange(change)
      setError('')
    } catch (err) {
      setError(m.save_failed({ reason: err instanceof Error ? err.message : String(err) }))
    }
    setBusy(false)
    setAsking(null)
  }

  return (
    <Modal
      open={open}
      size="wide"
      title={m.trash()}
      closeLabel={m.close()}
      meta={m.trash_hint({ days: TRASH_DAYS })}
      head={
        total > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-x-3 text-[0.8125rem]">
            <label className="flex items-center gap-2 max-md:min-h-11">
              <input
                type="checkbox"
                checked={all}
                ref={(box) => {
                  if (box) box.indeterminate = count > 0 && !all
                }}
                onChange={() =>
                  choose(
                    all
                      ? NOTHING
                      : {
                          calendars: new Set(trash.calendars.map((t) => t.calendar.id)),
                          events: new Set(trash.events.map((t) => t.event.uid)),
                        },
                  )
                }
              />
              {m.trash_select_all()}
            </label>
            {count > 0 && <span className="text-muted tabular-nums">{m.list_selected({ count })}</span>}
          </div>
        )
      }
      footer={
        <>
          {total > 0 && (
            <span className="mr-auto flex flex-wrap items-center gap-2">
              {asking ? (
                <>
                  <span className="text-[0.8125rem] text-today-ink">
                    {m.trash_delete_confirm({ count: asking === 'all' ? total : count })}
                  </span>
                  <Button
                    className="border-today text-today-ink"
                    disabled={busy}
                    onClick={() =>
                      void run(asking === 'all' ? { type: 'trash.empty' } : { type: 'trash.empty', ...chosen })
                    }
                  >
                    {m.trash_delete_now()}
                  </Button>
                  <span ref={cancel} className="contents">
                    <Button onClick={() => setAsking(null)}>{m.cancel()}</Button>
                  </span>
                </>
              ) : count > 0 ? (
                <>
                  <Button disabled={busy} onClick={() => void run({ type: 'trash.restore', ...chosen })}>
                    {m.trash_restore_selected({ count })}
                  </Button>
                  <Button disabled={busy} onClick={() => setAsking('picked')}>
                    {m.trash_delete_selected({ count })}
                  </Button>
                </>
              ) : (
                <>
                  <Button disabled={busy} onClick={() => void run({ type: 'trash.restore' })}>
                    {m.trash_restore_all()}
                  </Button>
                  <Button disabled={busy} onClick={() => setAsking('all')}>
                    {m.trash_empty_now()}
                  </Button>
                </>
              )}
            </span>
          )}
          <Button onClick={onClose}>{m.close()}</Button>
        </>
      }
      onClose={onClose}
    >
      {total === 0 && <p className="mt-6 mb-2 text-center text-[0.875rem] text-muted">{m.trash_empty()}</p>}

      {trash.calendars.length > 0 && (
        <Section title={m.calendars()}>
          {trash.calendars.map(({ calendar, events, daysLeft }) => (
            <Row
              key={calendar.id}
              color={calendar.color}
              title={calendar.name}
              detail={m.events_count({ count: events })}
              daysLeft={daysLeft}
              picked={picked.calendars.has(calendar.id)}
              busy={busy}
              onPick={() => toggle('calendars', calendar.id)}
              onRestore={() => void run({ type: 'trash.restore', calendars: [calendar.id] })}
              onDelete={() => void run({ type: 'trash.empty', calendars: [calendar.id] })}
            />
          ))}
        </Section>
      )}
      {trash.events.length > 0 && (
        <Section title={m.stat_events()}>
          {trash.events.map(({ event, daysLeft }) => {
            const calendar = plan.calendars.find((c) => c.id === event.calendar)
            const s = parseLocal(event.start)
            return (
              <Row
                key={event.uid}
                color={calendar?.color}
                title={event.title}
                detail={`${calendar?.name ?? ''} · ${fmtDay(s)}${event.allDay ? '' : ` ${hm(s)}`}`}
                daysLeft={daysLeft}
                picked={picked.events.has(event.uid)}
                busy={busy}
                onPick={() => toggle('events', event.uid)}
                onRestore={() => void run({ type: 'trash.restore', events: [event.uid] })}
                onDelete={() => void run({ type: 'trash.empty', events: [event.uid] })}
              />
            )
          })}
        </Section>
      )}

      {error && (
        <p className="mt-2 text-[0.8125rem] text-today-ink" role="alert">
          {error}
        </p>
      )}
    </Modal>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <h3 className="mt-4 mb-1.5 text-[0.8125rem] font-semibold text-muted">{title}</h3>
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-1">{children}</ul>
    </>
  )
}

interface RowProps {
  color: string | undefined
  title: string
  detail: string
  daysLeft: number
  picked: boolean
  /** A save is running: the actions wait for it */
  busy: boolean
  onPick: () => void
  onRestore: () => void
  onDelete: () => void
}

function Row({ color, title, detail, daysLeft, picked, busy, onPick, onRestore, onDelete }: RowProps) {
  // On a phone the controls take a second line under the title, which would otherwise be squeezed to nothing.
  return (
    <li
      className="grid grid-cols-[auto_auto_minmax(0,1fr)_auto_auto] items-center gap-x-2.5 gap-y-1 rounded-xl border border-line-soft py-2 pr-3 pl-1.5 text-[0.84375rem] md:grid-cols-[auto_auto_minmax(0,1fr)_auto_auto_auto]"
      style={calendarColor(color)}
    >
      <label className="grid place-items-center self-stretch px-1.5 max-md:row-span-2 max-md:min-h-11 max-md:min-w-11">
        <input type="checkbox" aria-label={m.list_select({ title })} checked={picked} onChange={onPick} />
      </label>
      <Dot className="size-2.5" />
      <span className="min-w-0 max-md:col-span-3">
        <b className="block truncate font-medium">{title}</b>
        <small className="block truncate text-[0.78125rem] text-muted tabular-nums">{detail}</small>
      </span>
      <em
        className={`text-[0.78125rem] whitespace-nowrap not-italic tabular-nums max-md:col-start-3 ${daysLeft <= 3 ? 'text-today-ink' : 'text-muted'}`}
      >
        {m.trash_days_left({ count: daysLeft })}
      </em>
      <Button className="max-md:min-h-11" aria-label={`${m.restore()}: ${title}`} disabled={busy} onClick={onRestore}>
        {m.restore()}
      </Button>
      <Button
        className="grid place-items-center px-2.5 max-md:min-h-11 max-md:min-w-11"
        aria-label={m.trash_delete_one({ title })}
        data-tip={m.trash_delete_one({ title })}
        disabled={busy}
        onClick={onDelete}
      >
        <Trash2 size={14} aria-hidden />
      </Button>
    </li>
  )
}
