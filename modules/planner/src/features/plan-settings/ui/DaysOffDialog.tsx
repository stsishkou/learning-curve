import { fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import {
  DAY_KINDS,
  DAY_NAME_MAX,
  DAY_REPEAT_WEEKS_MAX,
  SYSTEM_CALENDAR,
  blockedDays,
  blocksStudy,
  dayEntries,
  entryDays,
  isSystemCalendar,
  lastDayOf,
  parseDayDraft,
  parseLocal,
  planWithDay,
  switchesOf,
  ymd,
  type AwayDefaults,
  type DayDraft,
  type DayEntry,
  type DayKind,
  type Plan,
  type PlanChange,
} from '@lc/plan-domain'
import { Button, ChevronLeft, FIELD, INPUT, Modal, Pencil, Trash2 } from '@lc/ui'
import { useId, useMemo, useState, type SubmitEvent } from 'react'

import { useKept } from '../../../shared/lib'
import {
  daysText,
  AwaySwitchFields,
  DateField,
  DayOffAsk,
  dayKindName,
  ownSwitches,
  useDayOffAsk,
  type ChangePrice,
  type Rebalance,
} from '../../../shared/ui'

interface Props {
  plan: Plan
  open: boolean
  /** The moment "today" is read from: entries that ended before it are folded away */
  now: number | null
  /** Present where the plan can be changed: stores the changes in order, rejecting with the reason */
  onApply?: ((changes: PlanChange[]) => Promise<void>) | undefined
  /** Present where a course can be re-balanced: new days over open sessions offer it first, with its cost */
  rebalance?: Rebalance | undefined
  /** Present where the plan can be changed: opens the import of whole days from a calendar file */
  onImport?: (() => void) | undefined
  /**
   * The day the dialog was opened for, `YYYY-MM-DD`: the one entry that covers it opens to be changed, and a day
   * none covers opens the form of a new one there. Without it the dialog opens on its list
   */
  day?: string | undefined
  /** What the form opens as when it was asked for a kind of time away: the kind and the last day of a range */
  preset?: { kind: DayKind; to?: string | undefined; name?: string | undefined } | undefined
  /** Present where the calendar can show the days with what they move before they are stored */
  onShow?: ((changes: PlanChange[], price: ChangePrice | null) => void) | undefined
  /** Hidden while its change is shown on the calendar, keeping the form as it was */
  parked?: boolean | undefined
  /**
   * Present while days a stored change opened for study wait for a re-balance: said at the head of the list, with
   * the way to it
   */
  opened?: { days: string; count: number; onRebalance: () => void } | undefined
  onClose: () => void
}

const ICON = { size: 15, 'aria-hidden': true } as const
const CHIP =
  'inline-flex min-h-8 cursor-pointer items-center rounded-full border border-line-soft px-3 text-[0.8125rem] text-muted hover:text-ink has-checked:border-focus has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus'
const ROW_BUTTON =
  'inline-flex size-8 flex-none items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-focus'
const LINK =
  'inline-flex min-h-8 items-center text-[0.8125rem] font-semibold text-focus hover:underline max-md:min-h-11'
const WRAP = '@max-[26rem]:whitespace-normal @max-[26rem]:[overflow-wrap:anywhere]'
// Two fields to a row while the dialog has room; on a phone each takes the whole width.
const PAIR = 'grid grid-cols-2 items-start gap-3 @max-[26rem]:grid-cols-1'

const dayText = (day: string) => fmtShort(parseLocal(`${day}T00:00`))
const rangeText = ({ from, to }: Pick<DayEntry, 'from' | 'to'>) =>
  to && to !== from ? `${dayText(from)} – ${dayText(to)}` : dayText(from)
const titleOf = (entry: Pick<DayEntry, 'name' | 'kind'>) => entry.name ?? dayKindName(entry.kind)

/** What a row says under its title: its kind unless the title is the kind already, what it does to study, its repeat */
function lineOf(entry: DayEntry, away: AwayDefaults | undefined): string {
  const kind = dayKindName(entry.kind)
  return [
    titleOf(entry) === kind ? null : kind,
    blocksStudy(entry, away) ? m.days_off_no_study() : m.away_study(),
    entry.repeat
      ? m.days_off_repeat_row({
          every: m.days_off_repeat_every({ count: entry.repeat.weeks }),
          day: dayText(entry.repeat.until),
        })
      : null,
  ]
    .filter((part) => part !== null)
    .join(' · ')
}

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
  away,
  onEdit,
  onRemove,
}: {
  entry: DayEntry
  /** The kinds' switches as Settings have them */
  away: AwayDefaults | undefined
  onEdit?: (() => void) | undefined
  onRemove?: (() => void) | undefined
}) {
  const label = `${titleOf(entry)}, ${rangeText(entry)}`
  return (
    <li className="relative flex items-center gap-2 rounded-lg border-b border-line-soft px-1.5 py-1.5 last:border-b-0 has-[[data-open]:hover]:bg-surface-2">
      <span className="w-[9.5rem] flex-none text-[0.84375rem] text-ink tabular-nums @max-[26rem]:hidden">
        {rangeText(entry)}
      </span>
      {/* On a phone the days lead the line under the title, so a long name wraps whole instead of being cut. */}
      <span className="min-w-0 flex-1">
        {onEdit ? (
          // The title's button covers the whole row: a press anywhere on it opens the entry.
          <button
            type="button"
            data-open
            className={`block max-w-full truncate text-left text-[0.875rem] text-ink after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-focus ${WRAP}`}
            aria-label={m.days_off_change({ name: label })}
            onClick={onEdit}
          >
            {titleOf(entry)}
          </button>
        ) : (
          <span className={`block truncate text-[0.875rem] text-ink ${WRAP}`}>{titleOf(entry)}</span>
        )}
        <span className={`block truncate text-[0.75rem] text-muted ${WRAP}`}>
          <span className="hidden tabular-nums @max-[26rem]:inline">{rangeText(entry)} · </span>
          {lineOf(entry, away)}
        </span>
      </span>
      {onEdit && <Pencil {...ICON} className="pointer-events-none flex-none text-muted" />}
      {onRemove && (
        <button
          type="button"
          className={`${ROW_BUTTON} relative`}
          aria-label={m.days_off_remove({ name: label })}
          title={m.days_off_remove_one()}
          onClick={onRemove}
        >
          <Trash2 {...ICON} />
        </button>
      )}
    </li>
  )
}

interface Fields {
  kind: DayKind
  from: string
  to: string
  name: string
  /** 0 is an entry that comes once */
  weeks: number
  until: string
  own: { dayOff?: boolean; study?: boolean }
}

const fieldsOf = (entry: DayEntry): Fields => ({
  kind: entry.kind,
  from: entry.from,
  to: entry.to ?? '',
  name: entry.name ?? '',
  weeks: entry.repeat?.weeks ?? 0,
  until: entry.repeat?.until ?? '',
  own: {
    ...(entry.dayOff === undefined ? {} : { dayOff: entry.dayOff }),
    ...(entry.study === undefined ? {} : { study: entry.study }),
  },
})

function DaysOff({
  plan,
  open,
  now,
  day,
  preset,
  onApply,
  rebalance,
  onImport,
  onShow,
  parked = false,
  opened,
  onClose,
}: Props) {
  const ids = useId()
  const today = now === null ? '' : ymd(now)
  const entries = dayEntries(plan)
  const nextDay = (entry: DayEntry) => entryDays(entry).find((d) => d >= today) ?? entry.from
  const ahead = entries
    .filter((entry) => lastDayOf(entry) >= today)
    .toSorted((a, b) => nextDay(a).localeCompare(nextDay(b)))
  const earlier = entries
    .filter((entry) => lastDayOf(entry) < today)
    .toSorted((a, b) => lastDayOf(b).localeCompare(lastDayOf(a)))
  const personal = plan.calendars.find((c) => isSystemCalendar(c.id))?.name ?? SYSTEM_CALENDAR.name

  const fresh = (): Fields => ({
    kind: preset?.kind ?? 'off',
    from: day ?? today,
    to: preset?.to && preset.to > (day ?? today) ? preset.to : '',
    name: preset?.name ?? '',
    weeks: 0,
    until: '',
    own: {},
  })
  // Opened for a day one entry covers, the dialog is about that entry; two entries on a day are picked from the list.
  const [editing, setEditing] = useState<DayEntry | null>(() => {
    const covering = day === undefined || preset ? [] : entries.filter((entry) => entryDays(entry).includes(day))
    return covering.length === 1 ? (covering[0] ?? null) : null
  })
  // The list and the form are never on screen together: what a row's press opens is the whole dialog.
  const [forming, setForming] = useState(
    Boolean(onApply) && (day !== undefined || preset !== undefined || entries.length === 0),
  )
  const [fields, setFields] = useState<Fields>(() => (editing ? fieldsOf(editing) : fresh()))
  const { kind, from, to, name, weeks, until, own } = fields
  const set = (next: Partial<Fields>) => setFields((old) => ({ ...old, ...next }))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const draft: DayDraft = {
    ...(editing ? { id: editing.id } : {}),
    kind,
    from,
    ...(to && to !== from ? { to } : {}),
    ...(name.trim() ? { name: name.trim() } : {}),
    ...(weeks ? { repeat: { weeks, until } } : {}),
    ...own,
  }
  const usual = switchesOf({ kind }, plan.meta.away)
  const valid = Boolean(from) && (!to || to >= from) && parseDayDraft(draft) !== null
  const after = forming && valid ? planWithDay(plan, draft) : null
  const ask = useDayOffAsk(rebalance, plan, after, from, open && Boolean(onApply))
  // The days this change lets study back onto: said before it is stored, since nothing moves onto them by itself.
  const opening = useMemo(() => {
    if (!after) return []
    const kept = blockedDays(after)
    return [...blockedDays(plan)].filter((d) => d >= today && !kept.has(d)).toSorted()
  }, [plan, after, today])

  /** Opens the form: for `entry`, or for new days. */
  function form(entry: DayEntry | null) {
    setEditing(entry)
    setFields(entry ? fieldsOf(entry) : { ...fresh(), kind: 'off', from: today, to: '', name: '' })
    setError(null)
    setForming(true)
  }
  function list() {
    setEditing(null)
    setError(null)
    setForming(false)
  }

  async function send(changes: PlanChange[]) {
    if (!onApply) return
    setBusy(true)
    setError(null)
    try {
      await onApply(changes)
      list()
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
    // One change, so one press of Undo takes back the days and what they moved together.
    const save: PlanChange = { type: 'day.save', entry: draft, ...ask.follow }
    void send([save])
  }

  const remove = (entry: DayEntry) => void send([{ type: 'day.remove', id: entry.id }])
  const row = (entry: DayEntry) => (
    <Entry
      key={entry.id}
      entry={entry}
      away={plan.meta.away}
      onEdit={onApply ? () => form(entry) : undefined}
      onRemove={onApply ? () => remove(entry) : undefined}
    />
  )

  const listed = (
    <>
      {opened && (
        <div
          className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl border border-line bg-surface-2 px-3 py-2 text-[0.84375rem] text-ink"
          data-opened-offer
        >
          <span role="status" className="min-w-0 flex-1 basis-full md:basis-0">
            {m.opened_offer({ days: opened.days, count: opened.count })}
          </span>
          <Button type="button" onClick={opened.onRebalance}>
            {m.opened_offer_rebalance()}
          </Button>
        </div>
      )}
      {onImport && (
        <div className="-mb-3 flex justify-end">
          <button type="button" className={LINK} onClick={onImport}>
            {m.away_import()}
          </button>
        </div>
      )}
      {entries.length === 0 ? (
        <p className="text-[0.84375rem] text-muted">{m.days_off_none()}</p>
      ) : (
        <div>
          {ahead.length > 0 && <ul>{ahead.map(row)}</ul>}
          {earlier.length > 0 && (
            <details className="mt-1">
              <summary className="cursor-pointer py-1 text-[0.8125rem] text-muted hover:text-ink">
                {m.days_off_earlier({ count: earlier.length })}
              </summary>
              <ul>{earlier.map(row)}</ul>
            </details>
          )}
        </div>
      )}
      {error && (
        <p className="text-[0.8125rem] text-today-ink" role="alert">
          {error}
        </p>
      )}
    </>
  )

  const formed = (
    <form id={`${ids}-form`} className="grid grid-cols-1 gap-3" onSubmit={submit}>
      <div className="grid gap-1">
        {entries.length > 0 && (
          <button type="button" className={`${LINK} gap-1 justify-self-start`} onClick={list}>
            <ChevronLeft {...ICON} />
            {m.days_off_back()}
          </button>
        )}
        <h3 className="text-[0.9375rem] font-semibold text-ink">
          {editing ? m.days_off_changing({ name: `${titleOf(editing)}, ${rangeText(editing)}` }) : m.days_off_new()}
        </h3>
      </div>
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
                onChange={() => set({ kind: option })}
              />
              {dayKindName(option)}
            </label>
          ))}
        </div>
      </fieldset>
      <div className={PAIR}>
        <DateField
          className={FIELD}
          label={m.days_off_from()}
          required
          value={from}
          onChange={(next) => set({ from: next })}
        />
        <div className={FIELD}>
          <DateField
            className="contents"
            label={m.days_off_to()}
            min={from}
            value={to}
            aria-describedby={`${ids}-to-hint`}
            onChange={(next) => set({ to: next })}
          />
          <p id={`${ids}-to-hint`}>{m.days_off_to_hint()}</p>
        </div>
      </div>
      <div className={PAIR}>
        <div className={FIELD}>
          <label htmlFor={`${ids}-name`}>{m.days_off_name()}</label>
          <input
            id={`${ids}-name`}
            className={INPUT}
            maxLength={DAY_NAME_MAX}
            placeholder={dayKindName(kind)}
            value={name}
            onChange={(e) => set({ name: e.target.value })}
          />
        </div>
      </div>
      <div className={PAIR}>
        <div className={FIELD}>
          <label htmlFor={`${ids}-repeat`}>{m.days_off_repeat()}</label>
          <select
            id={`${ids}-repeat`}
            className={INPUT}
            value={weeks}
            onChange={(e) => set({ weeks: Number(e.target.value) })}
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
            onChange={(next) => set({ until: next })}
          />
        )}
      </div>
      <AwaySwitchFields
        value={switchesOf({ kind, ...own }, plan.meta.away)}
        onChange={(next) => set({ own: ownSwitches(next, usual) })}
      />
      {opening.length > 0 && (
        <p className="rounded-lg border border-line bg-surface-2 px-3 py-2 text-[0.8125rem] text-ink" data-opens>
          {m.days_off_opens({ days: daysText(opening) })}
        </p>
      )}
      {after && (
        <DayOffAsk
          ask={ask}
          plan={plan}
          after={after}
          onShow={onShow && ((price) => onShow([{ type: 'day.save', entry: draft, ...ask.follow }], price))}
        />
      )}
      {error && (
        <p className="text-[0.8125rem] text-today-ink" role="alert">
          {error}
        </p>
      )}
    </form>
  )

  return (
    <Modal
      open={open && !parked}
      title={m.days_off()}
      closeLabel={m.close()}
      meta={m.days_off_hint({ calendar: personal })}
      footer={
        forming ? (
          <>
            {editing && (
              <Button
                type="button"
                className="mr-auto"
                disabled={busy}
                aria-label={m.days_off_remove({ name: `${titleOf(editing)}, ${rangeText(editing)}` })}
                onClick={() => remove(editing)}
              >
                {m.days_off_remove_one()}
              </Button>
            )}
            <Button type="button" onClick={entries.length > 0 ? list : onClose}>
              {entries.length > 0 ? m.cancel() : m.close()}
            </Button>
            <Button primary type="submit" form={`${ids}-form`} disabled={busy || !from || ask.waiting}>
              {editing ? m.save() : m.add()}
            </Button>
          </>
        ) : (
          <>
            <Button type="button" onClick={onClose}>
              {m.close()}
            </Button>
            {onApply && (
              <Button primary type="button" onClick={() => form(null)}>
                {m.days_off_new()}
              </Button>
            )}
          </>
        )
      }
      // Parking closes the native dialog too, and its close event must not end the form.
      onClose={parked ? () => undefined : onClose}
    >
      {/* One column that never grows past the dialog: a long name wraps instead of widening the form. */}
      <div className="@container grid grid-cols-1 gap-4">{forming && onApply ? formed : listed}</div>
    </Modal>
  )
}
