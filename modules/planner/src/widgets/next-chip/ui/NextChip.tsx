import { m } from '@lc/i18n/messages'
import { toMinsk } from '@lc/plan-domain'
import { nextUp, type FocusSnapshot } from '@lc/plan-domain/focus'
import { calendarColor, Dot, Play } from '@lc/ui'

import { nextWords } from '../lib/next-words'

interface Props {
  /** What the shared stopwatch and today's list hold; null before they are read */
  snapshot: FocusSnapshot | null
  /** UTC epoch ms; null before the clock is known */
  at: number | null
  /** Opens what the chip names: a session's card, or Focus (`timed`) while the stopwatch holds it */
  onOpen: (uid: string, timed: boolean) => void
  /** Present where the stopwatch may be started: starts the session the chip names */
  onStart?: ((uid: string) => void) | undefined
}

/**
 * What comes next, in one line that is the same on every page: how long is left, how long until, or how long the
 * person is free. Its width never changes with its words, and it is not read out as it ticks: a screen reader meets
 * it as a button (NEXT-quiet).
 */
export function NextChip({ snapshot, at, onOpen, onStart }: Props) {
  const next = snapshot && at !== null ? nextUp(snapshot, at) : null
  // The room stays while the chip is unknown, so nothing beside it moves when it comes.
  if (!next || at === null) return <div className={`${WIDTH} max-md:hidden`} />
  const { time, what } = nextWords(next, toMinsk(at))
  const session = next.kind === 'away' ? null : next.session
  const startable = next.kind === 'started' || (next.kind === 'near' && next.soon && next.session.state === 'open')
  const words = (
    <>
      {session && <Dot className="size-2 flex-none" />}
      {/* The hour gives way last: the title beside it is what a narrow bar cuts. */}
      <b className="max-w-[70%] flex-none truncate font-semibold tabular-nums">{time}</b>
      <span className={`min-w-0 shrink-[4] truncate ${startable ? '' : 'text-muted'}`}>{what}</span>
    </>
  )
  const face = 'flex h-full min-w-0 flex-1 items-center gap-1.5 overflow-hidden px-2.5 text-left'
  return (
    <div
      data-next={next.kind}
      className={`${WIDTH} @container relative flex h-9 items-center overflow-hidden rounded-[10px] border text-[0.8125rem] max-md:hidden print:hidden ${startable ? 'border-focus bg-[color-mix(in_srgb,var(--focus)_8%,var(--surface))]' : 'border-line bg-surface'}`}
      style={session ? calendarColor(session.color) : undefined}
    >
      {session ? (
        <button
          type="button"
          className={`${face} hover:bg-surface-2`}
          data-tip={`${time} · ${what}`}
          onClick={() => onOpen(session.uid, next.kind === 'timed')}
        >
          {words}
        </button>
      ) : (
        <span className={face} data-tip={[time, what].filter(Boolean).join(' ')}>
          {words}
        </span>
      )}
      {startable && onStart && session && (
        <button
          type="button"
          className="mr-1 flex h-7 flex-none items-center gap-1 rounded-lg bg-ink px-2 font-medium text-bg hover:opacity-90"
          aria-label={m.next_start({ title: session.title })}
          onClick={() => onStart(session.uid)}
        >
          <Play size={12} aria-hidden />
          <span className="@max-[15rem]:sr-only">{m.focus_start()}</span>
        </button>
      )}
      {next.kind === 'timed' && (
        <i aria-hidden className="absolute bottom-0 left-0 h-0.5 bg-cal" style={{ width: `${next.share * 100}%` }} />
      )}
    </div>
  )
}

const WIDTH = 'w-[clamp(150px,26vw,340px)] min-w-0 shrink'
