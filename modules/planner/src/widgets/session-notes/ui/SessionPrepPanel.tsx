import type { Plan, PlanChange, PlanEvent } from '@lc/plan-domain'
import { prepFor, type SessionNote } from '@lc/plan-domain/notes'

import { SessionBrief } from '../../../shared/ui'
import type { Notes } from '../model/use-notes'
import { RecallQuestions } from './RecallQuestions'
import { LastTimeNote } from './SessionNotes'

interface Props {
  plan: Plan
  event: PlanEvent
  /** Absent where the host keeps no notes: the brief then holds the session's own text alone */
  notes: Notes | null
  density: 'focus' | 'compact'
  className?: string | undefined
  /** Shows Open module and Open course */
  links?: boolean | undefined
  onDecide?: ((change: Extract<PlanChange, { type: 'goal.decide' }>) => Promise<void>) | undefined
}

const NO_NOTES: ReadonlyMap<string, SessionNote> = new Map<string, SessionNote>()

/**
 * What stands before a session starts: its links and goal, the course's last note and at most three of the person's
 * own questions. Each part leaves when it has nothing to say, so a session with only a link shows one line, and one
 * with nothing shows no frame (LOOP-prep-bare).
 */
export function SessionPrepPanel({ plan, event, notes, density, links, onDecide, className = '' }: Props) {
  const prep = prepFor(plan, notes?.byKey ?? NO_NOTES, event.uid)
  return (
    <div className={`grid justify-items-stretch gap-2.5 text-left empty:hidden ${className}`}>
      <SessionBrief key={event.uid} event={event} density={density} links={links} onDecide={onDecide} />
      {prep?.last && <LastTimeNote last={prep.last} compact={density === 'compact'} />}
      {notes && (
        <RecallQuestions
          items={prep?.questions ?? []}
          review={density === 'focus' && event.kind === 'review'}
          onAnswer={
            notes.canWrite ? (item, verdict) => notes.recall(event.uid, item.key, item.text, verdict) : undefined
          }
        />
      )}
    </div>
  )
}
