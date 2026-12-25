import { fmtCapacity, fmtHours } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { NOTE_MAX } from '@lc/plan-domain'
import type { WeekDraft } from '@lc/plan-domain/notes'

const NAMES = 3

const named = (titles: readonly string[]): string => {
  const shown = titles.slice(0, NAMES).join(', ')
  return titles.length > NAMES ? m.review_draft_more({ names: shown, count: titles.length - NAMES }) : shown
}

/** The draft's lines, most telling first, so that a cut takes the last ones (WKR-words). */
export function draftLines(draft: WeekDraft): string[] {
  if (draft.empty) return [m.review_draft_empty()]
  const lines: string[] = [
    draft.capacity === null || draft.reasons === null
      ? m.review_draft_hours_only({ done: fmtHours(draft.done) })
      : m.review_draft_hours({ done: fmtHours(draft.done), capacity: fmtCapacity(draft.capacity, draft.reasons) }),
  ]
  if (draft.finished.length) lines.push(m.review_draft_finished({ titles: named(draft.finished) }))
  if (draft.keyLines.length) lines.push(m.review_draft_key({ lines: draft.keyLines.join('; ') }))
  if (draft.open.length) lines.push(m.review_draft_open({ titles: named(draft.open) }))
  if (draft.skipped) lines.push(m.review_draft_skipped({ count: draft.skipped }))
  if (draft.next.length) lines.push(m.review_draft_next({ titles: named(draft.next) }))
  return lines
}

/** The draft as the note's text: whole lines that fit a kept note, never a line cut in the middle. */
export function draftNote(draft: WeekDraft): string {
  const kept: string[] = []
  for (const line of draftLines(draft)) {
    if ([...kept, line].join('\n').length > NOTE_MAX) break
    kept.push(line)
  }
  // A first line alone too long (a very long note line) is cut rather than leaving the box empty.
  return kept.length ? kept.join('\n') : (draftLines(draft)[0] ?? '').slice(0, NOTE_MAX)
}

/** The week's facts for a chat, with nothing left out for the length of a note. */
export const draftFacts = (draft: WeekDraft): string => draftLines(draft).join('\n')
