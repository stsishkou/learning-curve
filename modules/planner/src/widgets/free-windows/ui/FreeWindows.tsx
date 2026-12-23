import { dowShort, fmtDay } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { hm, type OpenWindow, startOfDay } from '@lc/plan-domain'
import { useLayoutEffect, useRef } from 'react'

/** The attribute that names a window under the pointer, by its start; the section itself has it empty */
export const WINDOW = 'data-window'

interface Props {
  windows: readonly OpenWindow[]
  /** Present while a session is held: false for a window it does not fit */
  fits?: ((window: OpenWindow) => boolean) | undefined
  /** The start of the window the held session is over */
  aimed: number | null
  /** Laid over the side column while a session of the grid is held: every window in sight, for the pointer alone */
  tray?: boolean
  /** Present where the plan can be changed: a press starts a new event in the window */
  onPick?: ((window: OpenWindow) => void) | undefined
  /** Present while a session is carried by the browser's own drag: called with the window under it, and at the drop */
  carry?: { over: (window: OpenWindow | null) => void; drop: (window: OpenWindow) => void } | undefined
}

const CHIP = 'hit min-h-7 rounded-md border px-2 py-0.5 text-[0.78125rem] tabular-nums'

/** What is left of the week's study time, by day. A held session dropped on a window goes there. */
export function FreeWindows({ windows, fits, aimed, tray = false, onPick, carry }: Props) {
  const section = useRef<HTMLElement>(null)
  const held = fits !== undefined
  // The windows come into sight for the drag. Only their own card scrolls: the grid must stay under the pointer.
  useLayoutEffect(() => {
    const scroller = section.current?.closest('.lc-scroll-fade')
    if (!held || !section.current || !scroller) return
    const [card, box] = [scroller.getBoundingClientRect(), section.current.getBoundingClientRect()]
    if (box.top < card.top || box.bottom > card.bottom) scroller.scrollTop += box.top - card.top
  }, [held])

  // The day of the calendar, not the study day: an hour after midnight is named as the grid draws it.
  const days = [...new Set(windows.map((w) => startOfDay(w.s)))]
  return (
    <section
      ref={section}
      aria-label={m.windows_title()}
      aria-hidden={tray || undefined}
      {...{ [WINDOW]: '' }}
      className={
        tray
          ? // A quick nudge is over before it shows.
            'lc-tray absolute inset-0 z-10 overflow-y-auto rounded-2xl border border-line bg-surface p-4 text-[0.8125rem] shadow-[0_6px_18px_rgb(10_16_30/0.18)] max-lg:hidden'
          : 'mt-3.5 border-t border-line-soft pt-3 text-[0.8125rem]'
      }
    >
      <h3 className="text-[0.75rem] font-semibold text-muted">{m.windows_title()}</h3>
      {days.length === 0 ? (
        <p className="mt-1 text-muted">{m.windows_none()}</p>
      ) : (
        <>
          {(tray || onPick) && (
            <p className="mt-0.5 text-[0.75rem] text-muted">{tray ? m.windows_drop() : m.windows_hint()}</p>
          )}
          <ul className="mt-2 grid gap-1.5">
            {days.map((day) => (
              <li key={day} className="flex items-baseline gap-2">
                <span className={`flex-none text-muted ${tray ? 'w-20' : 'w-6'}`}>
                  {tray ? fmtDay(day) : dowShort(day)}
                </span>
                <span className="flex flex-wrap gap-1.5">
                  {windows
                    .filter((w) => startOfDay(w.s) === day)
                    .map((w) => {
                      const time = `${hm(w.s)}–${hm(w.e)}`
                      const look = fits
                        ? fits(w)
                          ? `border-dashed border-focus text-ink ${aimed === w.s ? 'bg-focus/15 ring-2 ring-focus' : ''}`
                          : 'border-line-soft text-muted opacity-45'
                        : 'border-line text-ink'
                      const shared = {
                        [WINDOW]: String(w.s),
                        ...(fits && !fits(w) && { 'data-unfit': '' }),
                        ...(aimed === w.s && { 'data-aimed': '' }),
                      }
                      return onPick ? (
                        <button
                          key={w.s}
                          type="button"
                          aria-label={m.windows_new({ day: fmtDay(day), time })}
                          className={`${CHIP} ${look} hover:bg-surface-2`}
                          onClick={() => onPick(w)}
                          onDragOver={(e) => {
                            if (!carry || !fits?.(w)) return
                            e.preventDefault()
                            e.dataTransfer.dropEffect = 'move'
                            carry.over(w)
                          }}
                          onDragLeave={() => carry?.over(null)}
                          onDrop={(e) => {
                            if (!carry || !fits?.(w)) return
                            e.preventDefault()
                            carry.drop(w)
                          }}
                          {...shared}
                        >
                          {time}
                        </button>
                      ) : (
                        <span key={w.s} className={`${CHIP} ${look}`} {...shared}>
                          {time}
                        </span>
                      )
                    })}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
