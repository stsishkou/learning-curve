import { fmtDay } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { hiddenCalendarIds, hm, toMinsk, type HistoryView, type Plan } from '@lc/plan-domain'
import { calendarLanes, lanesRange } from '@lc/plan-domain/insights'
import { Button } from '@lc/ui'
import { useEffect, useMemo, useRef, useState } from 'react'

import { describeWhole } from '../../../features/history'
import { TimelineChart } from '../../../widgets/timeline-lanes'
import { usePlanAt } from '../model/use-plan-at'

interface Props {
  /** The plan as it is now: the replay ends on it, and leaving it shows it again */
  present: Plan
  history: HistoryView
  /** The plan at a point of the history, 0 before the first step; reads only. Rejects with the reason */
  planAt: (point: number) => Promise<Plan>
  /** Minsk wall-clock ms; null before the clock is known */
  now: number | null
  onClose: () => void
}

/** Pause between two steps of a play */
const STEP_MS = 1100

// A play moves by itself, which a person who asked their device for less motion has not asked for.
const prefersLessMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * The history's applied steps as a scrubber over the timeline: at each point the courses stand as they stood then. It
 * only reads: no step is undone or redone by looking, and closing it leaves the plan as it is (HIS-replay-reads).
 */
export function ReplayPanel(props: Props) {
  if (props.history.cursor >= 2) return <Scrubber {...props} />
  return (
    <section className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface p-4">
      <p className="mr-auto text-[0.875rem] text-muted" role="status">
        {m.replay_short()}
      </p>
      <Button primary onClick={props.onClose}>
        {m.replay_back()}
      </Button>
    </section>
  )
}

function Scrubber({ present, history, planAt, now, onClose }: Props) {
  const last = history.cursor
  const [point, setPoint] = useState(last)
  const [playing, setPlaying] = useState(false)
  const [reduced] = useState(prefersLessMotion)
  const slider = useRef<HTMLInputElement>(null)
  const shown = usePlanAt(planAt, point, last)
  const ready = shown.at === point

  useEffect(() => slider.current?.focus(), [])

  useEffect(() => {
    if (!playing || !ready) return undefined
    if (point >= last) {
      setPlaying(false)
      return undefined
    }
    const timer = setTimeout(() => setPoint(point + 1), STEP_MS)
    return () => clearTimeout(timer)
  }, [playing, ready, point, last])

  const plan = shown.plan ?? present
  const lanes = useMemo(() => calendarLanes(plan, now, hiddenCalendarIds(plan)), [plan, now])
  const presentLanes = useMemo(() => calendarLanes(present, now, hiddenCalendarIds(present)), [present, now])
  const range = useMemo(() => lanesRange([...presentLanes, ...lanes], now), [presentLanes, lanes, now])

  const step = point === 0 ? undefined : history.steps[point - 1]
  const when = step ? toMinsk(Date.parse(step.at)) : null
  const said = step
    ? [
        when === null ? '' : `${fmtDay(when)} ${hm(when)}`,
        step.name,
        describeWhole(step),
        point === last ? m.history_here() : undefined,
      ]
        .filter((part) => part)
        .join(' · ')
    : m.history_start()

  function play() {
    if (playing) setPlaying(false)
    else {
      if (point >= last) setPoint(0)
      setPlaying(true)
    }
  }

  return (
    <section className="grid gap-3 rounded-2xl border border-line bg-surface p-4" aria-label={m.replay_title()}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto font-display text-[1rem] font-semibold">{m.replay_title()}</h2>
        {!reduced && <Button onClick={play}>{playing ? m.replay_pause() : m.replay_play()}</Button>}
        <Button primary onClick={onClose}>
          {m.replay_back()}
        </Button>
      </div>
      <input
        ref={slider}
        type="range"
        className="w-full"
        min={0}
        max={last}
        step={1}
        value={point}
        aria-label={m.replay_slider()}
        aria-valuetext={said}
        onChange={(e) => {
          setPlaying(false)
          setPoint(Number(e.currentTarget.value))
        }}
      />
      <p className="text-[0.84375rem]" role="status" aria-busy={!ready}>
        <span className="text-muted tabular-nums">{m.replay_point({ point, count: last })} · </span>
        {said}
        {shown.error && !ready && <span className="text-today-ink"> · {m.replay_failed({ reason: shown.error })}</span>}
      </p>
      <p className="text-[0.78125rem] text-muted">{m.replay_readonly()}</p>
      {range && <TimelineChart lanes={lanes} range={range} now={now} />}
    </section>
  )
}
