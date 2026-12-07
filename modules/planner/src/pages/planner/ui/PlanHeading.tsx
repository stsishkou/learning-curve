import type { Plan } from '@lc/plan-domain'
import { PageHeading } from '@lc/ui'
import type { ReactNode } from 'react'

import { PlanTitle } from '../../../features/rename-plan'
import { planSummary } from '../../../shared/lib'

interface Props {
  plan: Plan
  /** Present when the plan can be renamed */
  onRename?: ((title: string) => void) | undefined
  /** After the plan's size: its help mark */
  children?: ReactNode
  /** The plan-wide actions the host adds, at the right end of the row */
  actions?: ReactNode
}

/** What plan this is and how big, in one row: the page's heading, first on the page under the app's bar. */
export function PlanHeading({ plan, onRename, children, actions }: Props) {
  return (
    <PageHeading
      title={<PlanTitle title={plan.meta.title} onRename={onRename} />}
      summary={planSummary(plan)}
      actions={actions}
    >
      {children}
    </PageHeading>
  )
}
