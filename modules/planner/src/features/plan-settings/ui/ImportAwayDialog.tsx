import { fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import {
  AWAY_KINDS,
  offerChange,
  parseAwayIcs,
  parseLocal,
  switchesOf,
  type AwayKind,
  type AwayOffer,
  type Plan,
  type PlanChange,
} from '@lc/plan-domain'
import { Button, FIELD, INPUT, Modal } from '@lc/ui'
import { useId, useMemo, useState } from 'react'

import { useKept } from '../../../shared/lib'
import {
  DayOffAsk,
  askedChanges,
  awayKindName,
  ownSwitches,
  useDayOffAsk,
  withFollow,
  type Rebalance,
} from '../../../shared/ui'

interface Props {
  plan: Plan
  open: boolean
  /** Present where the plan can be changed: stores the changes in order, rejecting with the reason */
  onApply?: ((changes: PlanChange[]) => Promise<void>) | undefined
  /** Present where the host can re-balance */
  rebalance?: Rebalance | undefined
  onClose: () => void
}

interface Row extends AwayOffer {
  picked: boolean
}

const dayText = (day: string) => fmtShort(parseLocal(`${day}T00:00`))

/**
 * Whole days of a calendar file (`.ics`), kept as time away: each with its kind and its two switches, chosen before
 * anything is stored. A file made by the planner brings its kinds and switches back.
 */
export function ImportAwayDialog({ open, ...rest }: Props) {
  const kept = useKept(open ? true : null, () => true)
  return kept.value && <ImportAway key={kept.generation} open={kept.open} {...rest} />
}

function ImportAway({ plan, open, onApply, rebalance, onClose }: Props) {
  const ids = useId()
  const [rows, setRows] = useState<Row[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const picked = (rows ?? []).filter((row) => row.picked)
  // The days picked are asked about once, together, as Days off asks about one entry.
  const asked = useMemo(
    () => askedChanges(plan, (rows ?? []).filter((row) => row.picked).map(offerChange)),
    [plan, rows],
  )
  const ask = useDayOffAsk(rebalance, plan, asked?.after ?? null, asked?.start ?? '', open && Boolean(onApply))

  async function read(file: File | undefined) {
    if (!file) return
    setError(null)
    const offers = parseAwayIcs(await file.text())
    setRows(offers.map((offer) => ({ ...offer, picked: true })))
  }

  const update = (key: string, change: (row: Row) => Row) =>
    setRows((all) => (all ?? []).map((row) => (row.key === key ? change(row) : row)))

  const retype = (row: Row, kind: AwayKind): Row => {
    const { dayOff: _dayOff, study: _study, ...rest } = row
    return { ...rest, kind }
  }

  const reswitch = (row: Row, next: { dayOff: boolean; study: boolean }): Row => {
    const { dayOff: _dayOff, study: _study, ...rest } = row
    return { ...rest, ...ownSwitches(next, switchesOf({ kind: row.kind }, plan.meta.away)) }
  }

  async function store() {
    if (!onApply || !picked.length) return
    setBusy(true)
    try {
      const changes = picked.map(offerChange)
      await onApply(asked ? withFollow(plan, changes, ask.follow, ask.slide) : changes)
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
      title={m.away_import()}
      closeLabel={m.close()}
      meta={m.away_import_hint()}
      footer={
        <>
          <Button type="button" onClick={onClose}>
            {m.cancel()}
          </Button>
          <Button
            primary
            type="button"
            disabled={busy || !picked.length || !onApply || ask.waiting}
            onClick={() => void store()}
          >
            {m.away_import_store({ count: picked.length })}
          </Button>
        </>
      }
      onClose={onClose}
    >
      <div className="grid gap-4">
        <div className={FIELD}>
          <label htmlFor={`${ids}-file`}>{m.away_import_file()}</label>
          <input
            id={`${ids}-file`}
            className={INPUT}
            type="file"
            accept=".ics,text/calendar"
            onChange={(e) => void read(e.target.files?.[0])}
          />
        </div>
        {rows?.length === 0 && <p className="text-[0.84375rem] text-muted">{m.away_import_none()}</p>}
        {rows && rows.length > 0 && (
          <ul className="grid gap-2" data-away-import>
            {rows.map((row) => {
              const switches = switchesOf(row, plan.meta.away)
              const days = row.from === row.to ? dayText(row.from) : `${dayText(row.from)} – ${dayText(row.to)}`
              return (
                <li key={row.key} className="grid gap-1.5 rounded-lg border border-line px-3 py-2 text-[0.84375rem]">
                  <label className="flex items-center gap-2 font-medium text-ink">
                    <input
                      type="checkbox"
                      checked={row.picked}
                      onChange={(e) => update(row.key, (r) => ({ ...r, picked: e.target.checked }))}
                    />
                    <span className="min-w-0 truncate">{row.title || awayKindName(row.kind)}</span>
                    <span className="ml-auto shrink-0 font-normal text-muted tabular-nums">{days}</span>
                  </label>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted">
                    <select
                      className={`${INPUT} w-auto`}
                      aria-label={m.away_import_kind({ title: row.title })}
                      value={row.kind}
                      onChange={(e) => {
                        const kind = AWAY_KINDS.find((k) => k === e.target.value)
                        if (kind) update(row.key, (r) => retype(r, kind))
                      }}
                    >
                      {AWAY_KINDS.map((kind) => (
                        <option key={kind} value={kind}>
                          {awayKindName(kind)}
                        </option>
                      ))}
                    </select>
                    {row.kind !== 'busy' && (
                      <>
                        <label className="flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={switches.dayOff}
                            onChange={(e) =>
                              update(row.key, (r) => reswitch(r, { ...switches, dayOff: e.target.checked }))
                            }
                          />
                          {m.away_day_off()}
                        </label>
                        <label className="flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={switches.study}
                            onChange={(e) =>
                              update(row.key, (r) => reswitch(r, { ...switches, study: e.target.checked }))
                            }
                          />
                          {m.away_study()}
                        </label>
                      </>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
        {asked && <DayOffAsk ask={ask} plan={plan} after={asked.after} />}
        {error && (
          <p className="text-[0.8125rem] text-today-ink" role="alert">
            {error}
          </p>
        )}
      </div>
    </Modal>
  )
}
