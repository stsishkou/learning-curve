import { fmtHours, fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { parseLocal, type Plan } from '@lc/plan-domain'
import {
  MIN_WEEKS,
  ODDS_GOAL,
  finishOdds,
  leverHandOver,
  type FinishOdds as Odds,
  type Recommendation,
} from '@lc/plan-domain/insights'
import { calendarColor, Dot } from '@lc/ui'
import { useMemo } from 'react'

import { useQuiet } from '../../../shared/lib'
import { Card } from '../../../shared/ui'

interface Props {
  plan: Plan
  /** Wall-clock ms; null before the clock is known */
  now: number | null
  /** Present when the host can open Reschedule for a course: the way to add hours */
  onReschedule?: ((calendar: string) => void) | undefined
  /** Present when the host can open Courses with What if filled in: `whatIf` is the lever's hand-over (WIF-advice) */
  onCourses?: ((whatIf: string | null) => void) | undefined
}

const day = (value: string) => fmtShort(parseLocal(`${value}T00:00`))

/** The change as a clause, without the chance it gives. */
function changeText(advice: Recommendation, plan: Plan, target: Odds['target']): string {
  const { lever } = advice
  if (lever.kind === 'hours') return m.dash_odds_change_hours({ hours: fmtHours(lever.perWeek), date: day(target.day) })
  if (lever.kind === 'date') return m.dash_odds_change_date({ date: day(lever.day), count: lever.days })
  const name = plan.calendars.find((c) => c.id === lever.calendar)?.name ?? lever.calendar
  return m.dash_odds_change_aside({ name })
}

/** The advice's date or aside as the lever of What if that makes it; null for hours, which Reschedule makes. */
function handOver({ advice, calendar }: Odds): string | null {
  const lever = advice?.lever
  if (lever?.kind === 'date') return leverHandOver({ kind: 'deadline', calendar, day: lever.day })
  return lever?.kind === 'aside' ? leverHandOver({ kind: 'aside', calendar: lever.calendar }) : null
}

/**
 * The chance of finishing each course by its deadline, from the weeks really worked, and below 90 the one cheapest
 * change that gets it there, with a button that opens the flow that makes it: Reschedule for hours, What if with the lever filled in for a date or a course
 * set aside. It applies nothing (FO-advice-only). With
 * quiet mode on the card is not drawn (FO-quiet); while the history is thin it shows no percent (FO-thin).
 */
export function FinishOdds({ plan, now, onReschedule, onCourses }: Props) {
  const quiet = useQuiet()
  const odds = useMemo(() => (now === null || quiet ? [] : finishOdds(plan, now)), [plan, now, quiet])
  const [first] = odds
  if (!first) return null
  const thin = odds.every((o) => o.percent === null)
  return (
    <Card name="odds" title={m.dash_odds_title()} hint={m.dash_odds_hint()}>
      <div data-odds>
        {thin && (
          <p className="text-[0.8125rem] text-muted" data-odds-thin>
            {m.dash_odds_thin({ weeks: first.weeks, needed: MIN_WEEKS })}
          </p>
        )}
        {!thin && (
          <ul className="grid gap-3">
            {odds.map((o) => {
              const calendar = plan.calendars.find((c) => c.id === o.calendar)
              if (!calendar || o.percent === null) return null
              return (
                <li key={o.calendar} className="grid gap-0.5 text-[0.875rem]" data-odds-course={o.calendar}>
                  <span className="flex items-baseline gap-2 font-medium" style={calendarColor(calendar.color)}>
                    <Dot className="size-2.5 -translate-y-px" />
                    {calendar.name}
                  </span>
                  <span>
                    {m.dash_odds_chance({ percent: o.percent, date: day(o.target.day) })}
                    {o.target.exam !== undefined && (
                      <span className="text-muted"> · {m.exam_on({ date: day(o.target.exam) })}</span>
                    )}
                  </span>
                  {o.likely && (
                    <span className="text-[0.75rem] text-muted">
                      {m.dash_odds_range({ from: day(o.likely.from), to: day(o.likely.to) })}
                    </span>
                  )}
                  {o.advice && (
                    <span className="flex flex-wrap items-baseline gap-x-3 text-[0.8125rem]" data-odds-advice>
                      {(o.advice.reaches ? m.dash_odds_advice : m.dash_odds_advice_best)({
                        goal: ODDS_GOAL * 100,
                        change: changeText(o.advice, plan, o.target),
                        percent: o.advice.lever.percent,
                      })}
                      {o.advice.lever.kind === 'hours' && onReschedule && (
                        <button
                          type="button"
                          className="hit font-semibold text-focus hover:underline"
                          aria-label={m.reschedule_course({ name: calendar.name })}
                          onClick={() => onReschedule(o.calendar)}
                        >
                          {m.reschedule()}
                        </button>
                      )}
                      {o.advice.lever.kind !== 'hours' && onCourses && (
                        <button
                          type="button"
                          className="hit font-semibold text-focus hover:underline"
                          onClick={() => onCourses(handOver(o))}
                        >
                          {m.dash_odds_open_courses()}
                        </button>
                      )}
                    </span>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </Card>
  )
}
