import { m } from '@lc/i18n/messages'
import {
  bookRest,
  continueAt,
  isDone,
  nowMinsk,
  openGroups,
  restMinutes,
  sittingAt,
  type BusyBlock,
  type ContinueOffer,
  type Plan,
  type PlanChange,
  type PlanEvent,
  type SessionGroup,
} from '@lc/plan-domain'
import { restRatio } from '@lc/plan-domain/insights'
import { useEffect, useMemo, useState } from 'react'

import { carriedRest } from './rest'

/** What a chip of the row offers. */
export interface UnfinishedActions {
  /** Books the rest in the next free slot; offered while nothing is booked */
  book: (group: SessionGroup) => void
  /** Starts a sitting now and opens it on the focus page, its stopwatch running; absent where the host has none */
  continueNow?: ((group: SessionGroup) => void) | undefined
  /** Closes the group as it is: its goal was met after all; offered while nothing is booked */
  goalMet: (group: SessionGroup) => void
}

interface Options {
  /** The plan on screen: its open groups make the row */
  plan: Plan
  /** The calendars switched off in the filter */
  hidden: ReadonlySet<string>
  /** The whole plan: a hidden calendar's sessions still take their slots and count in the pace that sizes the rest */
  wholePlan: Plan
  /** The person's own calendar, which the rest is kept clear of */
  busy: BusyBlock[]
  /** Stores one change; rejects with the reason */
  change: (change: PlanChange) => Promise<void>
  /** Opens a sitting on the focus page, `start` asking it to start the stopwatch there; absent where the host has none */
  focus?: ((uid: string, start?: boolean) => void) | undefined
  /** Opens the dialog of a sitting, wherever it is: a sitting just booked can then be moved */
  select: (sitting: PlanEvent) => void
}

/** The sessions started and not finished, what their chips do, and the drop of the rest a chip carried. */
export function useUnfinished({ plan, hidden, wholePlan, busy, change, focus, select }: Options) {
  const groups = useMemo(() => openGroups(plan, hidden), [plan, hidden])
  const [error, setError] = useState('')
  // The store names a sitting it adds: its uid is known once the plan holds it. A booked one opens in its dialog, one
  // continued now on the focus page.
  const [arriving, setArriving] = useState<{ key: string; start: string; to: 'dialog' | 'focus' } | null>(null)

  useEffect(() => {
    const sitting = arriving && sittingAt(plan, arriving.key, arriving.start)
    if (!sitting) return
    setArriving(null)
    if (arriving.to === 'dialog') select(sitting)
    else focus?.(sitting.uid, true)
  }, [arriving, plan, focus, select])

  async function run(next: PlanChange): Promise<boolean> {
    setError('')
    try {
      await change(next)
      return true
    } catch (err) {
      setError(m.save_failed({ reason: err instanceof Error ? err.message : String(err) }))
      return false
    }
  }

  async function continueNow(group: SessionGroup, open: (uid: string, start: boolean) => void) {
    const at = nowMinsk()
    const offer = continueAt(group, at, restMinutes(group, restRatio(wholePlan, at, group)))
    if (!(await run(offer.change))) return
    if (offer.uid) open(offer.uid, true)
    else setArriving({ key: group.key, start: offer.start, to: 'focus' })
  }

  /** Opens the sitting a stored offer booked or moved, once the plan holds it where the offer put it. */
  const openBooked = (key: string, offer: ContinueOffer) => setArriving({ key, start: offer.start, to: 'dialog' })

  async function book(group: SessionGroup) {
    const now = nowMinsk()
    const offer = bookRest(wholePlan, group, { now, ratio: restRatio(wholePlan, now, group), busy })
    if (!offer) setError(m.free_slot_none())
    else if (await run(offer.change)) openBooked(group.key, offer)
  }

  const actions: UnfinishedActions = {
    book: (group) => void book(group),
    continueNow: focus ? (group) => void continueNow(group, focus) : undefined,
    goalMet: (group) => {
      // The sitting `session.continue` marks: a skipped one never carries the mark.
      const worked = group.sittings.findLast(isDone)
      if (worked) void run({ type: 'event.patch', uid: worked.uid, patch: { unfinished: false } })
    },
  }

  return {
    groups,
    actions,
    /** Why the last action of the row did not go through */
    error,
    openBooked,
    /** Books the rest a chip carried at `start` (wall-clock ms); false when `carried` is an event of the plan. */
    drop: (carried: PlanEvent, start: number) => {
      const rest = carriedRest(carried)
      if (!rest) return false
      const group = groups.find((g) => g.key === rest.key)
      if (group) void run(continueAt(group, start, rest.minutes).change)
      return true
    },
  }
}
