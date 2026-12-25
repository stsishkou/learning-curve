import { fmtHours, fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { DAY, shownPlan, startOfDay, weekBudget, ymd, type Plan, type PlanChange } from '@lc/plan-domain'
import {
  finishRange,
  paceForecast,
  planStats,
  streakShown,
  type PaceForecast as Forecast,
  type WeekStats,
} from '@lc/plan-domain/insights'
import type { KnowledgeTopic } from '@lc/plan-domain/notes'
import {
  PAGE_TITLE,
  PAGE_WIDTH,
  PageHeading,
  ScreenButtons,
  Segmented,
  stickyTop,
  useFullscreen,
  useShortcuts,
} from '@lc/ui'
import { useId, useMemo, type ReactNode } from 'react'

import { planSummary, QuietProvider, useNow } from '../../../shared/lib'
import { DATA_TABLE, DISCLOSURE } from '../../../shared/ui'
import { Answer } from '../../../widgets/answer'
import { BiasTrend } from '../../../widgets/bias-trend'
import { BurnUp } from '../../../widgets/burn-up'
import { CourseBars } from '../../../widgets/course-bars'
import { FinishOdds } from '../../../widgets/finish-odds'
import { GoodHours } from '../../../widgets/good-hours'
import { KnowledgeMap } from '../../../widgets/knowledge-map'
import { ModuleOverruns } from '../../../widgets/module-overruns'
import { PaceForecast } from '../../../widgets/pace-forecast'
import { RatioStrip } from '../../../widgets/ratio-strip'
import { StatTiles } from '../../../widgets/stat-tiles'
import { StudyHours } from '../../../widgets/study-hours'
import { StudyStreak } from '../../../widgets/study-streak'
import { WeekOutcomes } from '../../../widgets/week-outcomes'
import { WeeklyLoad } from '../../../widgets/weekly-load'
import { useByLabel } from '../model/use-by-label'
import { useDetail } from '../model/use-detail'

interface Props {
  plan: Plan
  /** Minsk wall-clock time to show the plan at, instead of the running clock */
  now?: number
  /** The charts take the whole window */
  expanded?: boolean | undefined
  /** Present when the host keeps `expanded`: the page then offers Expand */
  onExpandedChange?: ((expanded: boolean) => void) | undefined
  /** Present when the host can open the done sessions without a time, to fill them in */
  onFillTimes?: (() => void) | undefined
  /** Present when the host can open Catch up for the missed sessions */
  onCatchUp?: (() => void) | undefined
  /** Present when the host can open Reschedule from a day, `YYYY-MM-DD`, with the calendar to re-balance */
  onReschedule?: ((target: { from: string; calendar?: string | undefined }) => void) | undefined
  /** Present when the host can open Courses, with What if filled in from `whatIf` (a lever's hand-over) when there is one */
  onCourses?: ((whatIf: string | null) => void) | undefined
  /** Present when the host can open the planner's Settings, where the study time is set */
  onStudyTime?: (() => void) | undefined
  /** Present when the host can open a week's review, by its Monday */
  onReview?: ((monday: number) => void) | undefined
  /** Every topic and how solid it stands (`knowledgeMap`); present where the host reads it, else no section is shown */
  knowledge?: readonly KnowledgeTopic[] | undefined
  /** Present when the host can open a session in the planner, by its `uid` and its start */
  onOpenSession?: ((session: { uid: string; start: string }) => void) | undefined
  /** Present where the plan can be changed: stores the changes, rejecting with the reason (the streak's pause) */
  onApply?: ((changes: PlanChange[]) => Promise<void>) | undefined
}

// The negative margins take the bar to the edges of the page padding, as the page header does.
const PINNED =
  'sticky top-0 z-20 -mx-3 -mt-3 border-b border-line-soft bg-bg/90 px-3 py-2.5 backdrop-blur-md md:-mx-5 md:px-5'

/** Cards that stand two to a row from 1500 px, each pair one height. */
const PAIRS = 'grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-2'

/** A group of cards under its heading, a region a screen reader can jump to. */
function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <h2 id={id} className="mt-2 text-[0.78125rem] font-semibold tracking-wide text-muted uppercase">
        {title}
      </h2>
      {children}
    </section>
  )
}

/** Each week with its hours and the running totals up to it. */
function tableRows(weeks: WeekStats[]) {
  let planned = 0
  let done = 0
  return weeks.map((week) => {
    planned += week.planned
    done += week.done
    return { week, totals: [week.planned, week.done, planned, done] }
  })
}

/** Progress of the plan in numbers and charts. Read-only: marks are made in the planner. */
export function DashboardPage({
  plan: wholePlan,
  now: fixed,
  expanded = false,
  onExpandedChange,
  onFillTimes,
  onCatchUp,
  onReschedule,
  onCourses,
  onStudyTime,
  onReview,
  knowledge,
  onOpenSession,
  onApply,
}: Props) {
  const clock = useNow()
  const now = fixed ?? clock
  // Calendars hidden from the list in the planner are out of the charts too.
  const plan = useMemo(() => shownPlan(wholePlan), [wholePlan])
  const stats = useMemo(() => planStats(plan, now ?? 0), [plan, now])
  const forecast = useMemo<Forecast | null>(() => (now === null ? null : paceForecast(plan, now)), [plan, now])
  const rows = useMemo(() => tableRows(stats.weeks), [stats])
  const range = useMemo(() => {
    const all = now === null ? null : finishRange(plan, now)
    return all?.beyond ? null : all
  }, [plan, now])
  const [byLabel, setByLabel] = useByLabel()
  const [detail, setDetail] = useDetail()
  const quiet = plan.meta.quiet === true
  const labelled = plan.calendars.some((c) => c.labels?.length)
  const fullscreen = useFullscreen()
  // The whole screen is for the charts: it is laid out as Expand lays it out.
  const wide = expanded || fullscreen.on
  const toggleExpanded = onExpandedChange && (() => onExpandedChange(!expanded))

  useShortcuts({
    ...(toggleExpanded && { e: toggleExpanded }),
    ...(fullscreen.supported && { 'shift+f': fullscreen.toggle }),
  })

  const heading = (
    <PageHeading
      title={<h2 className={PAGE_TITLE}>{plan.meta.title}</h2>}
      summary={planSummary(plan)}
      actions={
        (labelled || (wide && toggleExpanded)) && (
          <>
            {labelled && (
              <div className="text-[0.8125rem]">
                <Segmented
                  label={m.dash_group()}
                  value={byLabel ? 'label' : 'course'}
                  options={[
                    { value: 'course', label: m.dash_group_course() },
                    { value: 'label', label: m.dash_group_label() },
                  ]}
                  onChange={(next) => setByLabel(next === 'label')}
                />
              </div>
            )}
            {/* The app's bar has Expand and Full screen; the wide layout leaves it out. */}
            {wide && toggleExpanded && (
              <ScreenButtons
                expanded={expanded}
                onToggleExpanded={toggleExpanded}
                fullscreen={fullscreen.supported ? fullscreen : undefined}
                labels={{
                  expand: m.expand(),
                  collapse: m.collapse(),
                  expandHint: m.dash_expand_hint(),
                  fullscreen: m.fullscreen(),
                  fullscreenExit: m.fullscreen_exit(),
                  fullscreenHint: m.fullscreen_hint(),
                }}
                className="py-1! text-[0.8125rem]"
              />
            )}
          </>
        )
      }
    />
  )

  return (
    <div
      className={`grid grid-cols-[minmax(0,1fr)] gap-4 px-3 md:px-5 ${wide ? 'pt-3 pb-4' : `${PAGE_WIDTH} pt-3.5 pb-10 md:pt-5 md:pb-12`}`}
    >
      {/* The app's bar names the page on screen. */}
      <h1 className="sr-only">{m.dashboard()}</h1>
      {/* The plan stays named in the wide layout, which leaves the app's bar out: the row then sticks at the top. */}
      {wide ? (
        <div ref={stickyTop} className={PINNED}>
          {heading}
        </div>
      ) : (
        heading
      )}

      <QuietProvider value={plan.meta.quiet === true}>
        <Answer plan={plan} now={now} />

        <details
          open={detail}
          onToggle={(e) => setDetail(e.currentTarget.open)}
          className="grid grid-cols-[minmax(0,1fr)] gap-4 [&[open]>summary]:mb-0"
          data-detail
        >
          <summary className={`${DISCLOSURE} px-1 py-1 text-[0.9375rem] max-md:min-h-11 max-md:py-3`}>
            {m.dash_detail()}
            <span className="ml-2 text-[0.8125rem] font-normal text-muted">{m.dash_detail_hint()}</span>
          </summary>
          <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-4">
            <Section title={m.dash_section_now()}>
              <StatTiles plan={plan} stats={stats} now={now} onCatchUp={onCatchUp} />
            </Section>

            <Section title={m.dash_section_pace()}>
              <FinishOdds
                plan={plan}
                now={now}
                onReschedule={
                  onReschedule && now !== null ? (calendar) => onReschedule({ from: ymd(now), calendar }) : undefined
                }
                onCourses={onCourses}
              />
              <div className={PAIRS}>
                <PaceForecast
                  plan={plan}
                  now={now}
                  onFillTimes={onFillTimes}
                  onReschedule={
                    onReschedule && now !== null ? (calendar) => onReschedule({ from: ymd(now), calendar }) : undefined
                  }
                />
                <BurnUp
                  stats={stats}
                  now={now}
                  forecast={forecast?.finish ?? null}
                  range={range}
                  basis={forecast?.basis ?? undefined}
                  week={forecast?.week}
                />
              </div>
              <CourseBars plan={plan} now={now} byLabel={labelled && byLabel} />
              <ModuleOverruns plan={plan} />
              <div className={PAIRS}>
                <RatioStrip plan={plan} />
                <BiasTrend plan={plan} />
              </div>
            </Section>

            {knowledge && (
              <Section title={m.dash_section_know()}>
                <KnowledgeMap
                  plan={plan}
                  wholePlan={wholePlan}
                  now={now}
                  topics={knowledge}
                  onOpen={onOpenSession}
                  onApply={onApply}
                />
              </Section>
            )}

            <Section title={m.dash_section_habits()}>
              {streakShown(plan) ? (
                <div className={PAIRS}>
                  <StudyStreak
                    plan={plan}
                    now={now}
                    onPauseWeek={
                      onApply && ((monday, paused) => onApply([{ type: 'streak.pause', week: ymd(monday), paused }]))
                    }
                  />
                  <WeekOutcomes plan={plan} now={now} onReview={onReview} />
                </div>
              ) : (
                <WeekOutcomes plan={plan} now={now} onReview={onReview} />
              )}
              <WeeklyLoad
                plan={plan}
                stats={stats}
                now={now}
                byLabel={labelled && byLabel}
                onReschedule={
                  onReschedule && now !== null
                    ? (monday) => onReschedule({ from: ymd(Math.max(monday, startOfDay(now))) })
                    : undefined
                }
              />

              {/* The study windows hold every course, hidden or not: the card counts what Settings offers from. */}
              <StudyHours plan={wholePlan} now={now} onStudyTime={onStudyTime} />

              <GoodHours plan={wholePlan} now={now} onApply={onApply} onStudyTime={onStudyTime} />

              <details className="rounded-2xl border border-line bg-surface px-4 py-3 md:px-5">
                <summary className={`${DISCLOSURE} text-[0.875rem]`}>{m.dash_table()}</summary>
                <div className="mt-3 overflow-x-auto">
                  <table className={`${DATA_TABLE} min-w-[520px]`}>
                    <thead>
                      <tr className="border-b border-line text-left text-muted">
                        <th scope="col" className="py-1.5 pr-3 font-medium">
                          {m.dash_week()}
                        </th>
                        {[
                          m.dash_planned(),
                          m.dash_capacity(),
                          m.dash_done(),
                          m.dash_total_planned(),
                          m.dash_total_done(),
                        ].map((label) => (
                          <th key={label} scope="col" className="py-1.5 pl-3 text-right font-medium">
                            {label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map(({ week, totals: [planned = 0, done = 0, ...running] }) => {
                        const current = now !== null && now >= week.monday && now < week.monday + 7 * DAY
                        const ahead = now !== null && now < week.monday
                        return (
                          <tr
                            key={week.monday}
                            aria-current={current ? 'date' : undefined}
                            className={`border-b border-line-soft last:border-b-0 ${current ? 'bg-surface-2 font-semibold' : ''}`}
                          >
                            <th
                              scope="row"
                              className={`py-1.5 pr-3 text-left whitespace-nowrap ${current ? 'font-semibold' : 'font-normal'}`}
                            >
                              {fmtShort(week.monday)} – {fmtShort(week.monday + 6 * DAY)}
                              {current && (
                                <span className="ml-2 rounded-full border border-ink px-1.5 py-px text-[0.75rem] font-medium text-ink">
                                  {m.dash_today()}
                                </span>
                              )}
                            </th>
                            {/* More than the weekly budget is the number to notice in this column. */}
                            <td
                              className={`py-1.5 pl-3 text-right ${!quiet && planned > weekBudget(plan, week.monday) ? 'text-today-ink' : ''}`}
                            >
                              {fmtHours(planned)}
                            </td>
                            <td className="py-1.5 pl-3 text-right">{fmtHours(weekBudget(plan, week.monday))}</td>
                            <td className="py-1.5 pl-3 text-right">
                              {/* A week that has not come has nothing done yet, which is not a zero to read. */}
                              {ahead && !done ? <span className="text-muted">—</span> : fmtHours(done)}
                              {!ahead && planned > 0 && (
                                <span
                                  aria-hidden
                                  className="mt-0.5 ml-auto block h-1 w-14 overflow-hidden rounded-full bg-line"
                                >
                                  <span
                                    className="block h-full rounded-full bg-done"
                                    style={{ width: `${Math.min(1, done / planned) * 100}%` }}
                                  />
                                </span>
                              )}
                            </td>
                            {running.map((hours, i) => (
                              // oxlint-disable-next-line react/no-array-index-key -- two fixed columns
                              <td key={i} className={`py-1.5 pl-3 text-right ${ahead && i === 1 ? 'text-muted' : ''}`}>
                                {fmtHours(hours)}
                              </td>
                            ))}
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </details>
            </Section>
          </div>
        </details>
      </QuietProvider>
    </div>
  )
}
