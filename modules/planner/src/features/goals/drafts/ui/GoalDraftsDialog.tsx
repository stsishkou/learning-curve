import { fmtDay } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { parseLocal, type Plan, type PlanChange, type PlanEvent } from '@lc/plan-domain'
import { Button, Dot, INPUT, Modal, calendarColor } from '@lc/ui'
import { useId, useState } from 'react'

import { useKept } from '../../../../shared/lib'
import { draftedSessions } from '../model/drafted'

type GoalDecide = Extract<PlanChange, { type: 'goal.decide' }>

interface Props {
  open: boolean
  /** The whole plan: a draft in a hidden calendar waits for an answer too */
  plan: Plan
  /** Stores the answer, rejecting with the reason */
  onApply: (change: GoalDecide) => Promise<void>
  onClose: () => void
}

interface Row {
  keep: boolean
  goal: string
}

/** Every goal an agent drafted, by course: each kept as edited or dropped, all in one answer. */
export function GoalDraftsDialog({ open, ...rest }: Props) {
  const kept = useKept(open ? true : null, () => true)
  return kept.value && <DraftsForm key={kept.generation} open={kept.open} {...rest} />
}

function DraftsForm({ open, plan, onApply, onClose }: Props) {
  const ids = useId()
  // The drafts as the dialog opened: an answer stored elsewhere meanwhile does not reshuffle the rows.
  const [drafts] = useState<PlanEvent[]>(() => draftedSessions(plan))
  const [rows, setRows] = useState<Readonly<Record<string, Row>>>(() =>
    Object.fromEntries(drafts.map((e) => [e.uid, { keep: true, goal: e.goalDraft ?? '' }])),
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const kept = drafts.filter((e) => rows[e.uid]?.keep && rows[e.uid]?.goal.trim())
  const dropped = drafts.length - kept.length
  const courses = [...new Set(drafts.map((e) => e.calendar))].map((id) => ({
    calendar: plan.calendars.find((c) => c.id === id),
    id,
    sessions: drafts.filter((e) => e.calendar === id),
  }))

  function edit(uid: string, row: Partial<Row>) {
    setRows((sofar) => {
      const was = sofar[uid] ?? { keep: true, goal: '' }
      return { ...sofar, [uid]: { ...was, ...row } }
    })
  }

  async function answer(change: GoalDecide) {
    setBusy(true)
    setError('')
    try {
      await onApply(change)
      onClose()
    } catch (err) {
      setError(m.save_failed({ reason: err instanceof Error ? err.message : String(err) }))
    } finally {
      setBusy(false)
    }
  }
  const keepChecked = () =>
    void answer({
      type: 'goal.decide',
      keep: kept.map((e) => ({ uid: e.uid, goal: rows[e.uid]?.goal.trim() ?? '' })),
      drop: drafts.filter((e) => !kept.includes(e)).map((e) => e.uid),
    })
  const dropAll = () => void answer({ type: 'goal.decide', keep: [], drop: drafts.map((e) => e.uid) })

  return (
    <Modal
      open={open}
      size="wide"
      title={m.goal_drafts_title()}
      closeLabel={m.close()}
      meta={m.goal_drafts_hint()}
      footer={
        <>
          {dropped > 0 && kept.length > 0 && (
            <p className="mr-auto self-center text-[0.8125rem] text-muted">
              {m.goal_drafts_dropping({ count: dropped })}
            </p>
          )}
          <Button onClick={onClose}>{m.cancel()}</Button>
          <Button disabled={busy || !drafts.length} onClick={dropAll}>
            {m.goal_drafts_drop_all()}
          </Button>
          <Button primary disabled={busy || !kept.length} onClick={keepChecked}>
            {m.goal_drafts_keep({ count: kept.length })}
          </Button>
        </>
      }
      onClose={onClose}
    >
      <div className="grid gap-5">
        {courses.map(({ calendar, id, sessions }) => (
          <section
            key={id}
            aria-labelledby={`${ids}-${id}`}
            className="grid gap-3"
            style={calendarColor(calendar?.color)}
          >
            <h3 id={`${ids}-${id}`} className="flex items-baseline gap-2 text-[0.875rem] font-semibold">
              <Dot className="size-2.5 flex-none -translate-y-px" />
              {calendar?.name ?? id}
            </h3>
            <ul className="grid gap-3">
              {sessions.map((e) => {
                const row = rows[e.uid] ?? { keep: true, goal: '' }
                return (
                  <li key={e.uid} className="grid gap-1.5">
                    <label className="flex items-baseline gap-2.5 text-[0.84375rem]">
                      <input
                        type="checkbox"
                        className="size-4 flex-none translate-y-0.5 accent-focus"
                        checked={row.keep}
                        disabled={busy}
                        onChange={(ev) => edit(e.uid, { keep: ev.target.checked })}
                      />
                      <span className="min-w-0">
                        {e.title} <span className="text-muted tabular-nums">· {fmtDay(parseLocal(e.start))}</span>
                      </span>
                    </label>
                    <div className="pl-6.5">
                      <textarea
                        className={`${INPUT} field-sizing-content max-h-[8lh] min-h-[1lh] resize-none text-[0.875rem]/[1.45] ${row.keep ? '' : 'text-muted line-through'}`}
                        aria-label={m.goal_drafts_field({ title: e.title })}
                        rows={1}
                        maxLength={300}
                        autoComplete="off"
                        disabled={busy}
                        value={row.goal}
                        // A goal is one line: a break typed or pasted becomes a space.
                        onChange={(ev) => edit(e.uid, { goal: ev.target.value.replaceAll(/[ \t]*\r?\n[ \t]*/g, ' ') })}
                      />
                    </div>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
        {!drafts.length && <p className="text-[0.84375rem] text-muted">{m.goal_drafts_none()}</p>}
        {error && (
          <p className="text-[0.8125rem] text-today-ink" role="alert">
            {error}
          </p>
        )}
      </div>
    </Modal>
  )
}
