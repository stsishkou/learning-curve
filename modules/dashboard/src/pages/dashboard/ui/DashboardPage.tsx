import { m } from '@lc/i18n/messages'
import { shownPlan, startOfDay, ymd, type Plan, type PlanChange } from '@lc/plan-domain'
import {
  finishRange,
  paceForecast,
  planStats,
  streakShown,
  type PaceForecast as Forecast,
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
import { useId, useMemo, useState, type ReactNode } from 'react'

import {
  CardViewProvider,
  planSummary,
  QuietProvider,
  useNow,
  type CardName,
  type SessionSpan,
} from '../../../shared/lib'
import { DISCLOSURE } from '../../../shared/ui'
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
import { SessionList } from '../../../widgets/session-list'
import { SpentHours } from '../../../widgets/spent-hours'
import { StatTiles } from '../../../widgets/stat-tiles'
import { StudyHours } from '../../../widgets/study-hours'
import { StudyStreak } from '../../../widgets/study-streak'
import { WeekOutcomes } from '../../../widgets/week-outcomes'
import { WeekTable, WeekTotals } from '../../../widgets/week-table'
import { WeeklyLoad } from '../../../widgets/weekly-load'
import { useByLabel } from '../model/use-by-label'
import { useDetail } from '../model/use-detail'
import { usePeriod } from '../model/use-period'
import { CardDialog } from './CardDialog'

interface Props {
  plan: Plan
  /** Minsk wall-clock time to show the plan at, instead of the running clock */
  now?: number
  /** The charts take the whole window */
  expanded?: boolean | undefined
  /** Present when the host keeps `expanded`: the page then offers Expand */
  onExpandedChange?: ((expanded: boolean) => void) | undefined
  /** The card opened large over the page */
  card?: CardName | undefined
  /** Present when the host keeps `card`: the cards then offer to open large */
  onCardChange?: ((card: CardName | null) => void) | undefined
  /** Present when the host can open the done sessions without a time, to fill them in */
  onFillTimes?: (() => void) | undefined
  /** Where the host serves every session as a file, for a spreadsheet */
  logUrl?: string | undefined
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

/** Progress of the plan in numbers and charts. Read-only: marks are made in the planner. */
export function DashboardPage({
  plan: wholePlan,
  now: fixed,
  expanded = false,
  onExpandedChange,
  card,
  onCardChange,
  onFillTimes,
  logUrl,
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
  const range = useMemo(() => {
    const all = now === null ? null : finishRange(plan, now)
    return all?.beyond ? null : all
  }, [plan, now])
  const [byLabel, setByLabel] = useByLabel()
  const [detail, setDetail] = useDetail()
  const period = usePeriod()
  const [listed, setListed] = useState<SessionSpan | null>(null)
  const labelled = plan.calendars.some((c) => c.labels?.length)
  const onPage = useMemo(() => ({ large: false, onOpen: onCardChange }), [onCardChange])
  const fullscreen = useFullscreen()
  // The whole screen is for the charts: it is laid out as Expand lays it out.
  const wide = expanded || fullscreen.on
  const toggleExpanded = onExpandedChange && (() => onExpandedChange(!expanded))

  useShortcuts({
    ...(toggleExpanded && { e: toggleExpanded }),
    ...(fullscreen.supported && { 'shift+f': fullscreen.toggle }),
  })

  // Each stands on the page and, opened, in the dialog over it.
  const cards: Record<CardName, ReactNode> = {
    spent: (
      <SpentHours plan={plan} now={now} {...period} onFillTimes={onFillTimes} onSessions={setListed} logUrl={logUrl} />
    ),
    odds: (
      <FinishOdds
        plan={plan}
        now={now}
        onReschedule={
          onReschedule && now !== null ? (calendar) => onReschedule({ from: ymd(now), calendar }) : undefined
        }
        onCourses={onCourses}
      />
    ),
    courses: <CourseBars plan={plan} now={now} byLabel={labelled && byLabel} />,
    good: <GoodHours plan={wholePlan} now={now} onApply={onApply} onStudyTime={onStudyTime} />,
    topics: knowledge && (
      <KnowledgeMap
        plan={plan}
        wholePlan={wholePlan}
        now={now}
        topics={knowledge}
        onOpen={onOpenSession}
        onApply={onApply}
      />
    ),
    streak: (
      <StudyStreak
        plan={plan}
        now={now}
        onPauseWeek={onApply && ((monday, paused) => onApply([{ type: 'streak.pause', week: ymd(monday), paused }]))}
      />
    ),
    forecast: (
      <PaceForecast
        plan={plan}
        now={now}
        onFillTimes={onFillTimes}
        onReschedule={
          onReschedule && now !== null ? (calendar) => onReschedule({ from: ymd(now), calendar }) : undefined
        }
      />
    ),
    hours: (
      <BurnUp
        stats={stats}
        now={now}
        forecast={forecast?.finish ?? null}
        range={range}
        basis={forecast?.basis ?? undefined}
        week={forecast?.week}
        table={<WeekTotals plan={plan} stats={stats} now={now} onSessions={setListed} />}
      />
    ),
    modules: <ModuleOverruns plan={plan} />,
    sessions: <RatioStrip plan={plan} />,
    trend: <BiasTrend plan={plan} />,
    weeks: <WeekOutcomes plan={plan} now={now} onReview={onReview} />,
    load: (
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
    ),
    // The study windows hold every course, hidden or not: the card counts what Settings offers from.
    studied: <StudyHours plan={wholePlan} now={now} onStudyTime={onStudyTime} />,
    table: <WeekTable plan={plan} stats={stats} now={now} onSessions={setListed} />,
  }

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
        <CardViewProvider value={onPage}>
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
                {cards.spent}
              </Section>

              <Section title={m.dash_section_pace()}>
                {cards.odds}
                <div className={PAIRS}>
                  {cards.forecast}
                  {cards.hours}
                </div>
                {cards.courses}
                {cards.modules}
                <div className={PAIRS}>
                  {cards.sessions}
                  {cards.trend}
                </div>
              </Section>

              {knowledge && <Section title={m.dash_section_know()}>{cards.topics}</Section>}

              <Section title={m.dash_section_habits()}>
                {streakShown(plan) ? (
                  <div className={PAIRS}>
                    {cards.streak}
                    {cards.weeks}
                  </div>
                ) : (
                  cards.weeks
                )}
                {cards.load}

                {cards.studied}

                {cards.good}

                {cards.table}
              </Section>
            </div>
          </details>
        </CardViewProvider>
        <CardDialog card={card ?? null} cards={cards} onClose={() => onCardChange?.(null)} />
        {/* After the card's dialog: a number in a large card opens its sessions over it. */}
        <SessionList
          plan={plan}
          now={now}
          span={listed}
          onClose={() => setListed(null)}
          onOpenSession={onOpenSession}
        />
      </QuietProvider>
    </div>
  )
}
