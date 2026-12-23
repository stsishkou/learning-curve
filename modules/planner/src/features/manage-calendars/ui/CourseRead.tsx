import { fmtDuration } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { draftCounts, type CourseDraft, type IntakeAnswer } from '@lc/plan-domain/intake'
import { Button, Check, Hourglass, Lock, TriangleAlert } from '@lc/ui'

/** Where a read of the course's address stands in the form. */
export type ReadState =
  | { kind: 'idle' }
  | { kind: 'reading'; host: string }
  /** Read into a list that had text: the person decides whether it replaces it */
  | { kind: 'ask'; draft: CourseDraft }
  | { kind: 'done'; draft: CourseDraft }
  | { kind: 'answer'; answer: Exclude<IntakeAnswer, { kind: 'draft' }> }
  /** The host could not be asked; its reason is the server's, in English, so the person is not shown it */
  | { kind: 'error' }

const LINE = 'flex items-start gap-2 text-[0.8125rem]/[1.45]'
const minutes = (count: number) => fmtDuration(count * 60_000)

/** The sentences that say where a draft came from and what it holds (IN-source-line). */
export function draftLine(draft: CourseDraft): string[] {
  const counts = draftCounts(draft)
  const what = [
    m.course_modules_count({ count: counts.modules }),
    counts.lessons ? m.course_lessons_count({ count: counts.lessons }) : '',
    counts.minutes !== null && !draft.shared ? minutes(counts.minutes) : '',
  ].filter(Boolean)
  const lengths =
    draft.shared && draft.totalMinutes !== null
      ? m.course_read_shared({ total: minutes(draft.totalMinutes) })
      : counts.minutes === null
        ? m.course_read_no_lengths()
        : ''
  return [m.course_read_done({ host: new URL(draft.link).hostname, what: what.join(', ') }), lengths].filter(Boolean)
}

/** Why a read gave no draft, and what to do instead (IN-refusal-line). */
export function answerLine(answer: Exclude<IntakeAnswer, { kind: 'draft' }>): string[] {
  const { host } = answer
  if (answer.kind === 'refused') {
    const { reason } = answer
    switch (reason) {
      case 'invalid':
        return [m.course_read_invalid()]
      case 'terms':
        return [m.course_read_terms({ site: answer.provider ?? host }), m.course_read_paste()]
      case 'unknown-site':
        return [m.course_read_unknown_site({ host }), m.course_read_paste()]
      case 'robots':
        return [m.course_read_robots({ host }), m.course_read_paste()]
      case 'page':
        return [m.course_read_page({ host, takes: answer.takes ?? host }), m.course_read_page_next()]
      default:
        return reason satisfies never
    }
  }
  const { reason } = answer
  switch (reason) {
    case 'timeout':
      return [m.course_read_timeout({ host })]
    case 'too-large':
      return [m.course_read_too_large()]
    case 'unreachable':
      return [m.course_read_unreachable({ host })]
    case 'robots-unreachable':
      return [m.course_read_robots_unreachable({ host })]
    case 'no-course':
      return [m.course_read_no_course()]
    default:
      return reason satisfies never
  }
}

interface Props {
  state: ReadState
  onReplace: (draft: CourseDraft) => void
  onKeep: () => void
}

/**
 * The line under the course's address after a press of **Заполнить по ссылке**: reading, the question before a list
 * with text is replaced, where the list came from, or why nothing was read. A status, so a screen reader hears it once.
 */
export function CourseReadStatus({ state, onReplace, onKeep }: Props) {
  return (
    <div role="status" className="empty:hidden">
      {state.kind === 'reading' && (
        <p className={`${LINE} text-muted`}>
          <Hourglass size={15} aria-hidden className="mt-0.5 flex-none" />
          {m.course_reading({ host: state.host })}
        </p>
      )}
      {state.kind === 'ask' && (
        <div className="flex flex-wrap items-center gap-2 text-[0.8125rem]/[1.45] text-ink">
          <span>{m.course_read_replace()}</span>
          <Button type="button" onClick={() => onReplace(state.draft)}>
            {m.course_read_replace_yes()}
          </Button>
          <Button type="button" onClick={onKeep}>
            {m.course_read_replace_no()}
          </Button>
        </div>
      )}
      {state.kind === 'done' && (
        <p className={`${LINE} text-ink`}>
          <Check size={15} aria-hidden className="mt-0.5 flex-none text-done-ink" />
          <span>
            {draftLine(state.draft).join(' ')} <span className="text-muted">{m.course_read_check()}</span>
          </span>
        </p>
      )}
      {state.kind === 'answer' && (
        <p className={`${LINE} ${state.answer.kind === 'refused' ? 'text-ink' : 'text-today-ink'}`}>
          {state.answer.kind === 'refused' ? (
            <Lock size={15} aria-hidden className="mt-0.5 flex-none text-muted" />
          ) : (
            <TriangleAlert size={15} aria-hidden className="mt-0.5 flex-none" />
          )}
          <span>{answerLine(state.answer).join(' ')}</span>
        </p>
      )}
      {state.kind === 'error' && (
        <p className={`${LINE} text-today-ink`}>
          <TriangleAlert size={15} aria-hidden className="mt-0.5 flex-none" />
          {m.course_read_failed()}
        </p>
      )}
    </div>
  )
}
