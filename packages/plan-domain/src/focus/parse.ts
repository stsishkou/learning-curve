import { AWAY_KINDS, isReminder, type ProgressDay, type StudyProgress } from '../core'
import { isGlassMode, type FocusRhythm, type Sitting } from './blocks'
import type { FinishAs, FocusCommand } from './commands'
import { POSTPONE_MINUTES } from './postpone'
import type { FocusPutOff, PutOffs } from './put-off'
import type { FocusAway, FocusBlock, FocusSession, FocusSnapshot } from './snapshot'
import { EMPTY_FOCUS, type FocusState, type FocusWatch } from './state'

/** The least and the most minutes a session's time may take, as `loggedMinutes` keeps them */
const RECALLED = { min: 5, max: 24 * 60 } as const

type Fields = Readonly<Record<string, unknown>>

const isFields = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0
const isMoment = (value: unknown): value is number | null => value === null || isCount(value)

function watchOf(value: unknown): FocusWatch | null {
  if (!isFields(value)) return null
  const { uid, startedAt, banked, began } = value
  if (typeof uid !== 'string' || uid === '') return null
  if (!isMoment(startedAt) || !isCount(banked) || !isCount(began)) return null
  return { uid, startedAt, banked, began }
}

function rhythmOfFields(value: unknown): FocusRhythm | null {
  if (!isFields(value)) return null
  const { mode, work, rest } = value
  return isGlassMode(mode) && isCount(work) && isCount(rest) ? { mode, work, rest } : null
}

function sittingOf(value: unknown): Sitting | null {
  if (!isFields(value)) return null
  const { uid, from, restUntil, rest } = value
  if (typeof uid !== 'string' || !isCount(from) || !isMoment(restUntil) || !isCount(rest)) return null
  return { uid, from, restUntil, rest }
}

function finishAs(value: unknown): FinishAs | undefined {
  if (value === undefined || value === 'measured') return value
  const recalled = isFields(value) ? value['recalled'] : undefined
  if (!Number.isInteger(recalled) || !isCount(recalled) || recalled < RECALLED.min || recalled > RECALLED.max) {
    throw new Error(`recalled must be whole minutes from ${RECALLED.min} to ${RECALLED.max}`)
  }
  return { recalled }
}

const LOCAL = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/
const isLocal = (value: unknown): value is string => typeof value === 'string' && LOCAL.test(value)

/** A command read from outside. Throws an `Error` whose message names the field at fault. */
export function parseFocusCommand(input: unknown): FocusCommand {
  if (!isFields(input)) throw new Error('A command must be an object')
  const { revision, at, type } = input
  if (!Number.isInteger(revision) || !isCount(revision)) throw new Error('revision must be a whole number')
  if (!isCount(at)) throw new Error('at must be a moment in epoch ms')
  const head = { revision, at }
  switch (type) {
    case 'start': {
      const { uid } = input
      if (typeof uid !== 'string' || uid === '') throw new Error('uid must name a session')
      const { pull } = input
      if (pull !== undefined && pull !== true) throw new Error('pull must be true or left out')
      return pull ? { ...head, type, uid, pull } : { ...head, type, uid }
    }
    case 'pause':
    case 'reset':
    case 'break':
    case 'skip':
      return { ...head, type }
    case 'postpone': {
      const { uid, minutes, push, to } = input
      if (typeof uid !== 'string' || uid === '') throw new Error('uid must name an event')
      if (to !== undefined) {
        if (!isLocal(to) || minutes !== undefined || push !== undefined) {
          throw new Error('to must be a start like 2026-12-02T09:30, without minutes or push')
        }
        return { ...head, type, uid, to }
      }
      if (typeof minutes !== 'number' || !POSTPONE_MINUTES.some((allowed) => allowed === minutes)) {
        throw new Error(`minutes must be one of ${POSTPONE_MINUTES.join(', ')}`)
      }
      if (push !== undefined && push !== true) throw new Error('push must be true or left out')
      return push ? { ...head, type, uid, minutes, push } : { ...head, type, uid, minutes }
    }
    case 'finish': {
      const as = finishAs(input['as'])
      return as === undefined ? { ...head, type } : { ...head, type, as }
    }
    case 'restore': {
      const watch = watchOf(input['watch'])
      if (!watch) throw new Error('watch must be a stopwatch: uid, startedAt, banked, began')
      return { ...head, type, watch }
    }
    case 'reopen': {
      const { uid } = input
      if (typeof uid !== 'string' || uid === '') throw new Error('uid must name a session')
      return { ...head, type, uid }
    }
    case 'rhythm': {
      const rhythm = rhythmOfFields(input['rhythm'])
      if (!rhythm) throw new Error('rhythm must have a mode (session, short, long, custom), work and rest')
      return { ...head, type, rhythm }
    }
    default:
      throw new Error('type must be start, pause, reset, finish, restore, reopen, rhythm, break, skip or postpone')
  }
}

/** The put-offs of a state; undefined when they cannot be read: losing the count only starts it again. */
function putOffsOf(value: unknown): PutOffs | undefined {
  if (!isFields(value) || typeof value['day'] !== 'string' || !isFields(value['last'])) return undefined
  const last: Record<string, number> = {}
  for (const [uid, minutes] of Object.entries(value['last'])) if (isCount(minutes)) last[uid] = minutes
  return { day: value['day'], last }
}

/** A state that is whole, or null: `parseFocusState` turns null into the empty state, a snapshot refuses it. */
function stateOf(input: unknown): FocusState | null {
  if (!isFields(input)) return null
  const { revision } = input
  const rhythm = rhythmOfFields(input['rhythm'])
  if (!Number.isInteger(revision) || !isCount(revision) || !rhythm) return null
  const watch = input['watch'] === null ? null : watchOf(input['watch'])
  const sitting = input['sitting'] === null ? null : sittingOf(input['sitting'])
  if ((input['watch'] !== null && !watch) || (input['sitting'] !== null && !sitting)) return null
  const putOffs = putOffsOf(input['putOffs'])
  return { revision, watch, rhythm, sitting, ...(putOffs ? { putOffs } : {}) }
}

/** A stored state, read leniently: one that cannot be read whole is the empty state, as if none was stored. */
export const parseFocusState = (input: unknown): FocusState => stateOf(input) ?? EMPTY_FOCUS

function putOffRow(value: unknown): FocusPutOff | null {
  if (!isFields(value)) return null
  const { minutes, until, next } = value
  if (minutes !== undefined && !isCount(minutes)) return null
  if ((until !== undefined && !isLocal(until)) || (next !== undefined && !isLocal(next))) return null
  return {
    ...(minutes === undefined ? {} : { minutes }),
    ...(until === undefined ? {} : { until }),
    ...(next === undefined ? {} : { next }),
  }
}

function sessionOf(value: unknown): FocusSession | null {
  if (!isFields(value)) return null
  const { uid, title, calendar, calendarName, labels, color, start, end, planned, state, allDay, reminder } = value
  if (typeof uid !== 'string' || uid === '' || typeof title !== 'string' || typeof calendar !== 'string') return null
  if (typeof calendarName !== 'string' || !Array.isArray(labels)) return null
  const named = labels.filter((label) => typeof label === 'string')
  if (named.length !== labels.length) return null
  if (state !== 'open' && state !== 'done' && state !== 'skipped' && state !== 'event') return null
  if (typeof allDay !== 'boolean') return null
  if (typeof color !== 'string' || typeof start !== 'string' || typeof end !== 'string' || !isCount(planned))
    return null
  if (reminder !== undefined && !isReminder(reminder)) return null
  const row: FocusSession = {
    uid,
    title,
    calendar,
    calendarName,
    labels: named,
    color,
    start,
    end,
    planned,
    state,
    allDay,
  }
  const putOff = value['putOff'] === undefined ? undefined : putOffRow(value['putOff'])
  if (putOff === null) return null
  return { ...row, ...(reminder === undefined ? {} : { reminder }), ...(putOff ? { putOff } : {}) }
}

function blockOfFields(value: unknown): FocusBlock | null {
  if (!isFields(value)) return null
  const { kind, length, from, until, key } = value
  if (kind !== 'work' && kind !== 'rest') return null
  if (!isCount(length) || !isCount(from) || !isMoment(until) || typeof key !== 'string') return null
  return { kind, length, from, until, key }
}

const DAY = /^\d{4}-\d{2}-\d{2}$/
const isDay = (value: unknown): value is string | null =>
  value === null || (typeof value === 'string' && DAY.test(value))

function awayOf(value: unknown): FocusAway[] | null {
  if (!Array.isArray(value)) return null
  const rows: FocusAway[] = []
  for (const row of value) {
    if (!isFields(row) || typeof row['blocks'] !== 'boolean') return null
    const { day, name } = row
    const kind = AWAY_KINDS.find((k) => k === row['kind'])
    if (typeof day !== 'string' || !isDay(day) || kind === undefined) return null
    if (name !== undefined && typeof name !== 'string') return null
    rows.push({ day, kind, ...(typeof name === 'string' ? { name } : {}), blocks: row['blocks'] })
  }
  return rows
}

function progressOf(value: unknown): StudyProgress | null {
  if (!isFields(value)) return null
  const { today, week, dayLimit, pace, streak, weeks, planned, finish, weekShare, days } = value
  if (!isFields(today) || !isFields(week) || !Array.isArray(days)) return null
  if (
    !isMoment(dayLimit) ||
    !isMoment(pace) ||
    !isCount(streak) ||
    !isCount(weeks) ||
    !isDay(planned) ||
    !isDay(finish) ||
    !isMoment(weekShare) ||
    (weekShare !== null && weekShare > 1)
  )
    return null
  if (!isCount(today['planned']) || !isCount(today['done']) || !isCount(today['spent']) || !isCount(today['pulled']))
    return null
  if (!isCount(week['planned']) || !isCount(week['done']) || !isCount(week['budget'])) return null
  const rows: ProgressDay[] = []
  for (const row of days) {
    if (!isFields(row)) return null
    const { day } = row
    if (typeof day !== 'string' || !DAY.test(day)) return null
    if (!isCount(row['planned']) || !isCount(row['done']) || !isCount(row['pulled'])) return null
    rows.push({ day, planned: row['planned'], done: row['done'], pulled: row['pulled'] })
  }
  return {
    today: { planned: today['planned'], done: today['done'], spent: today['spent'], pulled: today['pulled'] },
    week: { planned: week['planned'], done: week['done'], budget: week['budget'] },
    dayLimit,
    pace,
    streak,
    weeks,
    planned,
    finish,
    weekShare,
    days: rows,
  }
}

/** A snapshot read from outside, by a screen. Throws an `Error` whose message names the field at fault. */
export function parseFocusSnapshot(input: unknown): FocusSnapshot {
  if (!isFields(input)) throw new Error('A snapshot must be an object')
  const { now, current, canCommand } = input
  const state = stateOf(input['state'])
  if (!state) throw new Error('state must be a stopwatch state')
  if (!isCount(now)) throw new Error('now must be a moment in epoch ms')
  const sessions = (field: 'queue' | 'more' | 'today') => {
    const rows = input[field]
    const read = Array.isArray(rows) ? rows.map(sessionOf) : null
    if (!read || read.some((row) => row === null)) throw new Error(`${field} must list sessions`)
    return read.flatMap((row) => row ?? [])
  }
  const queue = sessions('queue')
  const more = sessions('more')
  const today = sessions('today')
  if (current !== null && typeof current !== 'string') throw new Error('current must be a uid or null')
  const block = input['block'] === null ? null : blockOfFields(input['block'])
  if (input['block'] !== null && !block) throw new Error('block must be a work or rest block, or null')
  if (typeof canCommand !== 'boolean') throw new Error('canCommand must be true or false')
  const progress = input['progress'] === undefined ? undefined : progressOf(input['progress'])
  if (progress === null) throw new Error('progress must be the numbers of the day, the week and the last days')
  const away = input['away'] === undefined ? undefined : awayOf(input['away'])
  if (away === null) throw new Error('away must be the days away, each with its day, kind and whether it blocks')
  return {
    state,
    now,
    queue,
    more,
    today,
    current,
    block,
    canCommand,
    ...(progress ? { progress } : {}),
    ...(away ? { away } : {}),
  }
}
