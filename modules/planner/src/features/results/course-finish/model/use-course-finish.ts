import { DAY, startOfDay, type Plan } from '@lc/plan-domain'
import { courseFinishes, FINISH_RECENT_DAYS, type CourseFinish } from '@lc/plan-domain/insights'
import { useEffect, useMemo, useRef, useState } from 'react'

const SEEN_KEY = 'learning-curve:finishes-seen'
/** More courses than a few years of finishes */
const KEEP = 100
/** How long a finish keeps its burst: longer than the burst, so a card drawn again later stays still */
const HOLD = 1500

export interface ShownFinish {
  finish: CourseFinish
  /** The course turned finished while this page was open: the card plays its burst once */
  burst: boolean
}

interface Options {
  /**
   * Whether a course found finished on load shows its card, quietly, while its last day is recent (REW-finish-arrived).
   * Focus shows only the finish that happens on it.
   */
  arrived: boolean
}

/**
 * The finished courses whose card is due (`docs/specs/rewards.md`): one that turns finished while the page is open, with
 * its burst; and, where `arrived`, one found finished whose last day is within the last week, without it. A card closed
 * is remembered per browser by the course and its last session, so it never returns there; a course open again loses
 * its card, since it is no longer finished.
 */
export function useCourseFinish(plan: Plan, now: number | null, { arrived }: Options) {
  const finishes = useMemo(() => courseFinishes(plan), [plan])
  const before = useRef<ReadonlySet<string> | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const [fresh, setFresh] = useState<ReadonlySet<string>>(() => new Set())
  const [bursting, setBursting] = useState<ReadonlySet<string>>(() => new Set())
  const [seen, setSeen] = useState<readonly string[] | null>(null)

  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]')
      setSeen(Array.isArray(saved) ? saved.filter((key) => typeof key === 'string') : [])
    } catch {
      // storage unavailable: no card was closed
      setSeen([])
    }
  }, [])

  useEffect(() => {
    const keys = new Set(finishes.map((finish) => finish.key))
    const previous = before.current
    before.current = keys
    if (!previous) return
    const turned = [...keys].filter((key) => !previous.has(key))
    if (!turned.length) return
    setFresh((kept) => new Set([...kept, ...turned]))
    setBursting(new Set(turned))
    // Not a cleanup of this effect: the plan changes again long before the burst is over.
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setBursting(new Set()), HOLD)
  }, [finishes])

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const since = now === null ? null : startOfDay(now) - FINISH_RECENT_DAYS * DAY
  const shown: ShownFinish[] =
    seen === null
      ? []
      : finishes.flatMap((finish) => {
          if (seen.includes(finish.key)) return []
          const recent = arrived && since !== null && finish.last >= since
          return fresh.has(finish.key) || recent ? [{ finish, burst: bursting.has(finish.key) }] : []
        })

  const close = (key: string) => {
    const next = [...(seen ?? []).filter((other) => other !== key), key].slice(-KEEP)
    setSeen(next)
    try {
      localStorage.setItem(SEEN_KEY, JSON.stringify(next))
    } catch {
      // ignore: the card then stays away until the page is closed
    }
  }
  return { shown, close }
}
