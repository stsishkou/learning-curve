import { m } from '@lc/i18n/messages'
import { sessionBrief, type Plan, type PlanEvent } from '@lc/plan-domain'
import { Button, GraduationCap } from '@lc/ui'
import { useId, useState } from 'react'

import { CopyToChat } from '../../../shared/ui'

interface Props {
  plan: Plan
  event: PlanEvent
  /** The session's note as written; empty when there is none */
  note: string
}

/** What to paste into a chat: the session's course, topic, goal and note, asking to be quizzed rather than told. */
export function tutorPrompt(plan: Plan, event: PlanEvent, note: string): string {
  const course = plan.calendars.find((c) => c.id === event.calendar)?.name ?? ''
  const goal = sessionBrief(event).goal
  return m.tutor_prompt({
    course,
    topic: event.title,
    goal: goal ?? m.tutor_no_goal(),
    note: note.trim() || m.tutor_no_note(),
  })
}

/**
 * One action from a session's note: a prompt for the person's own chat assistant, copied to the clipboard, and the
 * three chat apps to open it in. Nothing is sent from here and no key is held.
 */
export function TutorPrompt({ plan, event, note }: Props) {
  const [open, setOpen] = useState(false)
  const panelId = useId()
  return (
    <div className="grid gap-2">
      <Button
        className="flex items-center gap-1.5 justify-self-start px-2.5 py-1 text-[0.8125rem]"
        aria-expanded={open}
        aria-controls={panelId}
        icon={<GraduationCap size={14} aria-hidden />}
        label={m.notes_tutor()}
        onClick={() => setOpen((now) => !now)}
      />
      {open && (
        <div id={panelId} className="grid gap-2 rounded-[10px] border border-line px-3.5 py-3 text-[0.8125rem]">
          <p className="text-muted">{m.notes_tutor_hint()}</p>
          <CopyToChat text={tutorPrompt(plan, event, note)} label={m.notes_tutor_copy()} />
        </div>
      )}
    </div>
  )
}
