import { fmtDay, fmtHours } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { diffPlans, hiddenCalendarIds, parseLocal, type Plan } from '@lc/plan-domain'
import {
  calendarLanes,
  compareLanes,
  lanesRange,
  movedSessions,
  WHAT_IF_LEVERS_MOST,
  type WhatIfLever,
  type WhatIfRow,
} from '@lc/plan-domain/insights'
import { Button, FIELD, INPUT, Segmented } from '@lc/ui'
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'

import { DateField } from '../../../shared/ui'
import { TimelineChart } from '../../../widgets/timeline-lanes'
import {
  leftText,
  leversText,
  leverText,
  newLever,
  openCourses,
  scenarioName,
  shiftText,
  standingText,
  type WhatIfExplored,
  type WhatIfSource,
} from '../model/what-if'
import { WhatIfCompare } from './WhatIfCompare'

interface Props {
  plan: Plan
  /** Minsk wall-clock ms; null before the clock is known */
  now: number | null
  source: WhatIfSource
  /** The levers it opens with; after that it holds them and reports each change */
  initial: WhatIfLever[]
  onLevers: (levers: WhatIfLever[]) => void
  /** Levers to put by as the first option before that, when a link asks for the two side by side (WIF-compare) */
  against?: WhatIfLever | undefined
  /** Works the levers out once on opening: they came from a link that already says what to look at */
  autoShow: boolean
  /** Called once the scenario is stored, with how many changes the one step holds */
  onKept: (changes: number) => void
  onLeave: () => void
}

/** Levers worked out, with their key to tell whether they were edited since */
interface Answer {
  key: string
  levers: WhatIfLever[]
  explored: WhatIfExplored
}

const KINDS: WhatIfLever['kind'][] = ['hours', 'off', 'lighter', 'queue', 'aside', 'deadline']
/** What says the same thing twice when stacked twice */
const ONCE: ReadonlySet<WhatIfLever['kind']> = new Set(['hours', 'queue'])
const SHARES = [0.25, 0.5, 0.75]
const NONE: ReadonlySet<string> = new Set()

const reasonOf = (err: unknown) => (err instanceof Error ? err.message : String(err))
const dayText = (value: string) => fmtDay(parseLocal(`${value}T00:00`))

const kindName = (kind: WhatIfLever['kind']): string => {
  switch (kind) {
    case 'hours':
      return m.whatif_kind_hours()
    case 'off':
      return m.whatif_kind_off()
    case 'lighter':
      return m.whatif_kind_lighter()
    case 'aside':
      return m.whatif_kind_aside()
    case 'deadline':
      return m.whatif_kind_deadline()
    case 'queue':
      return m.whatif_kind_queue()
    default:
      return kind satisfies never
  }
}

/**
 * What if: a few levers stacked on the plan, worked out on a press of Show and read as every course's finish now and
 * then, with the timeline drawing either. Nothing is stored until Keep, which stores the whole as one step (WIF-keep);
 * Leave stores nothing (WIF-leave).
 */
export function WhatIfPanel({ plan, now, source, initial, against, onLevers, autoShow, onKept, onLeave }: Props) {
  const quiet = plan.meta.quiet === true
  const courses = useMemo(() => openCourses(plan, now), [plan, now])
  const [items, setItems] = useState(() => initial.map((lever) => ({ id: crypto.randomUUID(), lever })))
  const levers = useMemo(() => items.map((item) => item.lever), [items])
  const [answer, setAnswer] = useState<Answer | null>(null)
  // The option put by to compare with, with the plan it was worked out on
  const [putBy, setPutBy] = useState<Answer | null>(null)
  const [working, setWorking] = useState(false)
  const [error, setError] = useState('')
  const [view, setView] = useState<'now' | 'then'>('now')
  const key = JSON.stringify(levers)
  const old = answer !== null && answer.key !== key
  const compared = putBy !== null && answer !== null && putBy.key !== answer.key ? putBy : null
  const explored = answer?.explored

  async function show() {
    if (working || levers.length === 0) return
    const asked = key
    setWorking(true)
    setError('')
    try {
      const result = await source.explore(levers)
      // A plan written in between would set two options worked out on different plans side by side.
      if (putBy && putBy.explored.over !== result.over) {
        setPutBy({ ...putBy, explored: await source.explore(putBy.levers) })
      }
      setAnswer({ key: asked, levers, explored: result })
      setView('then')
    } catch (err) {
      setError(m.whatif_failed({ reason: reasonOf(err) }))
    } finally {
      setWorking(false)
    }
  }

  async function keep() {
    if (!explored || old || working) return
    setWorking(true)
    setError('')
    try {
      await source.keep(levers, scenarioName(levers, plan), explored.over)
      onKept(explored.changes.length)
    } catch (err) {
      setError(m.save_failed({ reason: reasonOf(err) }))
      setWorking(false)
    }
  }

  const first = useRef(true)
  const showBoth = async (other: WhatIfLever) => {
    setWorking(true)
    try {
      const one = [other]
      setPutBy({ key: JSON.stringify(one), levers: one, explored: await source.explore(one) })
      setAnswer({ key, levers, explored: await source.explore(levers) })
      setView('then')
    } catch (err) {
      setError(m.whatif_failed({ reason: reasonOf(err) }))
    } finally {
      setWorking(false)
    }
  }
  const showOnce = useEffectEvent(() => void (against ? showBoth(against) : show()))
  useEffect(() => {
    if (!first.current) return
    first.current = false
    if (autoShow) showOnce()
  }, [autoShow])

  function swap() {
    if (!putBy || !answer || old) return
    setPutBy(answer)
    setAnswer(putBy)
    update(putBy.levers.map((lever) => ({ id: crypto.randomUUID(), lever })))
  }

  function update(next: typeof items) {
    setItems(next)
    onLevers(next.map((item) => item.lever))
  }

  const lanesNow = useMemo(() => calendarLanes(plan, now, hiddenCalendarIds(plan)), [plan, now])
  const after = explored?.after
  const lanesThen = useMemo(
    () => (after ? calendarLanes(after, now, hiddenCalendarIds(after)) : lanesNow),
    [after, now, lanesNow],
  )
  const moved = useMemo(() => (after ? movedSessions(diffPlans(plan, after)) : NONE), [plan, after])
  const changes = useMemo(() => compareLanes(lanesNow, lanesThen, moved), [lanesNow, lanesThen, moved])
  const range = useMemo(() => lanesRange([...lanesNow, ...lanesThen], now), [lanesNow, lanesThen, now])
  const then = view === 'then' && after !== undefined

  return (
    <section className="grid gap-4 rounded-2xl border border-line bg-surface p-4" aria-label={m.whatif_title()}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto font-display text-[1rem] font-semibold">{m.whatif_title()}</h2>
        <Button onClick={onLeave}>{m.whatif_leave()}</Button>
        <Button
          primary
          disabled={!explored || old || working || explored.changes.length === 0}
          onClick={() => void keep()}
        >
          {m.whatif_keep()}
        </Button>
      </div>
      <p className="text-[0.8125rem] text-muted">{m.whatif_intro()}</p>

      {putBy && (
        <div
          role="group"
          aria-label={m.whatif_variant_first()}
          className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-line px-3 py-2 text-[0.875rem]"
        >
          <p className="mr-auto">
            <span className="font-medium">{m.whatif_variant_first()}:</span> {leversText(putBy.levers, plan)}
          </p>
          {compared && (
            <Button disabled={old || working} onClick={swap}>
              {m.whatif_compare_swap()}
            </Button>
          )}
          <Button onClick={() => setPutBy(null)}>{m.whatif_compare_drop()}</Button>
          <p className="basis-full text-[0.8125rem] text-muted">
            {compared ? m.whatif_compare_which() : m.whatif_compare_about()}
          </p>
        </div>
      )}

      <ul className="grid gap-2" aria-label={m.whatif_levers()}>
        {items.map(({ id, lever }) => (
          <li
            key={id}
            className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-line bg-surface-2 px-3 py-2 text-[0.875rem]"
          >
            <span className="min-w-28 font-medium">{kindName(lever.kind)}</span>
            <LeverFields
              lever={lever}
              courses={courses}
              budget={plan.meta.weeklyBudgetHours}
              onChange={(next) => update(items.map((item) => (item.id === id ? { id, lever: next } : item)))}
            />
            <Button
              className="ml-auto"
              aria-label={m.whatif_remove({ change: leverText(lever, plan) })}
              onClick={() => update(items.filter((item) => item.id !== id))}
            >
              ×
            </Button>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-[0.8125rem] text-muted">
          {m.whatif_add()}
          <select
            className={`${INPUT} w-auto`}
            value=""
            disabled={levers.length >= WHAT_IF_LEVERS_MOST || now === null}
            onChange={(e) => {
              const kind = KINDS.find((k) => k === e.currentTarget.value)
              if (kind && now !== null)
                update([...items, { id: crypto.randomUUID(), lever: newLever(kind, plan, now) }])
            }}
          >
            <option value="">{m.whatif_add_pick()}</option>
            {KINDS.map((kind) => (
              <option key={kind} value={kind} disabled={ONCE.has(kind) && levers.some((l) => l.kind === kind)}>
                {kindName(kind)}
              </option>
            ))}
          </select>
        </label>
        <Button primary disabled={working || levers.length === 0} onClick={() => void show()}>
          {working ? m.whatif_working() : m.whatif_show()}
        </Button>
        {answer && !old && !putBy && (
          <Button disabled={working} onClick={() => setPutBy(answer)}>
            {m.whatif_compare()}
          </Button>
        )}
      </div>

      <div role="status" className="grid gap-1 text-[0.8125rem]">
        {old && <p className="text-muted">{m.whatif_old()}</p>}
        {error !== '' && (
          <p className="text-today-ink" role="alert">
            {error}
          </p>
        )}
        {explored?.left.map((left) => (
          <p key={left.index} className="text-muted">
            {leftText(left, levers, plan)}
          </p>
        ))}
      </div>

      {explored && (
        <div className={`grid gap-3 ${old ? 'opacity-60' : ''}`} aria-busy={working}>
          {compared ? (
            <WhatIfCompare
              quiet={quiet}
              variants={[
                { name: leversText(compared.levers, plan), report: compared.explored.report },
                { name: leversText(answer.levers, plan), report: explored.report },
              ]}
            />
          ) : (
            <>
              <Results rows={explored.report.rows} chances={explored.report.chances} quiet={quiet} />
              <p className="text-[0.8125rem] text-muted">{m.whatif_moved({ count: explored.report.moved })}</p>
            </>
          )}
          {!quiet && !explored.report.chances && explored.report.rows.length > 0 && (
            <p className="text-[0.8125rem] text-muted">{m.whatif_thin()}</p>
          )}
        </div>
      )}

      {explored && (
        <Segmented
          label={m.whatif_flip()}
          value={view}
          options={[
            { value: 'now', label: m.whatif_flip_now() },
            { value: 'then', label: m.whatif_flip_then() },
          ]}
          onChange={setView}
        />
      )}
      {range && (
        <TimelineChart
          lanes={then ? lanesThen : lanesNow}
          range={range}
          now={now}
          {...(then ? { changes, moved } : {})}
        />
      )}
    </section>
  )
}

function date(label: string, value: string, set: (next: string) => void) {
  return (
    <span className="flex items-center gap-1.5">
      <span className="text-muted">{label}</span>
      <DateField aria-label={label} value={value} onChange={(next) => next && set(next)} />
    </span>
  )
}

function LeverFields(props: {
  lever: WhatIfLever
  courses: { id: string; name: string }[]
  /** The week's hours as the plan has them now, which an hours lever is read against */
  budget: number
  onChange: (lever: WhatIfLever) => void
}) {
  const { lever, courses, budget, onChange } = props
  const course = (value: string, set: (next: string) => void) => (
    <label className={`${FIELD} flex items-center gap-2`}>
      <span className="sr-only">{m.whatif_course()}</span>
      <select className={`${INPUT} w-auto`} value={value} onChange={(e) => set(e.currentTarget.value)}>
        {courses.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
    </label>
  )
  switch (lever.kind) {
    case 'hours':
      return (
        <>
          <HoursField value={lever.perWeek} onChange={(perWeek) => onChange({ ...lever, perWeek })} />
          <span className="text-muted">{m.whatif_hours_now({ hours: fmtHours(budget) })}</span>
          {date(m.whatif_from(), lever.from ?? '', (from) => onChange({ ...lever, from }))}
        </>
      )
    case 'off':
      return (
        <>
          {date(m.whatif_from(), lever.from, (from) =>
            onChange({ ...lever, from, to: from > lever.to ? from : lever.to }),
          )}
          {date(m.whatif_to(), lever.to, (to) => onChange({ ...lever, to: to < lever.from ? lever.from : to }))}
        </>
      )
    case 'lighter':
      return (
        <>
          <label className="flex items-center gap-1.5">
            <span className="text-muted">{m.whatif_share()}</span>
            <select
              className={`${INPUT} w-auto`}
              value={String(lever.share)}
              onChange={(e) => onChange({ ...lever, share: Number(e.currentTarget.value) })}
            >
              {SHARES.map((share) => (
                <option key={share} value={String(share)}>
                  {m.whatif_share_option({ percent: Math.round(share * 100) })}
                </option>
              ))}
            </select>
          </label>
          {date(m.whatif_from(), lever.from, (from) =>
            onChange({ ...lever, from, to: from > lever.to ? from : lever.to }),
          )}
          {date(m.whatif_to(), lever.to, (to) => onChange({ ...lever, to: to < lever.from ? lever.from : to }))}
        </>
      )
    case 'aside':
      return course(lever.calendar, (calendar) => onChange({ ...lever, calendar }))
    case 'deadline':
      return (
        <>
          {course(lever.calendar, (calendar) => onChange({ ...lever, calendar }))}
          {date(m.whatif_to(), lever.day, (day) => onChange({ ...lever, day }))}
        </>
      )
    case 'queue':
      return <span className="text-muted">{m.whatif_queue_about()}</span>
    default:
      return lever satisfies never
  }
}

const validHours = (text: string) => {
  const hours = Number(text)
  return text.trim() !== '' && hours >= 0.5 && hours <= 80 && hours % 0.5 === 0 ? hours : null
}

/** Hours a week typed as text, handed up only while they read as a valid number of halves. */
function HoursField({ value, onChange }: { value: number; onChange: (hours: number) => void }) {
  const [text, setText] = useState(String(value))
  return (
    <label className="flex items-center gap-1.5">
      <span className="sr-only">{m.whatif_hours()}</span>
      <input
        className={`${INPUT} w-20`}
        type="number"
        inputMode="decimal"
        min={0.5}
        max={80}
        step={0.5}
        value={text}
        aria-invalid={validHours(text) === null}
        onChange={(e) => {
          setText(e.currentTarget.value)
          const hours = validHours(e.currentTarget.value)
          if (hours !== null) onChange(hours)
        }}
      />
    </label>
  )
}

const percent = (value: number | null) => (value === null ? '–' : m.whatif_percent({ percent: value }))

function Results({ rows, chances, quiet }: { rows: WhatIfRow[]; chances: boolean; quiet: boolean }) {
  if (rows.length === 0) return <p className="text-[0.875rem] text-muted">{m.whatif_none()}</p>
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[34rem] border-collapse text-left text-[0.8125rem] tabular-nums">
        <caption className="sr-only">{m.whatif_table()}</caption>
        <thead className="text-muted">
          <tr>
            <th scope="col" className="py-1 pr-3 font-medium">
              {m.whatif_col_course()}
            </th>
            <th scope="col" className="py-1 pr-3 font-medium">
              {m.whatif_col_now()}
            </th>
            <th scope="col" className="py-1 pr-3 font-medium">
              {m.whatif_col_then()}
            </th>
            <th scope="col" className="py-1 pr-3 font-medium">
              {m.whatif_col_shift()}
            </th>
            {!quiet && (
              <th scope="col" className="py-1 pr-3 font-medium">
                {m.whatif_col_date()}
              </th>
            )}
            {!quiet && chances && (
              <th scope="col" className="py-1 font-medium">
                {m.whatif_col_chance()}
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.calendar} className="border-t border-line align-top" data-whatif-course={row.calendar}>
              <th scope="row" className="py-1.5 pr-3 font-medium">
                {row.name}
              </th>
              <td className="py-1.5 pr-3">{row.now.finish ? dayText(row.now.finish) : '–'}</td>
              <td className="py-1.5 pr-3">
                {row.aside ? m.whatif_aside_row() : row.after.finish ? dayText(row.after.finish) : '–'}
              </td>
              <td className="py-1.5 pr-3">{row.days === null ? '–' : shiftText(row.days)}</td>
              {!quiet && (
                <td className="py-1.5 pr-3">
                  <DateCell row={row} />
                </td>
              )}
              {!quiet && chances && (
                <td className="py-1.5">
                  {percent(row.now.percent)} → {percent(row.after.percent)}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Against its date, now and then; the date too when the change moved it. */
function DateCell({ row }: { row: WhatIfRow }) {
  const was = standingText(row.now)
  const will = row.aside ? null : standingText(row.after)
  if (was === null && will === null && !row.deadlineMoved) return <>–</>
  return (
    <>
      {was ?? '–'} → {will ?? '–'}
      {row.deadlineMoved && row.after.target && (
        <span className="block text-muted">{m.whatif_date_moved({ date: dayText(row.after.target) })}</span>
      )}
    </>
  )
}
