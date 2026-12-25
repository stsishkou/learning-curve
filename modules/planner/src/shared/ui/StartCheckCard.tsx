import { fmtDay, fmtHours } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { parseLocal } from '@lc/plan-domain'
import type { StartCheck, WhatIfLever } from '@lc/plan-domain/insights'
import { Button } from '@lc/ui'

interface Props {
  check: StartCheck
  /** Opens What if with the way out worked out; nothing is stored by it */
  onLook: (lever: WhatIfLever, against?: WhatIfLever) => void
  onKeep: () => void
}

/** Courses about to start that ask for more than the last weeks held, and the ways out to look at (WIF-start-check). */
export function StartCheckCard({ check, onLook, onKeep }: Props) {
  const { courses, from, asks, least, most, weeks, levers } = check
  const [one, two] = levers
  const did = least === most ? fmtHours(most) : `${fmtHours(least)}–${fmtHours(most)}`
  return (
    <section
      aria-labelledby="start-check-title"
      data-start-check
      className="mb-3 rounded-xl border border-line bg-surface px-3.5 py-3 text-[0.84375rem]"
    >
      <h2 id="start-check-title" className="text-[0.90625rem] font-semibold">
        {m.start_check_title({ date: fmtDay(parseLocal(`${from}T00:00`)) })}
      </h2>
      <p className="mt-1">{courses.map((c) => c.name).join(', ')}</p>
      <p className="mt-1 text-muted">{m.start_check_body({ asks: fmtHours(asks), weeks, did })}</p>
      <ul className="mt-2.5 grid gap-2">
        {levers.map((lever) => (
          <li key={lever.kind} className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Button className="hit" onClick={() => onLook(lever)}>
              {lever.kind === 'hours' ? m.start_check_hours({ hours: fmtHours(lever.perWeek) }) : m.start_check_queue()}
            </Button>
            <span className="text-muted">
              {lever.kind === 'hours' ? m.start_check_hours_why() : m.start_check_queue_why()}
            </span>
          </li>
        ))}
      </ul>
      {one && two && (
        <Button primary className="hit mt-2.5" onClick={() => onLook(two, one)}>
          {m.start_check_both()}
        </Button>
      )}
      <p className="mt-2 text-muted">{m.start_check_unstored()}</p>
      <button type="button" className="hit mt-2 font-semibold text-focus hover:underline" onClick={onKeep}>
        {m.start_check_keep()}
      </button>
    </section>
  )
}
