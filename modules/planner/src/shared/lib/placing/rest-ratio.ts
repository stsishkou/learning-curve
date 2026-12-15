import { referenceClass, type Plan, type SessionGroup } from '@lc/plan-domain'

/** What sessions like the group's took against their plan; 1 while none like them is logged. */
export function ratioOf(plan: Plan, group: SessionGroup): number {
  const latest = group.sittings.at(-1)
  const like = latest ? referenceClass(plan, latest) : null
  return like?.typical.ratio ?? 1
}
