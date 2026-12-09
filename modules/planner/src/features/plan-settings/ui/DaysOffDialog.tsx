import { fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import {
  DAY_KINDS,
  DAY_NAME_MAX,
  DAY_REPEAT_WEEKS_MAX,
  blocksStudy,
  dayEntries,
  lastDayOf,
  parseDayDraft,
  deadlineOf,
  parseLocal,
  planWithDay,
  sessionsUnder,
  switchesOf,
  slideMoves,
  ymd,
  type DayDraft,
  type DayEntry,
  type DayKind,
  type Plan,
  type PlanChange,
} from '@lc/plan-domain'
import { Button, FIELD, INPUT, Modal, Pencil, Trash2 } from '@lc/ui'
import { useId, useState, type SubmitEvent } from 'react'

import { useKept } from '../../../shared/lib'
import { AwaySwitchFields, DateField, dayKindName, ownSwitches } from '../../../shared/ui'

interface Props {
  plan: Plan
  open: boolean
  /** The moment "today" is read from: entries that ended before it are folded away */
  now: number | null
  /** Present where the plan can be changed: stores the changes in order, rejecting with the reason */
  onApply?: ((changes: PlanChange[]) => Promise<void>) | undefined
  /**
   * Present where a course can be re-balanced: called once the days are stored, with their first day and the
   * calendar to re-balance from it
   */
  onRebalance?: ((from: string, calendar: string) => void) | undefined
  /** Present where the plan can be changed: opens the import of whole days from a calendar file */
  onImport?: (() => void) | undefined
  /** The day the form opens with, `YYYY-MM-DD`; today without it */
  day?: string | undefined
  /** What the form opens as when it was asked for a kind of time away: the kind and the last day of a range */
  preset?: { kind: DayKind; to?: string | undefined } | undefined
  onClose: () => void
}

const ALL = ''
const ICON = { size: 15, 'aria-hidden': true } as const
const CHIP =
  'inline-flex min-h-8 cursor-pointer items-center rounded-full border border-line-soft px-3 text-[13px] text-muted hover:text-ink has-checked:border-focus has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus'
const CHOICE = 'flex cursor-pointer items-center gap-2 text-[13.5px] text-ink'
const CHOICE_HINT = 'pl-[1.6rem] text-[12.5px] text-muted'
const ROW_BUTTON =
  'inline-flex size-8 flex-none items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-focus'

const dayText = (day: string) => fmtShort(parseLocal(`${day}T00:00`))
const rangeText = ({ from, to }: Pick<DayEntry, 'from' | 'to'>) =>
  to && to !== from ? `${dayText(from)} – ${dayText(to)}` : dayText(from)
const lastEnd = (ends: (string | undefined)[]) => ends.reduce<string>((max, end) => (end && end > max ? end : max), '')
const titleOf = (entry: Pick<DayEntry, 'name' | 'kind'>) => entry.name ?? dayKindName(entry.kind)

/**
 * The days set apart from study: holidays, days off, sick leave, vacations and labels, kept beside the calendars.
 * Each one is stored as it is added, changed or removed, as a step of the history of its own.
 */
export function DaysOffDialog({ open, ...rest }: Props) {
  const kept = useKept(open ? true : null, () => true)
  return kept.value && <DaysOff key={kept.generation} open={kept.open} {...rest} />
}

function Entry({
  entry,
  plan,
  onEdit,
  onRemove,
}: {
  entry: DayEntry
  plan: Plan
  onEdit?: (() => void) | undefined
  onRemove?: (() => void) | undefined
}) {
  const scope = entry.calendars
    ? entry.calendars.map((id) => plan.calendars.find((c) => c.id === id)?.name ?? id).join(', ')
    : m.days_off_scope_all_short()
  return (
    <li className="flex items-center gap-2 border-b border-line-soft py-1.5 last:border-b-0">
      <span className="w-[9.5rem] flex-none text-[13.5px] text-ink tabular-nums">{rangeText(entry)}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] text-ink">{titleOf(entry)}</span>
        <span className="block truncate text-[12px] text-muted">
          {entry.name ? `${dayKindName(entry.kind)} · ` : ''}
          {blocksStudy(entry) ? scope : m.day_kind_note()}
          {entry.repeat
            ? ` · ${m.days_off_repeat_row({ every: m.days_off_repeat_every({ count: entry.repeat.weeks }), day: dayText(entry.repeat.until) })}`
            : ''}
        </span>
      </span>
      {onEdit && (
        <button
          type="button"
          className={ROW_BUTTON}
          aria-label={m.days_off_change({ name: `${titleOf(entry)}, ${rangeText(entry)}` })}
          onClick={onEdit}
        >
          <Pencil {...ICON} />
        </button>
      )}
      {onRemove && (
        <button
          type="button"
          className={ROW_BUTTON}
          aria-label={m.days_off_remove({ name: `${titleOf(entry)}, ${rangeText(entry)}` })}
          onClick={onRemove}
        >
          <Trash2 {...ICON} />
        </button>
      )}
    </li>
  )
}

function DaysOff({ plan, open, now, day, preset, onApply, onRebalance, onImport, onClose }: Props) {
  const ids = useId()
  const today = now === null ? '' : ymd(now)
  const entries = dayEntries(plan)
  const ahead = entries.filter((entry) => lastDayOf(entry) >= today)
  const earlier = entries.filter((entry) => lastDayOf(entry) < today)

  const [editing, setEditing] = useState<DayEntry | null>(null)
  const [kind, setKind] = useState<DayKind>(preset?.kind ?? 'off')
  const [from, setFrom] = useState(day ?? today)
  const [to, setTo] = useState(preset?.to && preset.to > (day ?? today) ? preset.to : '')
  const [name, setName] = useState('')
  // 0 is an entry that comes once.
  const [weeks, setWeeks] = useState(0)
  const [until, setUntil] = useState('')
  const [calendar, setCalendar] = useState(ALL)
  const [own, setOwn] = useState<{ dayOff?: boolean; study?: boolean }>({})
  const [choice, setChoice] = useState<'slide' | 'rebalance' | 'leave'>('slide')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const draft: DayDraft = {
    ...(editing ? { id: editing.id } : {}),
    kind,
    from,
    ...(to && to !== from ? { to } : {}),
    ...(name.trim() ? { name: name.trim() } : {}),
    ...(calendar === ALL ? {} : { calendars: [calendar] }),
    ...(weeks ? { repeat: { weeks, until } } : {}),
    ...own,
  }
  const usual = switchesOf({ kind }, plan.meta.away)
  const valid = Boolean(from) && (!to || to >= from) && parseDayDraft(draft) !== null
  const under = valid ? sessionsUnder(plan, draft).length : 0
  const moves = under ? slideMoves(planWithDay(plan, draft), { from, calendars: draft.calendars }) : []
  const moved = new Map(moves.map((move) => [move.uid, move.end]))
  const ends = {
    before: lastEnd(plan.events.filter((e) => moved.has(e.uid)).map((e) => e.end)),
    after: lastEnd(moves.map((move) => move.end)),
  }
  // A course the slide would carry onto its deadline day or past it, as a re-balance counts it: the one a
  // re-balance is offered for first.
  const late = plan.calendars.filter((c) => {
    const deadline = deadlineOf(plan, c.id)
    const mine = plan.events.filter((e) => e.calendar === c.id && moved.has(e.uid))
    return deadline !== null && mine.some((e) => (moved.get(e.uid) ?? '').slice(0, 10) >= deadline)
  })
  const [firstUnder] = under ? sessionsUnder(plan, draft) : []
  const course = late[0] ?? plan.calendars.find((c) => c.id === firstUnder?.calendar)
  const picked =
    choice === 'slide' && !moves.length ? 'leave' : choice === 'rebalance' && !onRebalance ? 'leave' : choice

  function load(entry: DayEntry | null) {
    setEditing(entry)
    setKind(entry?.kind ?? 'off')
    setFrom(entry?.from ?? today)
    setTo(entry?.to ?? '')
    setName(entry?.name ?? '')
    setWeeks(entry?.repeat?.weeks ?? 0)
    setUntil(entry?.repeat?.until ?? '')
    setCalendar(entry?.calendars?.[0] ?? ALL)
    setOwn({
      ...(entry?.dayOff === undefined ? {} : { dayOff: entry.dayOff }),
      ...(entry?.study === undefined ? {} : { study: entry.study }),
    })
    setError(null)
  }

  async function send(changes: PlanChange[], after: () => void) {
    if (!onApply) return
    setBusy(true)
    setError(null)
    try {
      await onApply(changes)
      after()
    } catch (err) {
      setError(m.save_failed({ reason: err instanceof Error ? err.message : String(err) }))
    } finally {
      setBusy(false)
    }
  }

  function submit(e: SubmitEvent) {
    e.preventDefault()
    if (to && to < from) {
      setError(m.days_off_error_order())
      return
    }
    if (weeks && !parseDayDraft(draft)) {
      setError(m.days_off_error_repeat())
      return
    }
    // One change, so one press of Undo takes back the days and the slide together.
    const save: PlanChange = { type: 'day.save', entry: draft, ...(picked === 'slide' ? { slide: true } : {}) }
    void send([save], () => {
      load(null)
      if (picked === 'rebalance' && course) onRebalance?.(from, course.id)
    })
  }

  const row = (entry: DayEntry) => (
    <Entry
      key={entry.id}
      entry={entry}
      plan={plan}
      onEdit={onApply ? () => load(entry) : undefined}
      onRemove={
        onApply
          ? () =>
              void send([{ type: 'day.remove', id: entry.id }], () => (editing?.id === entry.id ? load(null) : null))
          : undefined
      }
    />
  )

  return (
    <Modal
      open={open}
      title={m.days_off()}
      closeLabel={m.close()}
      meta={m.days_off_hint()}
      footer={
        <>
          {onImport && (
            <Button type="button" onClick={onImport}>
              {m.away_import()}
            </Button>
          )}
          <Button type="button" onClick={onClose}>
            {m.close()}
          </Button>
        </>
      }
      onClose={onClose}
    >
      <div className="grid gap-4">
        {entries.length === 0 ? (
          <p className="text-[13.5px] text-muted">{m.days_off_none()}</p>
        ) : (
          <div>
            {ahead.length > 0 && <ul>{ahead.map(row)}</ul>}
            {earlier.length > 0 && (
              <details className="mt-1">
                <summary className="cursor-pointer py-1 text-[13px] text-muted hover:text-ink">
                  {m.days_off_earlier({ count: earlier.length })}
                </summary>
                <ul>{earlier.map(row)}</ul>
              </details>
            )}
          </div>
        )}
        {onApply && (
          <form className="grid gap-3 border-t border-line pt-3" onSubmit={submit}>
            <h3 className="text-[14px] font-semibold text-ink">
              {editing ? m.days_off_changing({ name: `${titleOf(editing)}, ${rangeText(editing)}` }) : m.days_off_new()}
            </h3>
            <fieldset className={FIELD}>
              <legend>{m.preset_label()}</legend>
              <div className="flex flex-wrap gap-1.5">
                {DAY_KINDS.map((option) => (
                  <label key={option} className={CHIP}>
                    <input
                      type="radio"
                      name="kind"
                      className="sr-only"
                      value={option}
                      checked={kind === option}
                      onChange={() => setKind(option)}
                    />
                    {dayKindName(option)}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="grid grid-cols-2 items-start gap-3">
              <DateField className={FIELD} label={m.days_off_from()} required value={from} onChange={setFrom} />
              <div className={FIELD}>
                <DateField
                  className="contents"
                  label={m.days_off_to()}
                  min={from}
                  value={to}
                  aria-describedby={`${ids}-to-hint`}
                  onChange={setTo}
                />
                <p id={`${ids}-to-hint`}>{m.days_off_to_hint()}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 items-start gap-3">
              <div className={FIELD}>
                <label htmlFor={`${ids}-name`}>{m.days_off_name()}</label>
                <input
                  id={`${ids}-name`}
                  className={INPUT}
                  maxLength={DAY_NAME_MAX}
                  placeholder={dayKindName(kind)}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              {blocksStudy({ kind }) && (
                <div className={FIELD}>
                  <label htmlFor={`${ids}-scope`}>{m.days_off_scope()}</label>
                  <select
                    id={`${ids}-scope`}
                    className={INPUT}
                    value={calendar}
                    onChange={(e) => setCalendar(e.target.value)}
                  >
                    <option value={ALL}>{m.days_off_scope_all()}</option>
                    {plan.calendars.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 items-start gap-3">
              <div className={FIELD}>
                <label htmlFor={`${ids}-repeat`}>{m.days_off_repeat()}</label>
                <select
                  id={`${ids}-repeat`}
                  className={INPUT}
                  value={weeks}
                  onChange={(e) => setWeeks(Number(e.target.value))}
                >
                  <option value={0}>{m.days_off_repeat_none()}</option>
                  {Array.from({ length: DAY_REPEAT_WEEKS_MAX }, (_week, i) => i + 1).map((count) => (
                    <option key={count} value={count}>
                      {m.days_off_repeat_every({ count })}
                    </option>
                  ))}
                </select>
              </div>
              {weeks > 0 && (
                <DateField
                  className={FIELD}
                  label={m.days_off_repeat_until()}
                  required
                  min={from}
                  value={until}
                  onChange={setUntil}
                />
              )}
            </div>
            <AwaySwitchFields
              value={switchesOf({ kind, ...own }, plan.meta.away)}
              onChange={(next) => setOwn(ownSwitches(next, usual))}
            />
            {under > 0 && (
              <fieldset className="grid gap-2 rounded-lg border border-line bg-surface-2 px-3 py-2.5">
                <legend className="sr-only">{m.days_off_sessions({ count: under })}</legend>
                <p className="text-[13px] font-medium text-ink" role="status">
                  {m.days_off_sessions({ count: under })}
                </p>
                {moves.length > 0 && (
                  <div>
                    <label className={CHOICE}>
                      <input
                        type="radio"
                        name="sessions"
                        checked={picked === 'slide'}
                        aria-describedby={`${ids}-slide-hint`}
                        onChange={() => setChoice('slide')}
                      />
                      {m.days_off_slide()}
                    </label>
                    <p id={`${ids}-slide-hint`} className={CHOICE_HINT}>
                      {m.days_off_slide_hint({
                        count: moves.length,
                        before: dayText(ends.before.slice(0, 10)),
                        after: dayText(ends.after.slice(0, 10)),
                      })}
                    </p>
                    {late.length > 0 && (
                      <p className={`${CHOICE_HINT} text-today-ink`} data-late>
                        {m.days_off_slide_late({ name: late.map((c) => c.name).join(', ') })}
                      </p>
                    )}
                  </div>
                )}
                {onRebalance && course && (
                  <div>
                    <label className={CHOICE}>
                      <input
                        type="radio"
                        name="sessions"
                        checked={picked === 'rebalance'}
                        aria-describedby={`${ids}-rebalance-hint`}
                        onChange={() => setChoice('rebalance')}
                      />
                      {m.days_off_rebalance({ name: course.name })}
                    </label>
                    <p id={`${ids}-rebalance-hint`} className={CHOICE_HINT}>
                      {m.days_off_rebalance_hint()}
                    </p>
                  </div>
                )}
                <div>
                  <label className={CHOICE}>
                    <input
                      type="radio"
                      name="sessions"
                      checked={picked === 'leave'}
                      aria-describedby={`${ids}-leave-hint`}
                      onChange={() => setChoice('leave')}
                    />
                    {m.days_off_leave()}
                  </label>
                  <p id={`${ids}-leave-hint`} className={CHOICE_HINT}>
                    {m.days_off_leave_hint()}
                  </p>
                </div>
              </fieldset>
            )}
            {error && (
              <p className="text-[13px] text-today-ink" role="alert">
                {error}
              </p>
            )}
            <div className="flex justify-end gap-2">
              {editing && (
                <Button type="button" onClick={() => load(null)}>
                  {m.cancel()}
                </Button>
              )}
              <Button primary type="submit" disabled={busy || !from}>
                {editing ? m.save() : m.add()}
              </Button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  )
}
