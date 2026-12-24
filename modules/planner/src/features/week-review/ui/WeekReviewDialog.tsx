import { fmtCapacity, fmtDay, fmtHours, fmtRatio, fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import {
  DAY,
  goalsBetween,
  hm,
  isSession,
  MIN_LOGGED,
  NOTE_MAX,
  parseLocal,
  weekFigures,
  weekReview,
  ymd,
  type ModuleGoal,
  type Plan,
  type PlanChange,
  type PlanEvent,
} from '@lc/plan-domain'
import { weekDraft, type SessionNote, type WeekDraft } from '@lc/plan-domain/notes'
import { ArrowRight, Button, calendarColor, Dot, INPUT, Menu, Modal } from '@lc/ui'
import { useId, useState, type ReactNode } from 'react'

import { useKept, type SessionActions } from '../../../shared/lib'
import { CopyToChat, MoveResult, type MoveOutcome } from '../../../shared/ui'
import { draftFacts, draftNote } from '../model/draft-text'

interface Props {
  plan: Plan
  /** Monday of the week to review, Minsk wall-clock ms; null keeps the dialog closed */
  monday: number | null
  /** Minsk wall-clock ms; null before the clock is known */
  now: number | null
  /** Present when the plan can be edited: opens the catch-up scenarios for the sessions that were missed */
  onCatchUp?: (() => void) | undefined
  /** Shows the following week in the calendar */
  onNextWeek: () => void
  /** Present where the plan can be changed: what can be done to each missed session */
  actions?: SessionActions | undefined
  /** The person's notes on their sessions, by key: the draft of a review takes the Key notes of the week's sessions */
  notes?: ReadonlyMap<string, SessionNote> | undefined
  /** Present where the plan can be changed: keeps the review with its note. Rejects with the reason */
  onChange?: ((change: PlanChange) => Promise<void>) | undefined
  onClose: () => void
}

/**
 * The end-of-week look back: hours done against the plan, the time they really took, which of the week's goals
 * were met, what was missed, and the goals the next week brings.
 */
export function WeekReviewDialog({ monday: asked, now, ...rest }: Props) {
  // A closing dialog fades out with the week it showed.
  const { value: monday, open } = useKept(asked, (a, b) => a === b)
  return (
    <Modal
      open={open}
      title={m.review_title()}
      closeLabel={m.close()}
      meta={monday !== null && `${fmtShort(monday)} – ${fmtShort(monday + 6 * DAY)}`}
      footer={
        <>
          <Button
            className="flex items-center gap-1.5"
            onClick={() => {
              rest.onClose()
              rest.onNextWeek()
            }}
          >
            {m.review_go_next()} <ArrowRight size={15} aria-hidden />
          </Button>
          <Button primary onClick={rest.onClose}>
            {m.close()}
          </Button>
        </>
      }
      onClose={rest.onClose}
    >
      {monday !== null && now !== null && (
        // Remounts for another week, so the note starts from that week's own.
        <Review key={monday} monday={monday} now={now} {...rest} />
      )}
    </Modal>
  )
}

function Goals({ plan, goals }: { plan: Plan; goals: ModuleGoal[] }) {
  return (
    <ul className="mt-1.5 grid gap-1.5 text-[0.84375rem]">
      {goals.map((goal) => {
        const met = goal.done === goal.sessions
        return (
          <li
            key={`${goal.calendar}-${goal.title}`}
            className="flex items-baseline gap-2"
            style={calendarColor(plan.calendars.find((c) => c.id === goal.calendar)?.color)}
          >
            <Dot className="size-[9px] -translate-y-px" />
            <span className="min-w-0 flex-1">{goal.title}</span>
            <em className={`flex-none not-italic tabular-nums ${met ? 'text-done-ink' : 'text-muted'}`}>
              {met ? `✓ ${m.done()}` : `${goal.done}/${goal.sessions}`}
            </em>
          </li>
        )
      })}
    </ul>
  )
}

function Review({
  plan,
  monday,
  now,
  notes,
  onCatchUp,
  actions,
  onChange,
  onClose,
}: Props & { monday: number; now: number }) {
  const review = weekReview(plan, monday, now)
  const figures = weekFigures(plan, monday)
  const missed = plan.events
    .filter((e) => {
      const start = parseLocal(e.start)
      return isSession(e) && !e.done && start >= monday && start < monday + 7 * DAY && parseLocal(e.end) <= now
    })
    .toSorted((a, b) => a.start.localeCompare(b.start))
  const next = goalsBetween(plan, monday + 7 * DAY, monday + 14 * DAY)
  const met = review.goals.filter((goal) => goal.done === goal.sessions).length
  const { accuracy } = review
  // The week's pace once enough of it is logged; until then, how much of it is.
  const paceNote =
    accuracy.pace !== null
      ? m.pace_note_logged({ ratio: fmtRatio(accuracy.pace), count: accuracy.logged })
      : accuracy.done
        ? `${m.dash_pace_logged({ logged: accuracy.logged, done: accuracy.done })} · ${m.dash_pace_wait({ count: MIN_LOGGED })}`
        : ''
  const heading = 'mt-4 text-[0.75rem] font-semibold tracking-wide text-muted uppercase'

  return (
    <>
      <div className="mt-3.5 grid grid-cols-2 gap-2 md:grid-cols-4">
        <Tile
          label={m.review_hours()}
          note={m.review_hours_note({
            planned: fmtHours(figures.planned),
            capacity: fmtCapacity(figures.capacity, figures.reasons),
          })}
        >
          {fmtHours(figures.done)}
        </Tile>
        <Tile label={m.review_spent()} note={paceNote}>
          {fmtHours(review.spent)}
        </Tile>
        <Tile label={m.review_sessions()} note={m.dash_of({ total: review.sessions })}>
          {review.doneSessions}
        </Tile>
        <Tile label={m.review_goals()} note={m.dash_of({ total: review.goals.length })}>
          {met}
        </Tile>
      </div>

      <h3 className={heading}>{m.goals_week()}</h3>
      {review.goals.length ? (
        <Goals plan={plan} goals={review.goals} />
      ) : (
        <p className="mt-1.5 text-[0.84375rem] text-muted">{m.goals_week_none()}</p>
      )}

      {review.missed > 0 && (
        <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-line px-3.5 py-2 text-[0.84375rem]">
          <span className="min-w-0 flex-1 text-today-ink">
            {m.review_missed({ count: review.missed })}
            {review.skipped > 0 && <span className="text-muted"> · {m.review_skipped({ count: review.skipped })}</span>}
          </span>
          {onCatchUp && (
            <button
              type="button"
              className="hit font-semibold text-focus hover:underline"
              onClick={() => {
                onClose()
                onCatchUp()
              }}
            >
              {m.catchup()}
            </button>
          )}
        </p>
      )}

      {missed.length > 0 && <Missed plan={plan} sessions={missed} actions={actions} />}

      {next.length > 0 && (
        <>
          <h3 className={heading}>{m.review_next()}</h3>
          <Goals plan={plan} goals={next} />
        </>
      )}

      {onChange && (
        <Note plan={plan} monday={monday} draft={weekDraft(plan, notes ?? NO_NOTES, monday, now)} onChange={onChange} />
      )}
    </>
  )
}

/** The week's sessions that are over and not done, each with what can still be done to it. */
function Missed({
  plan,
  sessions,
  actions,
}: {
  plan: Plan
  sessions: PlanEvent[]
  actions: SessionActions | undefined
}) {
  const [moved, setMoved] = useState<MoveOutcome>(null)
  return (
    <>
      <ul className="mt-2 grid grid-cols-[minmax(0,1fr)] gap-0.5">
        {sessions.map((e) => (
          <li
            key={e.uid}
            className="flex min-w-0 items-center gap-2 text-[0.84375rem]"
            style={calendarColor(plan.calendars.find((c) => c.id === e.calendar)?.color)}
          >
            <Dot className="size-2 flex-none -translate-y-px" />
            <span className="min-w-0 flex-1 truncate" data-tip={e.title}>
              {e.title}
            </span>
            <span className="flex-none text-[0.78125rem] text-muted tabular-nums">
              {fmtDay(parseLocal(e.start))} {hm(parseLocal(e.start))}
            </span>
            {actions && (
              <Menu
                label={m.session_actions({ title: e.title })}
                className="size-7! rounded-md! border-0! bg-transparent! text-[0.9375rem]! shadow-none!"
                items={[
                  { id: 'done', label: m.mark_done(), run: () => actions.done(e.uid) },
                  { id: 'skip', label: m.skip_session(), run: () => actions.skip(e.uid) },
                  {
                    id: 'move',
                    label: m.move_next_free(),
                    run: () => {
                      const slot = { uid: e.uid, calendar: e.calendar, s: parseLocal(e.start), e: parseLocal(e.end) }
                      setMoved(actions.move(slot) ?? 'none')
                    },
                  },
                ]}
              />
            )}
          </li>
        ))}
      </ul>
      <MoveResult outcome={moved} />
    </>
  )
}

const NO_NOTES: ReadonlyMap<string, SessionNote> = new Map()

/**
 * A few lines on how the week went, kept with the week's numbers; saving again replaces it. A week without a kept
 * review starts from the draft the rules make of it (WKR-start), which is stored only when kept.
 */
function Note({
  plan,
  monday,
  draft,
  onChange,
}: {
  plan: Plan
  monday: number
  draft: WeekDraft
  onChange: (change: PlanChange) => Promise<void>
}) {
  const id = useId()
  const week = ymd(monday)
  const saved = plan.weekNotes?.find((note) => note.week === week)
  // A review kept with no words is a kept set of numbers; it has nothing written for a draft to replace.
  const written = saved !== undefined && saved.note.trim() !== ''
  const [text, setText] = useState(written ? saved.note : draftNote(draft))
  const [edited, setEdited] = useState(false)
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)

  async function save() {
    setBusy(true)
    try {
      await onChange({ type: 'week.review', week, note: text })
      setStatus(m.review_saved())
    } catch (err) {
      setStatus(m.save_failed({ reason: err instanceof Error ? err.message : String(err) }))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      className="mt-4 grid gap-1.5 border-t border-line-soft pt-3.5"
      onSubmit={(e) => {
        e.preventDefault()
        void save()
      }}
    >
      <label htmlFor={id} className="text-[0.8125rem] font-medium">
        {m.review_note()}
      </label>
      <div className="flex flex-wrap gap-2">
        <textarea
          id={id}
          className={`${INPUT} min-w-0 flex-1 basis-60 resize-y`}
          rows={4}
          value={text}
          maxLength={NOTE_MAX}
          placeholder={m.review_note_hint()}
          onChange={(e) => {
            setText(e.target.value)
            setEdited(true)
            setStatus('')
          }}
        />
        <Button type="submit" disabled={busy}>
          {saved ? m.review_update() : m.review_save()}
        </Button>
      </div>
      <p className="min-h-[1lh] text-[0.78125rem] text-muted" role="status">
        {status || (written || edited ? '' : m.review_draft_hint())}
      </p>
      <CopyToChat
        label={m.review_draft_ask()}
        text={m.review_draft_prompt({ week: fmtShort(monday), facts: draftFacts(draft) })}
      />
    </form>
  )
}

function Tile({ label, note, children }: { label: string; note: string; children: ReactNode }) {
  return (
    <div className="min-w-0 rounded-xl bg-bg px-3 py-2">
      <div className="text-[0.75rem] text-muted">{label}</div>
      <div className="font-display text-[1.1875rem]/[1.25] font-semibold tabular-nums">{children}</div>
      <div className="truncate text-[0.75rem] text-muted">{note}</div>
    </div>
  )
}
