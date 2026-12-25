import { fmtDay, fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { addDays, DAY, parseLocal, recallRoom, type RuleWarning } from '@lc/plan-domain'
import { laneSpare, stepLaneMove, type CalendarLane, type LaneChange } from '@lc/plan-domain/insights'
import { Button, calendarColor, Dot, FIELD, INPUT, X } from '@lc/ui'
import { useId } from 'react'

import { DateField, RuleWarningList } from '../../../shared/ui'
import { deadlineEdit, type CourseEdit } from '../model/course-steps'

interface Props {
  /** The picked course as the plan has it */
  lane: CalendarLane
  /** How the draft changes it */
  change?: LaneChange | undefined
  /** What the draft asks of it */
  edit?: CourseEdit | undefined
  /** Rules of the plan the draft breaks in this course */
  warnings: RuleWarning[]
  /** Its re-balance is being worked out */
  working: boolean
  /** Why its changes could not be worked out */
  failed?: string | undefined
  /** `YYYY-MM-DD`; finish days before it cannot be picked */
  today: string | null
  /** Changes what the draft asks of the course; null takes it out of the draft. Without it the panel only shows */
  onEdit?: ((patch: CourseEdit | null) => void) | undefined
  /** Has the course go on in the week of the day, `YYYY-MM-DD` */
  onStartOn?: ((day: string) => void) | undefined
  /** How far the whole move may go, in days: 0 or within them; null when nothing is left to move */
  bounds: { min: number; max: number } | null
  /** Present when the host can re-balance: the finish-by controls show */
  canRebalance: boolean
  /** Opens Reschedule for the course, with every option it has */
  onMore?: (() => void) | undefined
  /** Sets the course aside: present where the plan can be changed and no draft stands over it */
  onAside?: (() => void) | undefined
  /** Present where the panel can be put away: the course is no longer picked */
  onClose?: (() => void) | undefined
}

const day = (ymd: string) => parseLocal(`${ymd}T00:00`)
const datesOf = (lane: CalendarLane) =>
  m.timeline_dates({ from: fmtShort(day(lane.first)), to: fmtShort(day(lane.last)) })
const deadlineText = (lane: CalendarLane) =>
  lane.deadline === null
    ? m.timeline_no_deadline()
    : lane.exam
      ? m.exam_on({ date: fmtDay(day(lane.deadline)) })
      : fmtDay(day(lane.deadline))
const materialText = (lane: CalendarLane) => (lane.exam ? fmtDay(day(lane.exam.materialBy)) : '—')
const plannedText = (lane: CalendarLane) =>
  lane.calendar.finish === undefined ? m.timeline_no_deadline() : fmtDay(day(lane.calendar.finish))

function spareOf(lane: CalendarLane): string {
  const spare = laneSpare(lane)
  if (spare === null) return '—'
  return spare < 0 ? m.timeline_late({ days: -spare }) : m.timeline_spare({ days: spare })
}

function pauseOf(lane: CalendarLane): string {
  if (!lane.pause) return '—'
  const days = Math.round((day(lane.pause.to) - day(lane.pause.from)) / DAY) + 1
  return m.timeline_paused_days({ days })
}

const weeksText = (days: number) => {
  const weeks = days / 7
  return m.timeline_shift_weeks({ weeks: weeks > 0 ? `+${weeks}` : `−${-weeks}` })
}

interface FactProps {
  label: string
  now: string
  /** Shown only while the draft changes the course */
  draft?: string | undefined
}

function Fact({ label, now, draft }: FactProps) {
  return (
    <tr className="border-t border-line-soft">
      <th scope="row" className="py-1.5 pr-2 text-left font-normal text-muted">
        {label}
      </th>
      <td className="py-1.5 pr-2 whitespace-nowrap">{now}</td>
      {draft !== undefined && (
        <td className={`py-1.5 whitespace-nowrap ${draft === now ? 'text-muted' : 'font-semibold text-focus'}`}>
          {draft}
        </td>
      )}
    </tr>
  )
}

// The least a margin is when it is left out (EXAM-margin): a draft with less was cut to the days left.
const DEFAULT_MARGIN_FLOOR = 7

const recallText = (count: number) =>
  count >= 3 ? m.exam_recall_3() : count === 2 ? m.exam_recall_2() : count === 1 ? m.exam_recall_1() : m.exam_recall_0()

interface ExamKindProps {
  lane: CalendarLane
  after: CalendarLane | undefined
  edit: CourseEdit | undefined
  onEdit: (patch: CourseEdit | null) => void
}

/** "Finish by" or "Exam on", and the days an exam keeps for recall: the exam's recall sessions are placed by the plan. */
function ExamKind({ lane, after, edit, onEdit }: ExamKindProps) {
  const ids = useId()
  const shown = after ?? lane
  const exam = edit?.exam === undefined ? shown.exam !== undefined : edit.exam !== null
  return (
    <div className="grid gap-1.5">
      <div className={FIELD}>
        <label htmlFor={`${ids}-kind`}>{m.exam_kind_label()}</label>
        <select
          id={`${ids}-kind`}
          className={INPUT}
          value={exam ? 'exam' : 'finish'}
          onChange={(e) => {
            const toExam = e.target.value === 'exam'
            if (toExam === (lane.exam !== undefined)) onEdit({ exam: undefined })
            else onEdit({ exam: toExam ? {} : null })
          }}
        >
          <option value="finish">{m.exam_kind_finish()}</option>
          <option value="exam">{m.exam_kind_exam()}</option>
        </select>
      </div>
      {exam && (
        <>
          <div className={FIELD}>
            <label htmlFor={`${ids}-margin`}>{m.exam_margin()}</label>
            <input
              id={`${ids}-margin`}
              className={INPUT}
              type="number"
              inputMode="numeric"
              min={1}
              max={60}
              value={shown.exam?.margin ?? ''}
              onChange={(e) => {
                const margin = Number.parseInt(e.target.value, 10)
                if (Number.isInteger(margin) && margin >= 1 && margin <= 60) onEdit({ exam: { margin } })
              }}
            />
          </div>
          {shown.exam && (
            <p className="text-[0.75rem] text-muted">
              {m.exam_hint({ date: fmtDay(day(shown.exam.materialBy)) })} {recallText(recallRoom(shown.exam.margin))}
              {edit?.exam && shown.exam.margin < (edit.exam.margin ?? DEFAULT_MARGIN_FLOOR) && (
                <>
                  {' '}
                  <span data-margin-cut>{m.exam_margin_cut({ margin: shown.exam.margin })}</span>
                </>
              )}
            </p>
          )}
        </>
      )}
    </div>
  )
}

/** The picked course: its dates, deadline and spare days now and in the draft, and the ways to change them. */
export function CoursePanel(props: Props) {
  const { lane, change, edit, warnings, working, failed, today, bounds, onEdit, canRebalance, onMore, onClose } = props
  const { onStartOn, onAside } = props
  const after = change?.after
  // What the draft makes of the deadline: the day it sets, none when it removes it, else where a move takes it.
  const deadline = edit?.deadline === undefined ? (after ?? lane).deadline : edit.deadline
  const move = edit?.move ?? 0
  const earlier = bounds ? stepLaneMove(bounds, move, -1) : move
  const later = bounds ? stepLaneMove(bounds, move, 1) : move
  const resume = (after ?? lane).openFrom
  // The deadline as the plan or the draft sets it, not where a move would carry it: a finish asked for keeps it there.
  const ownDeadline = edit?.deadline === undefined ? lane.deadline : edit.deadline
  const storedFinish = lane.calendar.finish ?? null
  const plannedFinish = edit?.plannedFinish === undefined ? storedFinish : edit.plannedFinish
  const earliestFinish = resume !== null && today !== null && resume > today ? resume : today
  return (
    <section
      aria-label={m.timeline_course()}
      className="grid grid-cols-[minmax(0,1fr)] gap-3 rounded-2xl border border-line bg-surface p-4 md:p-5"
      style={calendarColor(lane.calendar.color)}
    >
      <div className="flex items-start gap-2">
        <h2 className="flex min-w-0 items-center gap-2 text-[1rem]/[1.3] font-semibold">
          <Dot className="size-2.5 flex-none" />
          <span className="min-w-0">{lane.calendar.name}</span>
        </h2>
        {onClose && (
          <button
            type="button"
            className="-mt-1 -mr-1 ml-auto grid size-7 flex-none place-items-center rounded-md text-muted hover:bg-surface-2 hover:text-ink"
            aria-label={m.close()}
            data-tip={m.close()}
            onClick={onClose}
          >
            <X size={16} aria-hidden />
          </button>
        )}
      </div>
      <table className="w-full text-[0.8125rem] tabular-nums">
        <thead>
          <tr className="text-[0.75rem] text-muted">
            <td aria-hidden />
            <th scope="col" className="pb-1 text-left font-medium">
              {m.timeline_now()}
            </th>
            {after && (
              <th scope="col" className="pb-1 text-left font-medium text-focus">
                {m.timeline_draft()}
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          <Fact label={m.timeline_row_dates()} now={datesOf(lane)} draft={after && datesOf(after)} />
          <Fact label={m.reschedule_deadline()} now={deadlineText(lane)} draft={after && deadlineText(after)} />
          {(lane.exam ?? after?.exam) && (
            <Fact label={m.exam_material_row()} now={materialText(lane)} draft={after && materialText(after)} />
          )}
          <Fact label={m.timeline_row_planned_finish()} now={plannedText(lane)} draft={after && plannedText(after)} />
          <Fact label={m.timeline_row_plan_gap()} now={spareOf(lane)} draft={after && spareOf(after)} />
          {(lane.pause ?? after?.pause) && (
            <Fact label={m.timeline_row_paused()} now={pauseOf(lane)} draft={after && pauseOf(after)} />
          )}
          {change && <Fact label={m.timeline_row_moved()} now="0" draft={String(change.moved)} />}
        </tbody>
      </table>
      {working && (
        <p className="text-[0.8125rem] text-muted" role="status">
          {m.reschedule_working()}
        </p>
      )}
      {failed !== undefined && (
        <p className="text-[0.8125rem] text-today-ink" role="alert">
          {m.reschedule_failed({ reason: failed })}
        </p>
      )}
      {onEdit && (
        <div className="grid gap-3 border-t border-line-soft pt-3 text-[0.84375rem]">
          <div className="grid gap-1.5">
            <span className="text-[0.8125rem] text-muted">
              {m.timeline_move_by()}
              {move
                ? ` · ${move % 7 === 0 ? weeksText(move) : m.timeline_delta_days({ days: `${move > 0 ? '+' : '−'}${Math.abs(move)}` })}`
                : ''}
            </span>
            <div className="flex flex-wrap gap-2 *:flex-1">
              <Button disabled={earlier === move} onClick={() => onEdit({ move: earlier })}>
                {m.timeline_earlier_week()}
              </Button>
              <Button disabled={later === move} onClick={() => onEdit({ move: later })}>
                {m.timeline_later_week()}
              </Button>
            </div>
            {onStartOn && bounds && resume !== null && (
              <DateField
                className={FIELD}
                label={m.timeline_start_on()}
                value={resume}
                min={today ?? undefined}
                onChange={(picked) => {
                  if (picked) onStartOn(picked)
                }}
              />
            )}
          </div>
          {canRebalance && (
            <div className="grid gap-1.5">
              <DateField
                className={FIELD}
                label={m.reschedule_finish_by()}
                value={edit?.finishBy ?? ''}
                min={earliestFinish ?? undefined}
                onChange={(picked) => onEdit({ finishBy: picked || undefined })}
              />
              {ownDeadline && (
                <Button onClick={() => onEdit({ finishBy: addDays(ownDeadline, -1) })}>
                  {m.timeline_finish_by_deadline()}
                </Button>
              )}
            </div>
          )}
          <div className="grid gap-1.5">
            <DateField
              className={FIELD}
              label={m.reschedule_deadline()}
              value={deadline ?? ''}
              onChange={(picked) =>
                onEdit(picked ? deadlineEdit(lane.deadline, edit, picked) : { deadline: undefined })
              }
            />
            {lane.deadline !== null && move !== 0 && !edit?.finishBy && edit?.deadline === undefined && (
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={!edit?.deadlineStays}
                  onChange={(e) => onEdit({ deadlineStays: e.target.checked ? undefined : true })}
                />
                {m.timeline_deadline_moves()}
              </label>
            )}
            {deadline && <ExamKind lane={lane} after={after} edit={edit} onEdit={onEdit} />}
            {deadline && (
              // A deadline only the draft has is dropped from the draft; one the plan has is removed.
              <Button onClick={() => onEdit({ deadline: lane.deadline === null ? undefined : null })}>
                {m.timeline_remove_deadline()}
              </Button>
            )}
          </div>
          <DateField
            className={FIELD}
            label={m.timeline_row_planned_finish()}
            value={plannedFinish ?? ''}
            onChange={(typed) => {
              const picked = typed || null
              // The day the plan already has asks nothing; an emptied field clears a stored one.
              onEdit({ plannedFinish: picked === storedFinish ? undefined : picked })
            }}
          />
          <div className="flex flex-wrap gap-2 *:flex-1">
            {edit && <Button onClick={() => onEdit(null)}>{m.timeline_reset_course()}</Button>}
            {onMore && <Button onClick={onMore}>{m.timeline_more()}</Button>}
          </div>
          {onAside && (
            <div className="grid gap-1">
              <Button onClick={onAside}>{m.aside_course()}</Button>
              <p className="text-[0.75rem] text-muted">{m.aside_course_hint()}</p>
            </div>
          )}
        </div>
      )}
      {/* After the controls: a long list of clashes would push them out of sight. */}
      <RuleWarningList warnings={warnings} />
    </section>
  )
}
