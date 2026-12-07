import { dowShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { clockOf, DAY, endsNextDay, parseLocal, spanOf, windowsMeet, type StudyWindow } from '@lc/plan-domain'
import { INPUT, Plus, X } from '@lc/ui'
import { useId } from 'react'

type Hours = Pick<StudyWindow, 'from' | 'to'>

interface Props {
  value: StudyWindow[]
  onChange: (next: StudyWindow[]) => void
  /** The hours a day gets when it is switched on */
  fallback: Hours
}

/** Monday first, as the week is read; the number is the weekday, 0 = Sunday */
const WEEK = [1, 2, 3, 4, 5, 6, 0]
const A_SUNDAY = parseLocal('2026-12-06T00:00')
const HOUR = 60
/** The short name of a weekday (0 = Sunday) in the person's language. */
export const weekdayName = (day: number) => dowShort(A_SUNDAY + day * DAY)

const order = (day: number) => (day + 6) % 7
const byDayAndStart = (a: StudyWindow, b: StudyWindow) => order(a.day) - order(b.day) || a.from.localeCompare(b.from)
/** A typed time on the half-hour grid: minutes are rounded down to :00 or :30. */
const onGrid = (time: string) => `${time.slice(0, 3)}${Number(time.slice(3, 5)) < 30 ? '00' : '30'}`
/** A time field has no `24:00`: midnight as an end is typed and shown as `00:00`, and kept as `24:00`. */
const typed = (time: string) => (time === '24:00' ? '00:00' : time)
const untypedEnd = (time: string) => (time === '00:00' ? '24:00' : time)

/**
 * The study time in a line: a day's windows joined by `+`, and days that keep the same windows and follow each other
 * read as one stretch, `Mon–Fri 07:00–08:00 + 20:00–22:00, Sat 10:00–12:00`.
 */
export function studyTimeText(windows: StudyWindow[]): string {
  const days = new Map<number, string>()
  for (const w of windows.toSorted(byDayAndStart)) {
    const hours = `${w.from}–${w.to}`
    const before = days.get(w.day)
    days.set(w.day, before === undefined ? hours : `${before} + ${hours}`)
  }
  const runs: { first: number; last: number; hours: string }[] = []
  for (const [day, hours] of days) {
    const run = runs.at(-1)
    if (run?.hours === hours && order(run.last) + 1 === order(day)) run.last = day
    else runs.push({ first: day, last: day, hours })
  }
  return runs
    .map(({ first, last, hours }) => {
      const named = first === last ? weekdayName(first) : `${weekdayName(first)}–${weekdayName(last)}`
      return `${named} ${hours}`
    })
    .join(', ')
}

/**
 * What is wrong with the study time as typed, in the person's language; null when it can be kept. An end before the
 * start is on the next day.
 */
export function studyTimeProblem(windows: StudyWindow[]): string | null {
  if (!windows.length) return m.study_time_none()
  const wrong = windows.find((w) => w.from === w.to)
  if (wrong) return m.study_time_invalid({ day: weekdayName(wrong.day) })
  const sorted = windows.toSorted(byDayAndStart)
  for (const [i, w] of sorted.entries()) {
    const met = sorted.slice(0, i).find((before) => windowsMeet(before, w))
    if (!met) continue
    if (met.day === w.day) return m.study_time_overlap({ day: weekdayName(w.day) })
    const [night, next] = (met.day + 1) % 7 === w.day ? [met, w] : [w, met]
    return m.study_time_into_next_day({ day: weekdayName(night.day), next: weekdayName(next.day) })
  }
  return null
}

/**
 * The window `+` adds to a day: an hour, an hour after the day's last window ends, or an hour before its first when
 * the evening has no room; null when neither fits.
 */
export function addedWindow(windows: Hours[]): Hours | null {
  const spans = windows.map(spanOf)
  const end = Math.max(...spans.map((w) => w.close))
  if (end + 2 * HOUR <= 24 * HOUR) return { from: clockOf(end + HOUR), to: clockOf(end + 2 * HOUR) }
  const start = Math.min(...spans.map((w) => w.open))
  if (start - 2 * HOUR >= 0) return { from: clockOf(start - 2 * HOUR), to: clockOf(start - HOUR) }
  return null
}

const ICON_BUTTON =
  'inline-flex h-7 items-center gap-1 rounded-md px-1.5 text-[12.5px] text-muted hover:text-ink focus-visible:text-ink'

/** The seven days of the week, each a study day or not, with the windows of hours kept for study on it. */
export function StudyTimeEditor({ value, onChange, fallback }: Props) {
  const ids = useId()
  /** The day's windows replaced by `hours`, in the order the person made them; the days stay Monday first. */
  const setDay = (day: number, hours: Hours[]) =>
    onChange(
      [...value.filter((w) => w.day !== day), ...hours.map((h) => ({ day, ...h }))].toSorted(
        (a, b) => order(a.day) - order(b.day),
      ),
    )
  return (
    <ul className="grid gap-1.5">
      {WEEK.map((day) => {
        const windows = value.filter((w) => w.day === day).map(({ from, to }): Hours => ({ from, to }))
        const name = weekdayName(day)
        const next = windows.length ? addedWindow(windows) : null
        const change = (index: number, patch: Partial<Hours>) =>
          setDay(
            day,
            windows.map((w, i) => (i === index ? { ...w, ...patch } : w)),
          )
        return (
          <li key={day} className="flex items-start gap-3 text-[13.5px]">
            <label className="flex h-10 w-16 flex-none cursor-pointer items-center gap-2 text-ink">
              <input
                type="checkbox"
                checked={windows.length > 0}
                aria-label={m.study_time_day_on({ day: name })}
                onChange={(e) => setDay(day, e.target.checked ? [fallback] : [])}
              />
              <span className={windows.length ? 'font-medium' : 'text-muted'}>{name}</span>
            </label>
            {windows.length ? (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                {windows.map((w, index) => {
                  const nextDay = endsNextDay(w)
                  const hint = `${ids}-${day}-${index}-next-day`
                  return (
                    // oxlint-disable-next-line react/no-array-index-key -- a window has no identity but its place: its hours change as they are typed
                    <span key={index} className="flex items-center gap-2 text-muted">
                      <input
                        className={`${INPUT} w-auto`}
                        type="time"
                        step={1800}
                        required
                        value={typed(w.from)}
                        aria-label={m.study_time_from({ day: name })}
                        onChange={(e) => e.target.value && change(index, { from: onGrid(e.target.value) })}
                      />
                      –
                      <input
                        className={`${INPUT} w-auto`}
                        type="time"
                        step={1800}
                        required
                        value={typed(w.to)}
                        aria-label={m.study_time_to({ day: name })}
                        aria-describedby={nextDay ? hint : undefined}
                        onChange={(e) => e.target.value && change(index, { to: untypedEnd(onGrid(e.target.value)) })}
                      />
                      {nextDay && (
                        <span id={hint} className="text-[12.5px] whitespace-nowrap">
                          {m.study_time_next_day()}
                        </span>
                      )}
                      {windows.length > 1 && (
                        <button
                          type="button"
                          className={ICON_BUTTON}
                          aria-label={m.study_time_remove({ day: name, from: w.from, to: w.to })}
                          data-tip={m.study_time_remove({ day: name, from: w.from, to: w.to })}
                          onClick={() =>
                            setDay(
                              day,
                              windows.filter((_, i) => i !== index),
                            )
                          }
                        >
                          <X size={14} aria-hidden />
                        </button>
                      )}
                    </span>
                  )
                })}
                {next && (
                  <button
                    type="button"
                    className={`${ICON_BUTTON} border border-dashed border-line`}
                    // The name starts with the word on the button, so it can be said to a voice control to press it.
                    aria-label={m.study_time_add_named({ day: name })}
                    data-tip={m.study_time_add_hint()}
                    onClick={() => setDay(day, [...windows, next])}
                  >
                    <Plus size={13} aria-hidden />
                    {m.study_time_add()}
                  </button>
                )}
              </div>
            ) : (
              <span className="flex h-10 items-center text-[13px] text-muted">{m.study_time_day_off()}</span>
            )}
          </li>
        )
      })}
    </ul>
  )
}
