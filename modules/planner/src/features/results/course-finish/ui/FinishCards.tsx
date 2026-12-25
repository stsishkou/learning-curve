import { m } from '@lc/i18n/messages'
import type { Plan } from '@lc/plan-domain'
import { useRef } from 'react'

import type { ShownFinish } from '../model/use-course-finish'
import { CourseFinishCard } from './CourseFinishCard'

interface Props {
  plan: Plan
  shown: readonly ShownFinish[]
  onClose: (key: string) => void
  home?: boolean | undefined
  className?: string | undefined
}

/**
 * What takes focus when the card at `index` closes, since focus would fall to the page with its button: the next
 * card's close, else the one before, else the **Сегодня** heading of the day card around them, else any shown.
 */
function focusAfter(list: HTMLElement | null, index: number): HTMLElement | null {
  const closes = [...(list?.querySelectorAll<HTMLElement>('[data-finish-close]') ?? [])]
  const near = list?.closest('section')?.querySelector<HTMLElement>('[data-today-heading]')
  const shown = [...document.querySelectorAll<HTMLElement>('[data-today-heading]')].find((h) => h.checkVisibility())
  return closes[index + 1] ?? closes[index - 1] ?? near ?? shown ?? null
}

/** The finish cards due, one under another, with a polite status that tells a finish made here. */
export function FinishCards({ plan, shown, onClose, home, className = '' }: Props) {
  const list = useRef<HTMLDivElement>(null)
  const told = shown
    .filter(({ burst }) => burst)
    .map(({ finish }) => m.finish_status({ name: plan.calendars.find((c) => c.id === finish.calendar)?.name ?? '' }))
    .join('. ')
  const close = (key: string, index: number) => {
    const next = focusAfter(list.current, index)
    onClose(key)
    next?.focus()
  }
  return (
    <>
      {/* There before a card comes: a region added with its text is not always read. */}
      <p role="status" className="sr-only" data-finish-status>
        {told}
      </p>
      {shown.length > 0 && (
        <div ref={list} className={`grid gap-2 ${className}`}>
          {shown.map(({ finish, burst }, index) => (
            <CourseFinishCard
              key={finish.key}
              plan={plan}
              finish={finish}
              burst={burst}
              home={home}
              onClose={() => close(finish.key, index)}
            />
          ))}
        </div>
      )}
    </>
  )
}
