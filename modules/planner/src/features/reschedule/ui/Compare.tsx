import { fmtHours, fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { parseLocal, sameStudyTime } from '@lc/plan-domain'
import { Button } from '@lc/ui'

import { studyTimeText } from '../../../shared/ui'
import type { Outcome, Settings } from '../model/aside'
import { SHAPES } from './ShapeCards'

const dayOf = (ymd: string) => parseLocal(`${ymd}T00:00`)

const FREEZE = {
  none: () => m.reschedule_freeze_none(),
  today: () => m.reschedule_freeze_today(),
  week: () => m.reschedule_freeze_week(),
}

/** What a priority list and a deadline ask, to tell two of them apart */
const courses = (s: Settings) => JSON.stringify([s.ownOrder, s.deadlines, s.paces, s.deadline])

/** What `one` was asked with and `other` was not, in the words of the form's own fields. */
function toldBy(one: Settings, other: Settings, rhythmLabel: (key: string) => string): string {
  const aimOf = (s: Settings) =>
    s.how !== 'search'
      ? SHAPES[s.how]()
      : s.aim === 'rhythm'
        ? rhythmLabel(s.rhythm)
        : `${m.reschedule_finish_by()} ${fmtShort(dayOf(s.finish))}`
  return [
    aimOf(one) === aimOf(other) ? null : aimOf(one),
    one.from === other.from ? null : `${m.shift_from()} ${fmtShort(dayOf(one.from))}`,
    sameStudyTime(one.windows, other.windows) ? null : studyTimeText(one.windows),
    one.overBudget === other.overBudget ? null : one.overBudget ? m.compare_over_budget() : m.compare_inside_budget(),
    one.freeze === other.freeze ? null : `${m.reschedule_freeze()} ${FREEZE[one.freeze]()}`,
    courses(one) === courses(other) ? null : m.compare_courses(),
  ]
    .filter((part) => part !== null)
    .join(' · ')
}

interface Row {
  key: string
  label: string
  text: (o: Outcome) => string
  value: (o: Outcome) => string | number
}

interface Props {
  aside: { settings: Settings; outcome: Outcome }
  /** The answer on screen; null while it is the one put aside */
  current: { settings: Settings; outcome: Outcome } | null
  now: Outcome
  /** The answer on screen is still worked out */
  working: boolean
  rhythmLabel: (key: string) => string
  /** The answer put aside comes back, and the one on screen takes its place */
  onSwap: () => void
  onDrop: () => void
}

/** «What if»: the answer put aside beside the one on screen and the plan as it stands, by the same measures. */
export function Compare({ aside, current, now, working, rhythmLabel, onSwap, onDrop }: Props) {
  if (!current) {
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[0.8125rem] text-muted" role="status">
        <span className="min-w-0 flex-1 basis-60">{m.compare_waiting()}</span>
        <Button onClick={onDrop}>{m.compare_drop()}</Button>
      </div>
    )
  }
  const all = [now, aside.outcome, current.outcome]
  // A trouble no column has is no row.
  const counted = (key: string, label: string, value: (o: Outcome) => number): Row[] =>
    all.some((o) => value(o) > 0) ? [{ key, label, text: (o) => String(value(o)), value }] : []
  const rows: Row[] = [
    {
      key: 'finish',
      label: m.compare_finish(),
      text: (o) => (o.finish ? fmtShort(dayOf(o.finish)) : '—'),
      value: (o) => o.finish ?? '',
    },
    { key: 'peak', label: m.catchup_peak(), text: (o) => fmtHours(o.peak), value: (o) => o.peak },
    ...counted('late', m.compare_late(), (o) => o.late),
    { key: 'nights', label: m.compare_nights(), text: (o) => String(o.nights), value: (o) => o.nights },
    ...counted('unplaced', m.compare_unplaced(), (o) => o.unplaced),
    { key: 'moved', label: m.compare_moved(), text: (o) => String(o.moved), value: (o) => o.moved },
  ]
  const [left, right] = [aside.outcome, current.outcome]
  const HEAD = 'py-1 pr-3 align-top font-medium'
  return (
    <section className="grid gap-2 rounded-xl border border-line-soft px-3 py-2" data-compare aria-busy={working}>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-[0.8125rem] text-ink">
          <caption className="pb-1 text-left text-[0.84375rem] font-medium">{m.compare_title()}</caption>
          <thead>
            <tr>
              <th scope="col">
                <span className="sr-only">{m.compare_measure()}</span>
              </th>
              <th scope="col" className={`${HEAD} text-muted`}>
                {m.compare_now()}
              </th>
              <th scope="col" className={HEAD}>
                {m.compare_aside()}
                <span className="block text-[0.75rem] font-normal text-muted">
                  {toldBy(aside.settings, current.settings, rhythmLabel)}
                </span>
              </th>
              <th scope="col" className={HEAD}>
                {m.compare_current()}
                <span className="block text-[0.75rem] font-normal text-muted">
                  {toldBy(current.settings, aside.settings, rhythmLabel)}
                </span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ key, label, text, value }) => {
              const [a, b] = [value(left), value(right)]
              return (
                <tr key={key} className="border-t border-line-soft tabular-nums *:[td]:whitespace-nowrap">
                  <th scope="row" className="py-1 pr-3 font-normal text-muted">
                    {label}
                  </th>
                  <td className="py-1 pr-3 text-muted">{key === 'moved' ? '—' : text(now)}</td>
                  <td className={`py-1 pr-3 ${a < b ? 'font-semibold' : ''}`}>{text(left)}</td>
                  <td className={`py-1 pr-3 ${b < a ? 'font-semibold' : ''} ${working ? 'opacity-60' : ''}`}>
                    {text(right)}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button onClick={onSwap} disabled={working}>
          {m.compare_swap()}
        </Button>
        <Button onClick={onDrop}>{m.compare_drop()}</Button>
      </div>
    </section>
  )
}
