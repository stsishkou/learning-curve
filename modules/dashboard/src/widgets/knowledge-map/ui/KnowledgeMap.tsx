import { fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { parseLocal, type Plan, type PlanChange } from '@lc/plan-domain'
import { recallReview } from '@lc/plan-domain/insights'
import type { KnowledgeState, KnowledgeTopic } from '@lc/plan-domain/notes'
import { Button, calendarColor } from '@lc/ui'
import { useState } from 'react'

import { Card } from '../../../shared/ui'

interface Props {
  plan: Plan
  /** The plan with its hidden calendars too: a planned recall must stand clear of them */
  wholePlan: Plan
  /** Minsk wall-clock now, null until the page has a clock: a recall is looked for from the next day on */
  now: number | null
  topics: readonly KnowledgeTopic[]
  /** Present when the host can open a session in the planner: a tile with a session done then opens it */
  onOpen?: ((session: { uid: string; start: string }) => void) | undefined
  /** Present where the plan can be changed: a topic with gaps or not revisited then offers to plan a recall */
  onApply?: ((changes: PlanChange[]) => Promise<void>) | undefined
}

/** The states from the most solid down, as the summary lists them. */
const STATES: readonly KnowledgeState[] = ['reviewed', 'learned', 'in-progress', 'shaky', 'fading', 'not-started']

/** How much of the three-step meter a state fills. The meter repeats the word; it never replaces it. */
const LEVEL: Record<KnowledgeState, number> = {
  'not-started': 0,
  'in-progress': 1,
  fading: 1,
  learned: 2,
  shaky: 2,
  reviewed: 3,
}

// A mark ahead of the word, so a tile reads without its colour. Decorative: the word says the same.
const MARK: Record<KnowledgeState, string> = {
  'not-started': '○',
  'in-progress': '◔',
  learned: '●',
  reviewed: '✓',
  shaky: '?',
  fading: '↺',
}

const WORD: Record<KnowledgeState, () => string> = {
  'not-started': m.know_state_not_started,
  'in-progress': m.know_state_in_progress,
  learned: m.know_state_learned,
  reviewed: m.know_state_reviewed,
  shaky: m.know_state_shaky,
  fading: m.know_state_fading,
}
const word = (state: KnowledgeState): string => WORD[state]()

// Tints stay at 10 % at most: the words on them keep their contrast for the darkest course.
const FILL: Record<KnowledgeState, string> = {
  'not-started': 'bg-surface border-line',
  'in-progress': 'bg-cal/5 border-cal/40',
  learned: 'bg-cal/10 border-cal/60',
  reviewed: 'bg-cal/10 border-cal',
  shaky: 'bg-cal/10 border-dashed border-cal',
  fading: 'bg-surface border-dashed border-cal/60',
}

const whenText = (local: string) => `${fmtShort(parseLocal(local))}, ${local.slice(11, 16)}`

interface TileProps {
  topic: KnowledgeTopic
  onOpen: Props['onOpen']
  /** Present on a topic whose recall can be planned */
  onRecall?: (() => void) | undefined
  busy: boolean
}

function Tile({ topic, onOpen, onRecall, busy }: TileProps) {
  const { state, last, touched } = topic
  const body = (
    <>
      <span className="text-[0.8125rem] leading-snug font-medium break-words">{topic.title}</span>
      <span className="flex flex-wrap items-center gap-x-1.5 text-[0.75rem] text-muted-ink">
        <span aria-hidden className="flex flex-none gap-0.5">
          {[0, 1, 2].map((step) => (
            <i key={step} className={`h-1.5 w-3 rounded-full ${step < LEVEL[state] ? 'bg-cal' : 'bg-line'}`} />
          ))}
        </span>
        <span>
          <span aria-hidden>{MARK[state]} </span>
          {word(state)}
        </span>
      </span>
      <span className="flex flex-wrap gap-x-2 text-[0.75rem] text-muted-ink tabular-nums">
        <span>{m.know_parts({ done: topic.done, parts: topic.parts })}</span>
        {touched !== null && <span>{m.know_touched({ day: fmtShort(parseLocal(touched)) })}</span>}
        {topic.again > 0 && <span>{m.know_again({ count: topic.again })}</span>}
        {topic.nextReview !== null && <span>{m.know_recall_on({ when: whenText(topic.nextReview) })}</span>}
      </span>
    </>
  )
  const look = `flex min-h-11 w-full min-w-0 flex-col justify-center gap-1 rounded-xl border px-3 py-2 text-left ${FILL[state]}`
  const recall = onRecall && (
    <Button
      className="min-h-11 w-full px-2! text-[0.78125rem] whitespace-normal! md:min-h-8"
      aria-label={m.know_recall_plan_for({ title: topic.title })}
      disabled={busy}
      onClick={onRecall}
    >
      {m.know_recall_plan()}
    </Button>
  )
  if (!onOpen || !last) {
    return (
      <li className="grid grid-cols-[minmax(0,1fr)] content-start gap-1">
        <div className={look}>{body}</div>
        {recall}
      </li>
    )
  }
  return (
    <li className="grid grid-cols-[minmax(0,1fr)] content-start gap-1">
      <button
        type="button"
        onClick={() => onOpen(last)}
        className={`${look} cursor-pointer hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus`}
      >
        {body}
      </button>
      {recall}
    </li>
  )
}

/**
 * Every topic of every course as a tile, by how solid it stands now: the sessions done, the reviews done and the
 * answers kept in the notes, never a box ticked (KNOW-states). No score and no due list: a state is a word, a date
 * and a count the plan can back. A recall is planned one topic at a time, as a session with its hour (KNOW-recall-offer).
 */
export function KnowledgeMap({ plan, wholePlan, now, topics, onOpen, onApply }: Props) {
  const [said, setSaid] = useState('')
  const [busy, setBusy] = useState(false)

  async function planRecall(topic: KnowledgeTopic) {
    if (!onApply || now === null) return
    const review = recallReview(wholePlan, topic, now)
    if (!review) {
      setSaid(m.know_recall_no_room({ title: topic.title }))
      return
    }
    setBusy(true)
    try {
      await onApply([{ type: 'reviews.plan', reviews: [review] }])
      setSaid(m.know_recall_planned({ title: topic.title, when: whenText(review.start) }))
    } catch (err) {
      setSaid(m.save_failed({ reason: err instanceof Error ? err.message : String(err) }))
    } finally {
      setBusy(false)
    }
  }

  // A course set aside or a topic with a review ahead is asked for nothing more.
  const recallable = (topic: KnowledgeTopic) =>
    (topic.state === 'fading' || topic.state === 'shaky') &&
    topic.nextReview === null &&
    plan.calendars.some((c) => c.id === topic.calendar && !c.aside)

  const shown = topics.filter((t) => plan.calendars.some((c) => c.id === t.calendar))
  const counts = new Map(STATES.map((state) => [state, shown.filter((t) => t.state === state).length]))
  return (
    <Card name="topics" title={m.know_title()} hint={m.know_hint()} className="grid gap-4">
      {shown.length === 0 ? (
        <p className="text-[0.8125rem] text-muted">{m.know_empty()}</p>
      ) : (
        <>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[0.8125rem] text-muted-ink tabular-nums">
            {STATES.map((state) => (
              <li key={state}>
                <span aria-hidden>{MARK[state]} </span>
                {word(state)}: <b className="font-semibold text-ink">{counts.get(state)}</b>
              </li>
            ))}
          </ul>
          <p role="status" className="text-[0.8125rem] text-muted-ink empty:hidden">
            {said}
          </p>
          {plan.calendars.map((calendar) => {
            const mine = shown.filter((t) => t.calendar === calendar.id)
            if (!mine.length) return null
            return (
              <section key={calendar.id} style={calendarColor(calendar.color)} className="min-w-0">
                <h4 className="mb-2 flex items-center gap-2 text-[0.875rem] font-semibold">
                  <i className="size-2.5 flex-none rounded-full bg-cal" />
                  <span className="min-w-0 break-words">{calendar.name}</span>
                </h4>
                <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,9.5rem),1fr))] gap-2">
                  {mine.map((topic) => (
                    <Tile
                      key={topic.key}
                      topic={topic}
                      onOpen={onOpen}
                      onRecall={onApply && now !== null && recallable(topic) ? () => void planRecall(topic) : undefined}
                      busy={busy}
                    />
                  ))}
                </ul>
              </section>
            )
          })}
        </>
      )}
    </Card>
  )
}
