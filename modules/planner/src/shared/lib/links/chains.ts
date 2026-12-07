import { sittingGroups, topicGroups, type Plan, type PlanEvent } from '@lc/plan-domain'

/** Events a view joins with one thread: the sittings of a session, or the parts of a topic. */
export interface Chain {
  key: string
  kind: 'sittings' | 'topic'
  calendar: string
  /** In start order */
  events: PlanEvent[]
  /** For a topic, the course's session just before its first part and just after its last; null otherwise */
  before: PlanEvent | null
  after: PlanEvent | null
}

/**
 * The chain each event is drawn in, by uid. A session spread over several sittings is joined to its sittings, the
 * nearer tie; any other part of a topic of several sessions is joined to the topic's parts. An event in neither has
 * no chain.
 */
export function chainsOf(plan: Plan): Map<string, Chain> {
  const chains = new Map<string, Chain>()
  for (const topic of topicGroups(plan)) {
    const chain: Chain = { ...topic, kind: 'topic', events: topic.parts }
    for (const part of topic.parts) chains.set(part.uid, chain)
  }
  for (const group of sittingGroups(plan)) {
    if (group.sittings.length < 2) continue
    const chain: Chain = {
      key: group.key,
      kind: 'sittings',
      calendar: group.calendar,
      events: group.sittings,
      before: null,
      after: null,
    }
    for (const sitting of group.sittings) chains.set(sitting.uid, chain)
  }
  return chains
}
