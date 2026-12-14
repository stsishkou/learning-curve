import type { Plan } from '@lc/plan-domain'

import type { ShownFinish } from '../model/use-course-finish'
import { CourseFinishCard } from './CourseFinishCard'

interface Props {
  plan: Plan
  shown: readonly ShownFinish[]
  onClose: (key: string) => void
  home?: boolean | undefined
  className?: string | undefined
}

/** The finish cards due, one under another; nothing without one. */
export function FinishCards({ plan, shown, onClose, home, className = '' }: Props) {
  if (!shown.length) return null
  return (
    <div className={`grid gap-2 ${className}`}>
      {shown.map(({ finish, burst }) => (
        <CourseFinishCard
          key={finish.key}
          plan={plan}
          finish={finish}
          burst={burst}
          home={home}
          onClose={() => onClose(finish.key)}
        />
      ))}
    </div>
  )
}
