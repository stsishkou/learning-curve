import { doneLines } from '../core/brief'
import { PlanChangeError, applyChange, parseChange, type PlanChange } from '../core/changes'
import { parseLocal } from '../core/dates'
import { diffPlans, type PlanDiff } from '../core/diff'
import { applyEdits, emptyEdits, isRecord } from '../core/edits'
import { isSession } from '../core/progress'
import { ruleWarnings, warningText, type RuleWarning } from '../core/rules'
import type { Plan, PlanCalendar, PlanEvent } from '../core/types'
import { weekBudget, weeklyHours } from '../core/weekly-hours'
import { GOAL_PATCH_REFUSAL, PERSON_ONLY_CHANGES, UPDATE_CHANGE_TYPES, UPDATE_FORMAT } from './schema'

/** Changes to a plan as a chat or a tool returns them: the document `UPDATE_SCHEMA` describes. */
export interface PlanUpdate {
  format: typeof UPDATE_FORMAT
  /** What the update does, in the words of whoever wrote it; empty when they gave none */
  summary: string
  changes: PlanChange[]
}

const CHANGES_MAX = 200
const ALLOWED: readonly string[] = UPDATE_CHANGE_TYPES

const fail = (message: string): never => {
  throw new PlanChangeError(message)
}

/** The JSON values found in a text: the whole of it, or what its code blocks and outermost braces hold. */
function jsonIn(text: string): unknown[] {
  const candidates = [
    text,
    ...[...text.matchAll(/```(?:json|jsonc)?\s*\n([\s\S]*?)```/g)].flatMap((block) => block[1] ?? []).toReversed(),
    text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1),
  ]
  return candidates.flatMap((candidate) => {
    try {
      return [JSON.parse(candidate) as unknown]
    } catch {
      return []
    }
  })
}

const isList = (value: unknown): value is unknown[] => Array.isArray(value)

const changesOf = (value: unknown): unknown[] | null => {
  if (isList(value)) return value
  if (isRecord(value) && isList(value.changes)) return value.changes
  // One change on its own is an update of one change.
  if (isRecord(value) && typeof value.type === 'string') return [value]
  return null
}

/**
 * Reads an update from untrusted input: the document itself, or the text of an answer that holds it, usually in
 * a code block. Throws `PlanChangeError` that names the change at fault, so the message can go back to the chat.
 * Given the plan it is for, as every door an agent writes through does, it also refuses an `event.patch` that
 * adds, changes or removes a `Done:` line of a session in that plan: the goal goes through `goal.draft`.
 */
export function parseUpdate(input: unknown, plan?: Plan): PlanUpdate {
  const values = typeof input === 'string' ? jsonIn(input) : [input]
  if (!values.length) return fail('No JSON found: the update is a JSON object with a "changes" list')
  const value = values.find((candidate) => changesOf(candidate)) ?? values[0]
  const raw = changesOf(value) ?? fail('The update needs a "changes" list')
  if (!raw.length) return fail('The update has no changes')
  if (raw.length > CHANGES_MAX) return fail(`The update has more than ${CHANGES_MAX} changes`)
  const changes = raw.map((item, index) => {
    const type = isRecord(item) && typeof item.type === 'string' ? item.type : ''
    const where = `Change ${index + 1}${type ? ` (${type})` : ''}`
    const personOnly = Object.hasOwn(PERSON_ONLY_CHANGES, type) ? PERSON_ONLY_CHANGES[type] : undefined
    if (personOnly) return fail(`${where}: ${personOnly}`)
    if (type && !ALLOWED.includes(type)) return fail(`${where}: an update cannot carry this type of change`)
    try {
      return parseChange(item)
    } catch (err) {
      return fail(`${where}: ${err instanceof Error ? err.message : String(err)}`)
    }
  })
  if (plan) refuseGoalPatches(plan, changes)
  const summary = isRecord(value) && typeof value.summary === 'string' ? value.summary.trim() : ''
  return { format: UPDATE_FORMAT, summary, changes }
}

/** Throws at the first `event.patch` whose description changes the `Done:` lines of a session in `plan`. */
function refuseGoalPatches(plan: Plan, changes: readonly PlanChange[]): void {
  const sessions = new Map(plan.events.filter(isSession).map((e) => [e.uid, e.description]))
  for (const [index, change] of changes.entries()) {
    if (change.type !== 'event.patch' || change.patch?.description === undefined) continue
    const before = sessions.get(change.uid)
    if (before === undefined) continue
    if (doneLines(before).join('\n') !== doneLines(change.patch.description).join('\n')) {
      fail(`Change ${index + 1} (event.patch): ${GOAL_PATCH_REFUSAL}`)
    }
    sessions.set(change.uid, change.patch.description)
  }
}

/** What an update would do to a plan, worked out without storing anything. */
export interface UpdatePreview {
  /** The plan after the changes that fit */
  after: Plan
  /** Events added, removed and changed, compared with the plan as it is */
  diff: PlanDiff
  /** Calendars the update creates */
  calendars: PlanCalendar[]
  /** The first change that does not fit the plan; `index` counts from 0. null when all fit */
  problem: { index: number; message: string } | null
  /** Mondays (`YYYY-MM-DD`) of the weeks the update fills past the weekly budget, with their hours */
  overBudget: { week: string; hours: number }[]
  /** Rules of the plan the changes break. They do not stop the update: the person decides */
  warnings: RuleWarning[]
}

const brief = ({ uid, calendar, title, start, end }: PlanEvent) => ({ uid, calendar, title, start, end })

/** A preview as plain data for a tool: what would change, in few enough words to read back to a person. */
export function reportPreview(preview: UpdatePreview) {
  return {
    ok: preview.problem === null,
    problem: preview.problem && {
      change: preview.problem.index + 1,
      message: preview.problem.message,
    },
    calendarsAdded: preview.calendars.map(({ id, name }) => ({ id, name })),
    added: preview.diff.added.map(brief),
    removed: preview.diff.removed.map(brief),
    changed: preview.diff.changed.map(({ before, after }) => ({ before: brief(before), after: brief(after) })),
    weeksOverBudget: preview.overBudget,
    warnings: preview.warnings.map((warning) => ({
      rule: warning.rule,
      uid: warning.event.uid,
      message: warningText(warning),
    })),
  }
}

/**
 * Applies the changes of an update to `plan` in memory. An update is all or nothing: with a `problem` it must not
 * be stored, and `after` then shows the plan up to the change at fault.
 */
export function previewUpdate(plan: Plan, changes: PlanChange[], now = Date.now()): UpdatePreview {
  let edits = emptyEdits()
  let problem: UpdatePreview['problem'] = null
  for (const [index, change] of changes.entries()) {
    try {
      edits = applyChange(plan, edits, change, now)
    } catch (err) {
      problem = { index, message: err instanceof Error ? err.message : String(err) }
      break
    }
  }
  return updateOutcome(plan, applyEdits(plan, edits).plan, problem)
}

/** What changed between the plan before an update and the plan after it, in the shape of a preview. */
export function updateOutcome(plan: Plan, after: Plan, problem: UpdatePreview['problem'] = null): UpdatePreview {
  const known = new Set(plan.calendars.map((c) => c.id))
  const before = weeklyHours(plan)
  const diff = diffPlans(plan, after)
  return {
    after,
    diff,
    calendars: after.calendars.filter((c) => !known.has(c.id)),
    problem,
    overBudget: Object.entries(weeklyHours(after))
      .filter(([week, hours]) => hours > weekBudget(after, parseLocal(`${week}T00:00`)) && hours > (before[week] ?? 0))
      .map(([week, hours]) => ({ week, hours }))
      .toSorted((a, b) => a.week.localeCompare(b.week)),
    warnings: ruleWarnings(after, diff, plan),
  }
}
