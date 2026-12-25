import { fmtDuration, fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { hm, parseLocal, type PlanEvent } from '@lc/plan-domain'

import { TimeChoices } from '../../../shared/ui'

const MINUTE = 60_000
const STEP = 15
const MOST = 12 * 60
const KEY =
  'grid size-8 place-items-center rounded-lg border border-line bg-surface text-[0.9375rem] hover:bg-surface-2 disabled:opacity-40'

interface Props {
  /** A session */
  event: PlanEvent
  /** The minutes logged; undefined while none are */
  spent: number | undefined
  /** The session is being marked done: the field asks for its time */
  asking?: boolean
  disabled: boolean
  /** Called with the minutes the session really took */
  onLog: (minutes: number) => void
}

/**
 * How long a finished session really took: the pace and the forecast are built on it. Until a time is logged it says
 * so and offers choices around the plan, rather than show the plan as the time spent; a logged time steps by a quarter
 * hour.
 */
export function SpentTime({ event, spent, asking = false, disabled, onLog }: Props) {
  const planned = Math.round((parseLocal(event.end) - parseLocal(event.start)) / MINUTE)
  const { measured, began, paused } = event
  const started =
    began === undefined
      ? null
      : began.slice(0, 10) === event.start.slice(0, 10)
        ? hm(parseLocal(began))
        : `${fmtShort(parseLocal(began))} ${hm(parseLocal(began))}`
  return (
    <div className="mt-3.5 flex flex-col gap-2 text-[0.8125rem]" data-tip={m.spent_hint()}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <span className={asking ? 'font-semibold' : 'text-muted'}>{asking ? m.spent_ask() : m.spent_label()}</span>
        {asking ? null : spent === undefined ? (
          <span className="font-semibold text-muted">{m.spent_not_logged()}</span>
        ) : (
          <span className="flex items-center gap-1.5">
            <button
              type="button"
              className={KEY}
              aria-label={m.spent_less()}
              data-tip={m.spent_less()}
              disabled={disabled || spent <= STEP}
              onClick={() => onLog(spent - STEP)}
            >
              −
            </button>
            <output className="min-w-[84px] text-center text-[0.875rem] font-semibold tabular-nums">
              {fmtDuration(spent * MINUTE)}
            </output>
            <button
              type="button"
              className={KEY}
              aria-label={m.spent_more()}
              data-tip={m.spent_more()}
              disabled={disabled || spent >= MOST}
              onClick={() => onLog(spent + STEP)}
            >
              +
            </button>
          </span>
        )}
        <span className="text-muted">{m.spent_planned({ time: fmtDuration(planned * MINUTE) })}</span>
      </div>
      {spent !== undefined && measured && started !== null && (
        <span className="text-[0.78125rem] text-muted tabular-nums">
          {[
            m.spent_measured({ time: started }),
            ...(paused ? [m.spent_paused({ time: fmtDuration(paused * MINUTE) })] : []),
          ].join(' · ')}
        </span>
      )}
      {spent === undefined && <TimeChoices planned={planned} disabled={disabled} onChoose={onLog} />}
    </div>
  )
}
