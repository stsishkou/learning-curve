import { fmtDuration, fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { hm, parseLocal, toMinsk } from '@lc/plan-domain'
import { nextUp, type FocusSnapshot, type NextUp } from '@lc/plan-domain/focus'

import { dayHourText } from '../../../shared/lib'
import { awayName } from '../../../shared/ui'

/** The chip's words: the time first, then what it is about; `now` is Minsk wall-clock ms. */
export function nextWords(next: NextUp, now: number): { time: string; what: string } {
  switch (next.kind) {
    case 'timed': {
      const time =
        next.left >= 0 ? m.ends_in({ time: fmtDuration(next.left) }) : m.next_over({ time: fmtDuration(-next.left) })
      return { time: next.running ? time : m.next_paused({ time }), what: next.session.title }
    }
    case 'started':
      return {
        time: next.since < 60_000 ? m.next_now() : m.next_started({ time: hm(parseLocal(next.session.start)) }),
        what: next.session.title,
      }
    case 'event':
      return { time: m.next_until({ time: hm(next.until) }), what: next.session.title }
    case 'near':
      return {
        time: next.left < 60_000 ? m.next_now() : m.starts_in({ time: fmtDuration(next.left) }),
        what: next.session.title,
      }
    case 'later':
      return {
        time: next.free ? m.next_free_until({ time: hm(next.at) }) : hm(next.at),
        what: next.session.title,
      }
    case 'away': {
      const name = awayName({ kind: next.away, ...(next.name === null ? {} : { name: next.name }) })
      return { time: name, what: next.until === null ? '' : m.next_until({ time: fmtShort(next.until) }) }
    }
    case 'ahead': {
      const when = dayHourText(next.at, now)
      return next.closed ? { time: m.next_closed(), what: when } : { time: when, what: next.session.title }
    }
    default:
      return next satisfies never
  }
}

/** What a browser tab's title leads with: only what is on or close, so a tab says it when it matters; else null. */
export function nextLead(snapshot: FocusSnapshot | null, at: number | null): string | null {
  const next = snapshot && at !== null ? nextUp(snapshot, at) : null
  if (!next || at === null) return null
  if (next.kind !== 'timed' && next.kind !== 'started' && next.kind !== 'near') return null
  const { time, what } = nextWords(next, toMinsk(at))
  return `${time} · ${what}`
}
