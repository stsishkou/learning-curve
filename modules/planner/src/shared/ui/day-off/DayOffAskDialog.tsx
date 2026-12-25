import { m } from '@lc/i18n/messages'
import type { Plan, PlanChange } from '@lc/plan-domain'
import { Button, Modal } from '@lc/ui'
import { useState } from 'react'

import type { ChangePrice } from '../change-preview/price'
import { withFollow, type AskedChanges } from './asked'
import { DayOffAsk } from './DayOffAsk'
import type { Rebalance } from './rebalance'
import { useDayOffAsk } from './use-ask'

interface Props {
  plan: Plan
  /** The changes waiting for the answer; null keeps the dialog closed */
  asked: AskedChanges | null
  /** Present where the host can re-balance */
  rebalance?: Rebalance | undefined
  /** Stores the changes in order, each a step, rejecting with the reason */
  onKeep: (changes: PlanChange[]) => Promise<void>
  /** Present where the calendar can show the change with what the answer moves before it is stored */
  onShow?: ((changes: PlanChange[], price: ChangePrice | null) => void) | undefined
  /** Hidden while its change is shown on the calendar, keeping the answer chosen in it */
  parked?: boolean | undefined
  onClose: () => void
}

/**
 * The ask of a change made without a form that newly keeps study off days with open sessions: a drop on the grid, a
 * switch, a kind's default, a day of sick leave added. Nothing is stored until Save, which sends the change with what
 * was chosen; Cancel keeps nothing.
 */
export function DayOffAskDialog({ asked, ...rest }: Props) {
  return asked && <Asking key={asked.changes.map((change) => JSON.stringify(change)).join()} asked={asked} {...rest} />
}

function Asking({ plan, asked, rebalance, onKeep, onShow, parked = false, onClose }: Props & { asked: AskedChanges }) {
  const ask = useDayOffAsk(rebalance, plan, asked.after, asked.start, true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function keep() {
    setBusy(true)
    setError(null)
    try {
      await onKeep(withFollow(plan, asked.changes, ask.follow, ask.slide))
      onClose()
    } catch (err) {
      setError(m.save_failed({ reason: err instanceof Error ? err.message : String(err) }))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={!parked}
      title={m.day_off_ask_title()}
      closeLabel={m.close()}
      // Parking closes the native dialog too, and its close event must not end the ask.
      onClose={parked ? () => undefined : onClose}
      footer={
        <>
          <Button type="button" onClick={onClose}>
            {m.cancel()}
          </Button>
          <Button primary type="button" disabled={busy || ask.waiting} onClick={() => void keep()}>
            {m.save()}
          </Button>
        </>
      }
    >
      <div className="grid min-w-0 gap-3">
        <p className="text-[0.84375rem] text-muted">{m.day_off_ask_intro()}</p>
        <DayOffAsk
          ask={ask}
          plan={plan}
          after={asked.after}
          onShow={onShow && ((price) => onShow(withFollow(plan, asked.changes, ask.follow, ask.slide), price))}
        />
        {error && (
          <p className="text-[0.8125rem] text-today-ink" role="alert">
            {error}
          </p>
        )}
      </div>
    </Modal>
  )
}
