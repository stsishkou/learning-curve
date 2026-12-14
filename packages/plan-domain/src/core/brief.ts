import type { PlanEvent } from './types'

/** What a session's stored text says before it starts: read by every screen through `sessionBrief`. */
export interface SessionBrief {
  courseUrl: string | null
  /** The module's own page; null when the text names none or names the course's page again */
  moduleUrl: string | null
  /** The text of the `Done:` line: how to tell the session is finished */
  goal: string | null
  /** Every other line, in order: what the session is for */
  lines: string[]
  /** Which part of its module the session is */
  part: { index: number; count: number } | null
  /** The module's whole length in minutes, as the generated line gives it (`7 ч 15 мин`) */
  moduleMinutes: number | null
}

const COURSE = /^(?:course|курс):\s*(https?:\/\/\S+)\s*$/i
const MODULE = /^(?:module|модуль):\s*(https?:\/\/\S+)\s*(.*)$/i
const DONE = /^done:\s*(.*)$/i
// A label and a link alone, or a link alone: where the material is.
const LINK_LINE = /^(?:[^\s:]+:\s*)?(https?:\/\/\S+)$/
// What New course writes for a module: `Title (7 ч 15 мин), часть 2 из 8.` or `Title (1 ч).`
const GENERATED = /^.+ \((\d+ ч(?: \d+ мин)?|\d+ мин)\)(?:, часть (\d+) из (\d+))?\.$/
const COUNTER = / \((\d+)\/(\d+)\)$/

const minutesOf = (length: string) =>
  Number(/(\d+) ч/.exec(length)?.[1] ?? 0) * 60 + Number(/(\d+) мин/.exec(length)?.[1] ?? 0)

const unbracketed = (text: string) => text.replace(/^\((.*)\)$/, '$1').trim()

/**
 * The brief of a session from its title and description: the lines `Course:`, `Module:` and `Done:` the guide asks
 * for, the line New course generates for a module's part, and the rest as free lines. The part comes from the
 * generated line, else from the title's counter.
 */
export function sessionBrief(event: Pick<PlanEvent, 'title' | 'description'>): SessionBrief {
  const brief: SessionBrief = {
    courseUrl: null,
    moduleUrl: null,
    goal: null,
    lines: [],
    part: null,
    moduleMinutes: null,
  }
  let module: string | null = null
  for (const raw of event.description.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) continue
    const course = COURSE.exec(line)
    if (course?.[1] && brief.courseUrl === null) {
      brief.courseUrl = course[1]
      continue
    }
    const moduleLine = MODULE.exec(line)
    if (moduleLine?.[1] && module === null) {
      module = moduleLine[1]
      const rest = unbracketed(moduleLine[2] ?? '')
      if (rest) brief.lines.push(rest)
      continue
    }
    const done = DONE.exec(line)
    if (done && brief.goal === null) {
      const goal = (done[1] ?? '').trim()
      if (goal) brief.goal = goal
      continue
    }
    const generated = GENERATED.exec(line)
    if (generated?.[1] && brief.moduleMinutes === null) {
      brief.moduleMinutes = minutesOf(generated[1])
      if (generated[2] && generated[3]) brief.part = { index: Number(generated[2]), count: Number(generated[3]) }
      continue
    }
    const link = LINK_LINE.exec(line)
    if (link?.[1] && brief.courseUrl === null && module === null) {
      brief.courseUrl = link[1]
      continue
    }
    brief.lines.push(line)
  }
  brief.moduleUrl = module !== null && module !== brief.courseUrl ? module : null
  if (!brief.part) {
    const counter = COUNTER.exec(event.title)
    if (counter?.[1] && counter[2]) brief.part = { index: Number(counter[1]), count: Number(counter[2]) }
  }
  return brief
}

/**
 * The text of every `Done:` line of a description, in order: the goal first, then any later one, which the brief shows
 * as a free line but a reader takes for a goal too.
 */
export const doneLines = (description: string): string[] =>
  description.split(/\r?\n/).flatMap((line) => {
    const done = DONE.exec(line.trim())
    return done ? [(done[1] ?? '').replaceAll(/\s+/g, ' ').trim()] : []
  })

/** The session's goal, the text of its `Done:` line; null without one. */
export const goalOf = (event: Pick<PlanEvent, 'title' | 'description'>): string | null => sessionBrief(event).goal

/** `description` with `goal` as its `Done:` line: in place of the first one, or as a new last line. */
export function withGoal(description: string, goal: string): string {
  const line = `Done: ${goal.replaceAll(/\s+/g, ' ').trim()}`
  const lines = description.split(/\r?\n/)
  const at = lines.findIndex((l) => DONE.test(l.trim()))
  if (at >= 0) return lines.map((l, i) => (i === at ? line : l)).join('\n')
  const kept = description.replace(/\s+$/, '')
  return kept ? `${kept}\n${line}` : line
}
