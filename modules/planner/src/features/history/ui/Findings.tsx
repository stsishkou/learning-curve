import { fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { HOUR, hm, LATE_HOUR, toMinsk, type Finding, type HistoryView } from '@lc/plan-domain'
import { Button, ChevronDown, ChevronRight } from '@lc/ui'
import { useState } from 'react'

import { HistoryStepRow } from './HistoryStepRow'

interface Props {
  history: HistoryView
  /** `historyFindings` of the history, at least one */
  findings: readonly Finding[]
  /** Calendar id → its name */
  calendarNames: ReadonlyMap<string, string>
  /** Opens the study time; absent where the plan cannot be changed */
  onOpenStudyTime?: (() => void) | undefined
  /** Opens Reschedule for the calendar; absent where the plan cannot be changed */
  onReschedule?: ((calendar: string) => void) | undefined
}

function sentence(finding: Finding, calendarNames: ReadonlyMap<string, string>): string {
  switch (finding.type) {
    case 'slot':
      return m.history_finding_slot({
        count: finding.moved,
        day: m.history_finding_weekday({ weekday: finding.weekday }),
        part: m.history_finding_part({ part: finding.part }),
      })
    case 'longer':
      return m.history_finding_longer({
        count: finding.times,
        name: calendarNames.get(finding.calendar) ?? finding.calendar,
      })
    case 'late-detours':
      return m.history_finding_late({
        count: finding.detours,
        changes: m.history_changes({ count: finding.changes }),
        time: hm(LATE_HOUR * HOUR),
      })
    default:
      return finding satisfies never
  }
}

/**
 * What the steps say, folded to one line until opened: a card per finding with its steps and, where the plan can be
 * changed for it, one button to the place that changes it. A finding itself changes nothing.
 */
export function Findings({ history, findings, calendarNames, onOpenStudyTime, onReschedule }: Props) {
  const [open, setOpen] = useState(false)
  const action = (finding: Finding) => {
    if (finding.type === 'slot' && onOpenStudyTime) {
      return { label: m.history_finding_study_time(), run: onOpenStudyTime }
    }
    if (finding.type === 'longer' && onReschedule) {
      return { label: m.history_finding_reschedule(), run: () => onReschedule(finding.calendar) }
    }
    return undefined
  }
  return (
    <section className="mb-2 rounded-xl border border-line" data-findings>
      <h3>
        <button
          type="button"
          className="grid w-full grid-cols-[22px_minmax(0,1fr)_auto] items-baseline gap-x-2.5 rounded-xl px-3 py-2 text-left hover:bg-surface-2"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <span aria-hidden className="grid place-items-center self-center text-muted">
            {open ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
          </span>
          <span className="min-w-0 text-[0.875rem] font-semibold">{m.history_findings()}</span>
          <span className="text-[0.78125rem] font-normal text-focus tabular-nums">
            {m.history_findings_count({ count: findings.length })}
          </span>
        </button>
      </h3>
      {open && (
        <ul className="grid gap-2 px-1.5 pb-1.5 md:px-2 md:pb-2">
          {findings.map((finding) => (
            <FindingCard
              key={`${finding.type} ${finding.steps.join(' ')}`}
              history={history}
              finding={finding}
              text={sentence(finding, calendarNames)}
              action={action(finding)}
            />
          ))}
        </ul>
      )}
    </section>
  )
}

interface CardProps {
  history: HistoryView
  finding: Finding
  text: string
  action: { label: string; run: () => void } | undefined
}

function FindingCard({ history, finding, text, action }: CardProps) {
  const [shown, setShown] = useState(false)
  const { steps, detours } = history
  return (
    <li
      className="rounded-lg bg-[color-mix(in_srgb,var(--focus)_6%,var(--surface))] px-2.5 py-2.5 md:px-3"
      data-finding={finding.type}
    >
      <p className="text-[0.875rem] font-medium">{text}</p>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-2">
        <button
          type="button"
          className="-ml-1 inline-flex items-center gap-1 rounded-md px-1 text-[0.8125rem] text-focus hover:underline max-md:min-h-11"
          aria-expanded={shown}
          onClick={() => setShown(!shown)}
        >
          {shown ? <ChevronDown size={14} aria-hidden /> : <ChevronRight size={14} aria-hidden />}
          {shown ? m.history_finding_hide() : m.history_finding_show({ count: finding.steps.length })}
        </button>
        {action && (
          <Button
            className="ml-auto px-2.5! py-1! text-[0.8125rem] max-md:order-first max-md:min-h-11 max-md:flex-1"
            onClick={action.run}
          >
            {action.label}
          </Button>
        )}
      </div>
      {shown && (
        <ol className="-mx-2 mt-1 grid grid-cols-[minmax(0,1fr)]">
          {finding.steps.map((i) => {
            const step = steps[i]
            if (!step) return null
            const at = toMinsk(Date.parse(step.at))
            return (
              <HistoryStepRow
                key={i}
                step={step}
                index={i}
                state={undefined}
                picked={false}
                time={`${fmtShort(at)} ${hm(at)}`}
                detour={detours.some(([first]) => first === i)}
                bracketed={false}
                tidying={false}
              />
            )
          })}
        </ol>
      )}
    </li>
  )
}
