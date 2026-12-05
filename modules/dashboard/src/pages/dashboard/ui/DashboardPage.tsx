import { fmtHours, fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { DAY, shownPlan, startOfDay, ymd, type Plan } from '@lc/plan-domain'
import { finishRange, paceForecast, planStats, type WeekStats } from '@lc/plan-domain/insights'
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
import { useMemo } from 'react'

import { planSummary, useNow } from '../../../shared/lib'
import { DISCLOSURE } from '../../../shared/ui'
import { BiasTrend } from '../../../widgets/bias-trend'
import { BurnUp } from '../../../widgets/burn-up'
import { CourseBars } from '../../../widgets/course-bars'
import { ModuleOverruns } from '../../../widgets/module-overruns'
import { PaceForecast } from '../../../widgets/pace-forecast'
import { RatioStrip } from '../../../widgets/ratio-strip'
import { StatTiles } from '../../../widgets/stat-tiles'
import { StudyStreak } from '../../../widgets/study-streak'
import { WeekOutcomes } from '../../../widgets/week-outcomes'
import { WeeklyLoad } from '../../../widgets/weekly-load'
import { useByLabel } from '../model/use-by-label'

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
}

// The negative margins take the bar to the edges of the page padding, as the page header does.
const PINNED =
  'sticky top-0 z-20 -mx-3 -mt-3 border-b border-line-soft bg-bg/90 px-3 py-2.5 backdrop-blur-md md:-mx-5 md:px-5'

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
}: Props) {
  const clock = useNow()
  const now = fixed ?? clock
  // Calendars hidden from the list in the planner are out of the charts too.
  const plan = useMemo(() => shownPlan(wholePlan), [wholePlan])
  const stats = useMemo(() => planStats(plan, now ?? 0), [plan, now])
  const finish = useMemo<number | null>(() => (now === null ? null : paceForecast(plan, now).finish), [plan, now])
  const rows = useMemo(() => tableRows(stats.weeks), [stats])
  const range = useMemo(() => (now === null ? null : finishRange(plan, now)), [plan, now])
  const [byLabel, setByLabel] = useByLabel()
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
              <div className="text-[13px]">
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
                className="py-1! text-[13px]"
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

      <StatTiles plan={plan} stats={stats} now={now} onCatchUp={onCatchUp} />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-2">
        <StudyStreak plan={plan} now={now} />
        <WeekOutcomes plan={plan} now={now} />
        <BurnUp stats={stats} now={now} forecast={finish} range={range} />
        <PaceForecast
          plan={plan}
          now={now}
          onFillTimes={onFillTimes}
          onReschedule={
            onReschedule && now !== null ? (calendar) => onReschedule({ from: ymd(now), calendar }) : undefined
          }
        />
        <RatioStrip plan={plan} />
        <BiasTrend plan={plan} />
      </div>
      <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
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
        <CourseBars plan={plan} now={now} byLabel={labelled && byLabel} />
      </div>

      <ModuleOverruns plan={plan} />

      <details className="rounded-2xl border border-line bg-surface px-4 py-3 md:px-5">
        <summary className={`${DISCLOSURE} text-[14px]`}>{m.dash_table()}</summary>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[520px] border-collapse text-[13px] tabular-nums">
            <thead>
              <tr className="border-b border-line text-left text-muted">
                <th scope="col" className="py-1.5 pr-3 font-medium">
                  {m.dash_week()}
                </th>
                {[m.dash_planned(), m.dash_done(), m.dash_total_planned(), m.dash_total_done()].map((label) => (
                  <th key={label} scope="col" className="py-1.5 pl-3 text-right font-medium">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(({ week, totals }) => (
                <tr key={week.monday} className="border-b border-line-soft last:border-b-0">
                  <th scope="row" className="py-1.5 pr-3 text-left font-normal">
                    {fmtShort(week.monday)} – {fmtShort(week.monday + 6 * DAY)}
                  </th>
                  {totals.map((hours, i) => (
                    // oxlint-disable-next-line react/no-array-index-key -- four fixed columns
                    <td key={i} className="py-1.5 pl-3 text-right">
                      {fmtHours(hours)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  )
}
