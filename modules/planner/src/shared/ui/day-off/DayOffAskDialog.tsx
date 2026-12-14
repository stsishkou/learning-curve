import { m } from '@lc/i18n/messages'
import type { Plan, PlanChange } from '@lc/plan-domain'
import { Button, Modal } from '@lc/ui'
import { useState } from 'react'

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

function Asking({ plan, asked, rebalance, onKeep, onClose }: Props & { asked: AskedChanges }) {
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
      open
      title={m.day_off_ask_title()}
      closeLabel={m.close()}
      onClose={onClose}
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
        <p className="text-[13.5px] text-muted">{m.day_off_ask_intro()}</p>
        <DayOffAsk ask={ask} plan={plan} after={asked.after} />
        {error && (
          <p className="text-[13px] text-today-ink" role="alert">
            {error}
          </p>
        )}
      </div>
    </Modal>
  )
}
