import { groupKey, sittingGroups, topicGroups, type Plan, type PlanEvent } from '@lc/plan-domain'

/** How an event is drawn in its chain's thread */
export interface ChainMark {
  /** The text of its circle: `1`, `2`, `3`; in a topic, a part of several sittings adds a letter: `2a`, `2b` */
  label: string
  /** The link from the event before it joins two sittings of one session: it is drawn dashed */
  tied: boolean
}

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
  /** By uid, for every event of `events` */
  marks: ReadonlyMap<string, ChainMark>
}

const LETTERS = 'abcdefghijklmnopqrstuvwxyz'

/** The sittings of a session are numbered one by one; the parts of a topic by part, and a part's sittings by letter. */
function marksOf(events: readonly PlanEvent[], kind: Chain['kind']): Map<string, ChainMark> {
  const parts = new Map<string, PlanEvent[]>()
  for (const e of events) parts.set(groupKey(e), [...(parts.get(groupKey(e)) ?? []), e])
  const numbers = [...parts.keys()]
  return new Map(
    events.map((e, i): [string, ChainMark] => {
      const sittings = parts.get(groupKey(e)) ?? [e]
      const letter = sittings.length > 1 ? (LETTERS[sittings.indexOf(e)] ?? '') : ''
      const label = kind === 'sittings' ? String(i + 1) : `${numbers.indexOf(groupKey(e)) + 1}${letter}`
      const previous = events[i - 1]
      return [e.uid, { label, tied: previous !== undefined && groupKey(previous) === groupKey(e) }]
    }),
  )
}

/**
 * The chain each event is drawn in, by uid. A part of a topic of several sessions is joined to the topic's parts, a
 * part split into sittings too; a session spread over sittings that is no part of such a topic is joined to its
 * sittings. An event in neither has no chain.
 */
export function chainsOf(plan: Plan): Map<string, Chain> {
  const chains = new Map<string, Chain>()
  for (const group of sittingGroups(plan)) {
    if (group.sittings.length < 2) continue
    const chain: Chain = {
      key: group.key,
      kind: 'sittings',
      calendar: group.calendar,
      events: group.sittings,
      before: null,
      after: null,
      marks: marksOf(group.sittings, 'sittings'),
    }
    for (const sitting of group.sittings) chains.set(sitting.uid, chain)
  }
  // After the sittings: a split part stays in its topic (the owner, 9 Dec).
  for (const topic of topicGroups(plan)) {
    const chain: Chain = { ...topic, kind: 'topic', events: topic.parts, marks: marksOf(topic.parts, 'topic') }
    for (const part of topic.parts) chains.set(part.uid, chain)
  }
  return chains
}
