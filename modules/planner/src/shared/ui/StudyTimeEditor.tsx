import { dowShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { DAY, parseLocal, type StudyWindow } from '@lc/plan-domain'
import { INPUT } from '@lc/ui'

interface Props {
  value: StudyWindow[]
  onChange: (next: StudyWindow[]) => void
  /** The hours a day gets when it is switched on */
  fallback: { from: string; to: string }
}

/** Monday first, as the week is read; the number is the weekday, 0 = Sunday */
const WEEK = [1, 2, 3, 4, 5, 6, 0]
const A_SUNDAY = parseLocal('2026-12-06T00:00')
/** The short name of a weekday (0 = Sunday) in the person's language. */
export const weekdayName = (day: number) => dowShort(A_SUNDAY + day * DAY)

const order = (day: number) => (day + 6) % 7
/** A typed time on the half-hour grid: minutes are rounded down to :00 or :30. */
const onGrid = (time: string) => `${time.slice(0, 3)}${Number(time.slice(3, 5)) < 30 ? '00' : '30'}`
/** `24:00` cannot be typed into a time field: there the day ends at 23:30. */
const typed = (time: string) => (time === '24:00' ? '23:30' : time)

/**
 * The study time in a line: days that keep the same hours and follow each other are read as one stretch,
 * `Mon–Fri 11:00–14:00, Sat 10:00–12:00`.
 */
export function studyTimeText(windows: StudyWindow[]): string {
  const sorted = windows.toSorted((a, b) => order(a.day) - order(b.day))
  const runs: { first: number; last: number; from: string; to: string }[] = []
  for (const w of sorted) {
    const run = runs.at(-1)
    if (run && run.from === w.from && run.to === w.to && order(run.last) + 1 === order(w.day)) run.last = w.day
    else runs.push({ first: w.day, last: w.day, from: w.from, to: w.to })
  }
  return runs
    .map(({ first, last, from, to }) => {
      const days = first === last ? weekdayName(first) : `${weekdayName(first)}–${weekdayName(last)}`
      return `${days} ${from}–${to}`
    })
    .join(', ')
}

/** What is wrong with the study time as typed, in the person's language; null when it can be kept. */
export function studyTimeProblem(windows: StudyWindow[]): string | null {
  if (!windows.length) return m.study_time_none()
  const wrong = windows.find((w) => w.from >= w.to)
  return wrong ? m.study_time_invalid({ day: weekdayName(wrong.day) }) : null
}

/** The seven days of the week, each a study day or not, with the hours kept for study on it. */
export function StudyTimeEditor({ value, onChange, fallback }: Props) {
  const set = (day: number, patch: Partial<StudyWindow> | null) => {
    const others = value.filter((w) => w.day !== day)
    const current = value.find((w) => w.day === day) ?? { day, ...fallback }
    onChange(
      patch === null ? others : [...others, { ...current, ...patch }].toSorted((a, b) => order(a.day) - order(b.day)),
    )
  }
  return (
    <ul className="grid gap-1.5">
      {WEEK.map((day) => {
        const window = value.find((w) => w.day === day)
        const name = weekdayName(day)
        return (
          <li key={day} className="flex min-h-9 items-center gap-3 text-[13.5px]">
            <label className="flex w-16 cursor-pointer items-center gap-2 text-ink">
              <input
                type="checkbox"
                checked={window !== undefined}
                aria-label={m.study_time_day_on({ day: name })}
                onChange={(e) => set(day, e.target.checked ? {} : null)}
              />
              <span className={window ? 'font-medium' : 'text-muted'}>{name}</span>
            </label>
            {window ? (
              <span className="flex items-center gap-2 text-muted">
                <input
                  className={`${INPUT} w-auto`}
                  type="time"
                  step={1800}
                  required
                  value={typed(window.from)}
                  aria-label={m.study_time_from({ day: name })}
                  onChange={(e) => e.target.value && set(day, { from: onGrid(e.target.value) })}
                />
                –
                <input
                  className={`${INPUT} w-auto`}
                  type="time"
                  step={1800}
                  required
                  value={typed(window.to)}
                  aria-label={m.study_time_to({ day: name })}
                  onChange={(e) => e.target.value && set(day, { to: onGrid(e.target.value) })}
                />
              </span>
            ) : (
              <span className="text-[13px] text-muted">{m.study_time_day_off()}</span>
            )}
          </li>
        )
      })}
    </ul>
  )
}
