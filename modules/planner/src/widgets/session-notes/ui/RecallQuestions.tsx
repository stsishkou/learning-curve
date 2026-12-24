import { fmtDay } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { parseLocal } from '@lc/plan-domain'
import type { RecallItem } from '@lc/plan-domain/notes'
import { Button } from '@lc/ui'
import { useState } from 'react'

import { MarkdownText } from '../../../shared/ui'

interface Props {
  items: readonly RecallItem[]
  /** The session is a review: with nothing to bring back it says what to do with the time (EXAM-empty-review) */
  review?: boolean | undefined
  /** Absent where the notes are read only: the questions show, and nothing can be marked */
  onAnswer?: ((item: RecallItem, verdict: 'got' | 'again') => Promise<unknown>) | undefined
}

const itemId = (item: RecallItem) => `${item.key}\n${item.id}`

/**
 * The open questions of the notes a session brings back, question first: the answer stays hidden until it is asked
 * for, and Got it or Again says how it went. It is shown only where a session opens; nothing counts it elsewhere.
 */
export function RecallQuestions({ items, review, onAnswer }: Props) {
  const [shown, setShown] = useState<ReadonlySet<string>>(() => new Set())
  const [failed, setFailed] = useState<{ id: string; reason: string } | null>(null)
  if (!items.length) {
    return review ? (
      <p
        data-recall-empty
        className="rounded-[10px] border border-line bg-surface-2 px-3.5 py-2.5 text-[0.8125rem] text-muted"
      >
        {m.recall_empty_review()}
      </p>
    ) : null
  }
  async function answer(item: RecallItem, verdict: 'got' | 'again') {
    setFailed(null)
    try {
      await onAnswer?.(item, verdict)
    } catch (err) {
      setFailed({ id: itemId(item), reason: err instanceof Error ? err.message : String(err) })
    }
  }
  return (
    <section
      className="grid gap-2 rounded-[10px] border border-focus/40 bg-surface-2 px-3.5 py-2.5"
      aria-label={m.recall_title()}
    >
      <p className="text-[0.78125rem] text-muted">
        <span className="font-semibold text-ink">{m.recall_title()}</span> · {m.recall_hint()}
      </p>
      <ul className="grid gap-2.5">
        {items.map((item) => {
          const id = itemId(item)
          const reveals = item.answer !== null
          const open = reveals && (shown.has(id) || item.answered !== null)
          const ready = open || !reveals
          return (
            <li key={id} className="grid gap-1.5">
              <MarkdownText className="text-[0.875rem]/[1.5] font-medium" text={item.text} />
              <p className="text-[0.75rem] text-muted">
                {m.notes_from_session({ title: item.from, date: fmtDay(parseLocal(item.start)) })}
              </p>
              {open && item.answer && (
                <div className="rounded-[8px] border border-line bg-surface px-3 py-2">
                  <MarkdownText className="text-[0.875rem]/[1.5]" text={item.answer} />
                </div>
              )}
              {item.answered ? (
                <p className="text-[0.8125rem] text-muted" role="status">
                  {item.answered === 'got' ? m.recall_got_done() : m.recall_again_done()}
                </p>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  {!ready && (
                    <Button
                      className="px-2.5 py-1 text-[0.8125rem]"
                      label={m.recall_show()}
                      onClick={() => setShown((now) => new Set(now).add(id))}
                    />
                  )}
                  {ready && onAnswer && (
                    <>
                      <Button primary className="px-2.5 py-1 text-[0.8125rem]" onClick={() => void answer(item, 'got')}>
                        {m.recall_got()}
                      </Button>
                      <Button className="px-2.5 py-1 text-[0.8125rem]" onClick={() => void answer(item, 'again')}>
                        {m.recall_again()}
                      </Button>
                    </>
                  )}
                  {failed?.id === id && (
                    <span className="text-[0.8125rem] text-muted" role="alert">
                      {m.notes_save_failed({ reason: failed.reason })}
                    </span>
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
