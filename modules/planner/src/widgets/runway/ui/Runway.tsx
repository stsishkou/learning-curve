import { fmtDay, fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import {
  DAY,
  HOUR,
  countdown,
  courseShort,
  deadlineEvent,
  deadlinesAhead,
  isCheckpoint,
  isDone,
  isSession,
  parseLocal,
  type EventKind,
  type Plan,
  type PlanEvent,
  startOfDay,
} from '@lc/plan-domain'
import { scheduleStatus } from '@lc/plan-domain/insights'
import { Button, calendarColor, ChevronDown, ChevronUp, Dot, Hint, Pencil } from '@lc/ui'
import { useRef, type ReactNode } from 'react'

interface Props {
  plan: Plan
  /** Minsk wall-clock ms; null before the clock is known, as on the server */
  now: number | null
  /** Called with the lab, quiz or exam whose mark was clicked, or the next session of a stage whose name was */
  onSelect: (e: PlanEvent) => void
  /** Present where the plan can be changed: opens the settings of the countdown */
  onConfigure?: (() => void) | undefined
  /** Present where the plan can be changed: makes the line follow another course's deadline (RWY-deadline-follows) */
  onFollow?: ((calendar: string) => void) | undefined
  /** Present where the plan can be changed: re-balances the course when its sessions run past the deadline */
  onReschedule?: ((calendar: string) => void) | undefined
  /** The whole card; otherwise one line with the days, the course and a thin strip */
  open: boolean
  /** Switches between the line and the card */
  onToggle: () => void
}

interface Group {
  name: string
  start: number
  end: number
  /** What the stage's name opens: its first open session, else its first */
  next: PlanEvent
  checkpoints: PlanEvent[]
}

const SEGMENT_DATES = 'ml-1.5 hidden font-normal text-muted md:inline'
const TICK_BASE =
  "bg-current after:h-[3px] after:w-1.5 after:border-b-2 after:border-l-2 after:border-surface after:content-['']"
const TICK = `${TICK_BASE} after:transform-[rotate(-45deg)_translate(1px,-1px)]`
// Inside a diamond, which is turned 45°, the tick turns twice as far to stand upright.
const DIAMOND_TICK = `${TICK_BASE} after:transform-[rotate(-90deg)_translate(1px,-1px)]`
// The kind of a checkpoint is its shape: a lab is round, a quiz square, an exam a diamond.
const MARK_SHAPE: Record<string, string> = { quiz: 'rounded-[5px]', exam: 'rotate-45 rounded-[3px]' }
const DOT_SHAPE: Record<string, string> = { quiz: 'rounded-[2px]', exam: 'rotate-45 rounded-[1px]' }
const KIND_NAMES: Partial<Record<EventKind, () => string>> = {
  lab: m.kind_option_lab,
  quiz: m.kind_option_quiz,
  exam: m.kind_option_exam,
}
/** What a mark says: its kind, which its shape shows, its number, the event and its day */
const markName = (all: PlanEvent[], at: number) => {
  const point = all[at]
  if (!point) return ''
  const kind = KIND_NAMES[point.kind]?.() ?? ''
  return m.runway_mark({ kind, number: numberOf(all, at), title: point.title, date: fmtDay(parseLocal(point.start)) })
}
const markShape = (e: PlanEvent) => MARK_SHAPE[e.kind] ?? 'rounded-full'
const dotShape = (e: PlanEvent) => DOT_SHAPE[e.kind] ?? 'rounded-full'
/** The number of a checkpoint among those of its kind in its stage, as "Лаба 2" counts */
const numberOf = (all: PlanEvent[], at: number) => {
  const own = all[at]
  return all.slice(0, at + 1).filter((e) => e.kind === own?.kind).length
}

/** The name of a segment over the strip, from where the segment starts (`at`, a share of the strip), cut at its end. */
function SegmentLabel({ at, children }: { at: string; children: ReactNode }) {
  // The layer spans the strip and lies over the stages before it: only what is in it takes the pointer.
  return (
    <div className="pointer-events-none absolute inset-x-0 top-3 flex">
      <span className="flex-none" style={{ width: at }} />
      <div className="min-w-0 text-[0.78125rem] font-semibold whitespace-nowrap">{children}</div>
    </div>
  )
}

/** What a stage's name opens: its next session and that session's day */
const stageName = (next: PlanEvent) => m.runway_stage_open({ title: next.title, date: fmtDay(parseLocal(next.start)) })

/** Whether `e` comes before the stage's `next`: an open session before a done one, then the earlier */
const opensBefore = (e: PlanEvent, next: PlanEvent) =>
  isSession(e) &&
  (!isSession(next) || (!e.done && next.done === true) || (!e.done === !next.done && e.start < next.start))

/** One of the other deadlines: the dot, the course, the day and how far it is */
const deadlineAhead = (name: string | undefined, at: number, left: number) => (
  <>
    <Dot className="size-2 flex-none" />
    <span className="max-w-[28ch] truncate">{name}</span>
    <span className="whitespace-nowrap text-muted tabular-nums">
      {fmtDay(at)} · {left ? m.runway_in_days({ count: left }) : m.today()}
    </span>
  </>
)

/**
 * Horizontal strip from the first session of a course to its deadline, with a mark per lab, quiz and exam: the course the plan
 * names for the countdown, or the one with the nearest deadline. Before the clock is known (on the server) it shows
 * the earliest deadline of the plan. Closed, it is one line above the calendar: the days and the strip, without
 * the names of the segments, the other deadlines and the settings.
 */
export function Runway({ plan, now, onSelect, onConfigure, onFollow, onReschedule, open, onToggle }: Props) {
  // The two forms draw the toggle in different places, so a press replaces the button: the new one takes the
  // focus the old one had, or a keyboard would start again from the top of the page.
  const pressed = useRef(false)
  const target = countdown(plan, now ?? 0)
  const calendar = target && plan.calendars.find((c) => c.id === target.calendar)
  if (!target || !calendar || target.day === null) {
    if (!onConfigure) return null
    return (
      <section
        className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-line bg-surface p-3.5 md:px-5 print:hidden"
        aria-label={m.countdown_title()}
      >
        <p className="mr-auto text-[0.875rem] text-muted">
          {target && calendar ? m.countdown_no_deadline({ name: calendar.name }) : m.countdown_empty()}
        </p>
        <Button
          className="flex items-center gap-1.5"
          icon={<Pencil size={15} aria-hidden />}
          label={m.countdown_set()}
          onClick={onConfigure}
        />
      </section>
    )
  }
  // The course's colour is derived for the theme on the runway's box; everything inside reads it as var(--c).
  const color = 'var(--c)'
  const certs = plan.events.filter((e) => e.calendar === calendar.id && !e.allDay)

  const deadline = parseLocal(`${target.day}T00:00`)
  // A course with a deadline but no sessions yet runs from today.
  const starts = certs.length ? certs.map((e) => parseLocal(e.start)) : [Math.min(now ?? deadline, deadline)]
  const start = startOfDay(Math.min(...starts))
  const end = deadline + DAY
  const x = (t: number) => `${Math.max(0, Math.min(100, ((t - start) / (end - start)) * 100))}%`

  const groups: Group[] = []
  for (const e of certs) {
    // A calendar of two courses names each in its titles; otherwise the calendar is the one course.
    const cut = e.title.indexOf(' — ')
    const name = cut === -1 ? courseShort(calendar) : e.title.slice(0, cut)
    let g = groups.find((it) => it.name === name)
    if (!g) groups.push((g = { name, start: parseLocal(e.start), end: parseLocal(e.end), next: e, checkpoints: [] }))
    g.end = Math.max(g.end, parseLocal(e.end))
    if (opensBefore(e, g.next)) g.next = e
    if (isCheckpoint(e)) g.checkpoints.push(e)
  }
  const days = now === null ? null : Math.ceil((deadline - startOfDay(now)) / DAY)
  const unfinished = certs.filter((e) => isSession(e) && !e.done)
  const passed = days !== null && days < 0 && unfinished.length > 0
  // Sessions must end before the deadline day starts: one on that day is already late.
  const late = unfinished.filter((e) => parseLocal(e.end) > deadline).length
  const planGap = scheduleStatus(plan, now ?? deadline, calendar.id).planGap
  // The deadline's own day is no spare day: the hatching ends where that day starts (SC-deadline-day).
  const spare = planGap !== null && planGap > 0 ? planGap : 0
  const exam = target.exam ?? null
  const materialBy = exam ? parseLocal(`${exam.materialBy}T00:00`) : null
  // The hatching of spare days ends where the day the material must end before starts.
  const aim = materialBy ?? deadline
  const deadlineText = [
    exam ? m.exam_on({ date: fmtDay(deadline) }) : m.deadline_on({ date: fmtDay(deadline) }),
    ...(planGap === null || planGap < 0 ? [] : [spare ? m.timeline_spare({ days: spare }) : m.runway_no_spare()]),
  ].join(' · ')
  const today = now === null ? null : startOfDay(now)
  const ahead = today === null ? [] : deadlinesAhead(plan, today).filter((d) => d.calendar !== calendar.id)
  const daysText =
    days === null
      ? exam
        ? m.to_exam()
        : m.to_deadline()
      : days > 0
        ? exam
          ? m.days_to_exam({ count: days })
          : m.days_to_deadline({ count: days })
        : days === 0
          ? exam
            ? m.exam_today()
            : m.deadline_today()
          : exam
            ? m.exam_passed({ date: fmtDay(deadline) })
            : m.deadline_passed()
  // On a phone the line keeps one of the two lateness notes, so they share a row with the way to fix it; the card
  // shows both.
  const behind = (line: boolean) =>
    (passed || late > 0) && (
      <>
        {passed ? (
          <span>{m.runway_open_after({ count: unfinished.length })}</span>
        ) : (
          <>
            {planGap !== null && planGap < 0 && (
              <span className={line ? 'max-md:hidden' : undefined}>{m.runway_plan_late({ days: -planGap })}</span>
            )}
            <span>{m.runway_late({ count: late })}</span>
          </>
        )}
        {onReschedule && (
          <button
            type="button"
            className="hit font-semibold text-focus hover:underline"
            aria-label={m.reschedule_course({ name: calendar.name })}
            onClick={() => onReschedule(calendar.id)}
          >
            {m.reschedule()}
          </button>
        )}
      </>
    )
  const toggle = (
    <button
      type="button"
      className="grid size-8 flex-none place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-ink max-md:size-11"
      aria-expanded={open}
      aria-label={open ? m.runway_collapse() : m.runway_expand()}
      data-tip={open ? m.runway_collapse() : m.runway_expand()}
      ref={(button) => {
        if (!button || !pressed.current) return
        pressed.current = false
        button.focus()
      }}
      onClick={() => {
        pressed.current = true
        onToggle()
      }}
    >
      {open ? <ChevronUp size={18} aria-hidden /> : <ChevronDown size={18} aria-hidden />}
    </button>
  )

  if (!open) {
    return (
      <section
        className="@container rounded-2xl border border-line bg-surface py-1.5 pr-1.5 pl-3.5 md:pl-5 print:hidden"
        style={calendarColor(calendar.color)}
        aria-label={m.runway_label({ name: calendar.name })}
      >
        <div className="flex items-center gap-x-3">
          <b className="font-display text-[1.25rem] leading-none font-bold tracking-[-0.03em] tabular-nums">
            {days === null ? '–' : Math.max(0, days)}
          </b>
          <span className="text-[0.8125rem] whitespace-nowrap text-muted max-md:hidden">{daysText}</span>
          <span
            className="flex min-w-0 items-center gap-1.5 text-[0.8125rem] font-semibold max-md:flex-1 max-md:basis-0"
            data-tip={deadlineEvent(plan, calendar.id)?.title}
          >
            <span className="size-2 flex-none rounded-full" style={{ background: color }} aria-hidden />
            <span className="truncate">{calendar.name}</span>
          </span>
          {/* Its own item of the row, so when the line is narrow the name gives way and the day keeps its room. */}
          <span className="-ml-1.5 flex-none text-[0.8125rem] font-semibold whitespace-nowrap">
            · {exam ? m.exam_on({ date: fmtDay(deadline) }) : fmtDay(deadline)}
          </span>
          {exam && materialBy !== null && (
            <span className="flex-none text-[0.8125rem] whitespace-nowrap text-muted max-lg:hidden">
              · {m.exam_material_by({ date: fmtDay(materialBy) })}
            </span>
          )}
          {/* Beside the page title the line can be narrow: the bar steps aside before the words do. */}
          <div className="relative mx-2 hidden h-1.5 min-w-[120px] flex-1 md:@min-[34rem]:block">
            <div className="absolute inset-0 overflow-hidden rounded bg-line-soft">
              {groups.map((g, i) => (
                <div
                  key={g.name}
                  className="absolute inset-y-0"
                  style={{
                    left: x(startOfDay(g.start)),
                    width: `calc(${x(startOfDay(g.end) + DAY)} - ${x(startOfDay(g.start))})`,
                    background: `color-mix(in srgb, ${color} ${i ? 45 : 85}%, var(--surface))`,
                  }}
                />
              ))}
            </div>
            {groups.flatMap((g, i) =>
              g.checkpoints.map((point, j) => (
                <button
                  key={point.uid}
                  type="button"
                  // A 24px target around an 8px dot.
                  className="absolute top-1/2 -mt-3 -ml-3 grid size-6 place-items-center"
                  style={{
                    left: x(parseLocal(point.start) + 12 * HOUR),
                    color: i ? `color-mix(in srgb, ${color} 60%, var(--ink))` : color,
                  }}
                  data-kind={point.kind}
                  data-tip={markName(g.checkpoints, j)}
                  aria-label={markName(g.checkpoints, j)}
                  onClick={() => onSelect(point)}
                >
                  <i
                    className={`size-2 border-2 border-current ${dotShape(point)} ${isDone(point) ? 'bg-current' : 'bg-surface'}`}
                  />
                </button>
              )),
            )}
            {now !== null && now >= start && now < end && (
              <i className="absolute -inset-y-1 -ml-px w-0.5 bg-ink" style={{ left: x(now) }} data-tip={m.today()} />
            )}
          </div>
          <span className="ml-auto flex flex-none items-center gap-1">
            <Hint title={m.help_runway_title()} text={m.help_runway()} />
            {toggle}
          </span>
        </div>
        {/* Beside the page title the first row has no room left for them (RWY-late-below). */}
        {behind(true) && (
          <p
            data-red="late"
            className="flex flex-wrap items-baseline gap-x-3 pb-1.5 text-[0.8125rem] whitespace-nowrap text-today-ink"
          >
            {behind(true)}
          </p>
        )}
      </section>
    )
  }

  return (
    <section
      className="relative grid grid-cols-[minmax(0,1fr)] items-center gap-x-7 gap-y-2 rounded-2xl border border-line bg-surface p-3.5 md:grid-cols-[fit-content(40%)_minmax(0,1fr)] md:px-5 md:pt-[18px] md:pb-4 print:hidden"
      style={calendarColor(calendar.color)}
      aria-label={m.runway_label({ name: calendar.name })}
    >
      <span className="absolute top-2 right-2 flex items-center gap-1">
        <Hint title={m.help_runway_title()} text={m.help_runway()} />
        {toggle}
      </span>
      <div className="flex min-w-[150px] flex-col gap-2 md:gap-2.5">
        <div className="flex items-baseline gap-2.5 md:flex-col md:items-stretch md:gap-0">
          <b className="font-display text-[2.5rem] leading-none font-bold tracking-[-0.03em] tabular-nums md:text-[3.375rem]">
            {days === null ? '–' : Math.max(0, days)}
          </b>
          <span className="mt-1.5 text-[0.8125rem] text-muted">{daysText}</span>
        </div>
        {/* Whose deadline the days count to, and its day: the number means nothing without them. */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 md:flex-col md:items-start">
          <span
            className="flex max-w-full items-center gap-1.5 text-[0.8125rem] font-semibold"
            data-tip={deadlineEvent(plan, calendar.id)?.title}
          >
            <span className="size-2 flex-none rounded-full" style={{ background: color }} aria-hidden />
            <span className="truncate">{calendar.name}</span>
            <span className="-ml-0.5 flex-none">
              · {exam ? m.exam_on({ date: fmtDay(deadline) }) : fmtDay(deadline)}
            </span>
          </span>
          {exam && materialBy !== null && (
            <p className="text-[0.8125rem] text-muted">
              {m.exam_line({ name: calendar.name, date: fmtDay(deadline), material: fmtDay(materialBy) })}
            </p>
          )}
          {onConfigure && (
            <Button
              className="flex items-center gap-1.5 py-1! text-[0.8125rem]"
              icon={<Pencil size={14} aria-hidden />}
              label={m.countdown_edit()}
              data-tip={m.countdown_edit_hint()}
              onClick={onConfigure}
            />
          )}
        </div>
        {behind(false) && (
          <p data-red="late" className="flex flex-wrap items-baseline gap-x-3 text-[0.8125rem] text-today-ink">
            {behind(false)}
          </p>
        )}
      </div>
      <div className="relative h-[104px]">
        <div className="absolute inset-x-0 top-10 h-3 overflow-hidden rounded-md bg-line-soft">
          {groups.map((g, i) => (
            <div
              key={g.name}
              className="absolute inset-y-0"
              style={{
                left: x(startOfDay(g.start)),
                width: `calc(${x(startOfDay(g.end) + DAY)} - ${x(startOfDay(g.start))})`,
                background: `color-mix(in srgb, ${color} ${i ? 45 : 85}%, var(--surface))`,
              }}
            />
          ))}
          {spare > 0 && (
            <div
              data-spare
              className="absolute inset-y-0 bg-[repeating-linear-gradient(135deg,transparent_0_5px,var(--line)_5px_7px)]"
              style={{
                left: x(aim - spare * DAY),
                width: `calc(${x(aim)} - ${x(aim - spare * DAY)})`,
              }}
            />
          )}
          {materialBy !== null && (
            <i
              data-material-by
              aria-hidden
              className="absolute inset-y-0 -ml-px w-0.5 bg-ink/70"
              style={{ left: x(materialBy) }}
            />
          )}
        </div>
        {groups.map((g, i) => (
          <div key={g.name}>
            <SegmentLabel at={x(startOfDay(g.start))}>
              <button
                type="button"
                className="pointer-events-auto max-w-full truncate rounded-sm text-left hover:underline"
                // The name is what it shows; where it leads is said after it (ARIA 1.3, as a picked event says it is picked).
                {...{ 'aria-description': stageName(g.next) }}
                data-tip={stageName(g.next)}
                onClick={() => onSelect(g.next)}
              >
                {g.name}
                <small className={SEGMENT_DATES}>
                  {fmtShort(g.start)} – {fmtShort(g.end)}
                </small>
              </button>
            </SegmentLabel>
            {g.checkpoints.map((point, j) => {
              const done = isDone(point)
              // A diamond is a turned square: what it holds turns back.
              const upright = point.kind === 'exam' ? '-rotate-45' : ''
              return (
                <button
                  key={point.uid}
                  type="button"
                  className={`absolute top-[35px] -ml-[11px] grid size-[22px] place-items-center border-[3px] border-current text-[0.75rem] leading-none font-bold ${markShape(point)} ${done ? (point.kind === 'exam' ? DIAMOND_TICK : TICK) : 'bg-surface'}`}
                  style={{
                    left: x(parseLocal(point.start) + 12 * HOUR),
                    color: i ? `color-mix(in srgb, ${color} 60%, var(--ink))` : color,
                  }}
                  data-kind={point.kind}
                  data-tip={markName(g.checkpoints, j)}
                  aria-label={markName(g.checkpoints, j)}
                  onClick={() => onSelect(point)}
                >
                  {done ? '' : <span className={upright}>{numberOf(g.checkpoints, j)}</span>}
                </button>
              )
            })}
          </div>
        ))}
        {now !== null && now >= start && now < end && (
          <div
            className="pointer-events-none absolute top-7 bottom-[42px] -ml-px w-0.5 bg-ink"
            style={{ left: x(now) }}
          >
            <span className="absolute -bottom-5 left-1/2 -translate-x-1/2 text-[0.75rem] font-semibold whitespace-nowrap text-ink">
              {m.today()}
            </span>
          </div>
        )}
        {/* The dates take a row of their own under «сегодня», so the two never meet (RWY-today-clear). */}
        <div className="pointer-events-none absolute inset-x-0 top-[86px] flex justify-between gap-x-3 text-[0.75rem] whitespace-nowrap text-muted">
          <span>{fmtDay(start)}</span>
          <span>{deadlineText}</span>
        </div>
      </div>
      {today !== null && ahead.length > 0 && (
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-t border-line-soft pt-2.5 text-[0.78125rem] md:col-span-2">
          <h3 className="font-semibold text-muted">{m.runway_ahead()}</h3>
          <ul className="flex min-w-0 flex-wrap gap-x-4 gap-y-1">
            {ahead.map(({ calendar: id, day }) => {
              const other = plan.calendars.find((c) => c.id === id)
              const at = parseLocal(`${day}T00:00`)
              const left = Math.round((at - today) / DAY)
              return (
                <li key={id} className="flex min-w-0" style={calendarColor(other?.color)}>
                  {onFollow ? (
                    <button
                      type="button"
                      className="flex min-w-0 items-center gap-1.5 rounded-sm text-left hover:underline"
                      {...{ 'aria-description': m.runway_follow({ name: other?.name ?? id }) }}
                      data-tip={m.runway_follow({ name: other?.name ?? id })}
                      onClick={() => onFollow(id)}
                    >
                      {deadlineAhead(other?.name, at, left)}
                    </button>
                  ) : (
                    <span className="flex min-w-0 items-center gap-1.5" data-tip={other?.name}>
                      {deadlineAhead(other?.name, at, left)}
                    </span>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </section>
  )
}
