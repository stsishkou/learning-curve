import { m } from '@lc/i18n/messages'
import { sessionBrief, type Plan, type PlanEvent } from '@lc/plan-domain'
import { Button, ExternalLink, GraduationCap } from '@lc/ui'
import { useId, useState } from 'react'

import { CHATS } from '../../../shared/lib'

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
  const [copied, setCopied] = useState<'done' | 'failed' | null>(null)
  const panelId = useId()
  async function copy() {
    try {
      await navigator.clipboard.writeText(tutorPrompt(plan, event, note))
      setCopied('done')
    } catch {
      setCopied('failed')
    }
  }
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
          <div className="flex flex-wrap items-center gap-2">
            <Button primary onClick={() => void copy()}>
              {copied === 'done' ? m.copied() : copied === 'failed' ? m.copy_failed() : m.notes_tutor_copy()}
            </Button>
            <span className="text-muted">{m.ai_open_in()}</span>
            {CHATS.map((chat) => (
              <a
                key={chat.name}
                className="hit flex items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 py-1.5 font-medium hover:bg-surface-2"
                href={chat.href}
                target="_blank"
                rel="noreferrer"
                onClick={() => void copy()}
              >
                {chat.name} <ExternalLink size={13} aria-hidden />
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
