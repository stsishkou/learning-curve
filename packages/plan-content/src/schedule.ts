import {
  addDays,
  contentDayId,
  parseLocal,
  weekday,
  type DayEntry,
  type Plan,
  type PlanEvent,
  type QueueItem,
} from '@lc/plan-domain'

import { CALENDARS, CERT1, CERT2, HFAGENTS, HFLLM, PRACTICALPY } from './content'

export interface ScheduleConfig {
  timezone: string
  weeklyBudgetHours: number
  /** Days with no study sessions */
  holidays: string[]
  /** What each of those days is, by day: the plan shows them by name */
  holidayNames?: Record<string, string>
  /** Working days the plan names, by day: labels, which keep study on them and the week's budget whole */
  labels?: Record<string, string>
  /** Certificates: weekdays 12:00–14:00 inside this range */
  certStart: string
  certEnd: string
  certDeadline: string
  /** Courses resume on this date */
  coursesStart: string
  /** First Saturday with a buffer slot */
  bufferStart: string
  /** First gym session (recurring Tue/Thu 08:30–10:30) */
  gymStart: string
}

export const DEFAULT_CONFIG: ScheduleConfig = {
  timezone: 'Europe/Minsk',
  weeklyBudgetHours: 12,
  holidays: ['2026-12-25', '2027-01-01', '2027-01-07', '2027-03-08'],
  holidayNames: {
    '2026-12-25': 'Рождество (католическое)',
    '2027-01-01': 'Новый год',
    '2027-01-07': 'Рождество (православное)',
    '2027-03-08': 'Международный женский день',
  },
  // A working day in Belarus, one hour shorter (the owner's ruling of 14 Dec).
  labels: { '2026-12-31': 'Канун Нового года' },
  certStart: '2026-11-23',
  certEnd: '2026-12-30',
  certDeadline: '2026-12-30',
  coursesStart: '2027-01-04',
  bufferStart: '2026-11-28',
  gymStart: '2026-11-24',
}

const pad = (n: number) => String(n).padStart(2, '0')
const at = (day: string, h: number, m = 0) => `${day}T${pad(h)}:${pad(m)}`

const dow = (s: string) => weekday(parseLocal(s))

export function buildPlan(
  config: ScheduleConfig = DEFAULT_CONFIG,
  generated = new Date().toISOString().slice(0, 10),
): Plan {
  const holidays = new Set(config.holidays)
  const isWorkday = (s: string) => dow(s) >= 1 && dow(s) <= 5 && !holidays.has(s)

  const events: PlanEvent[] = []
  const counters: Record<string, number> = {}
  const push = (calendar: string, item: QueueItem, start: string, end: string, extra: Partial<PlanEvent> = {}) => {
    counters[calendar] = (counters[calendar] ?? 0) + 1
    events.push({
      uid: `${calendar}-${String(counters[calendar]).padStart(3, '0')}@learning-curve`,
      calendar,
      title: item.title,
      start,
      end,
      description: item.description,
      kind: item.kind,
      availability: item.availability ?? 'busy',
      ...extra,
    })
  }

  // ---- Certificates: weekdays 12:00–14:00, labs need the whole 2 h block ----
  const certQueue = [...CERT1, ...CERT2]
  for (let day = config.certStart; day <= config.certEnd && certQueue.length; day = addDays(day, 1)) {
    if (!isWorkday(day)) continue
    let hour = 12
    while (hour < 14) {
      const next = certQueue[0]
      if (!next) break
      if (next.hours === 2 && hour === 13) {
        // A lab cannot start at 13:00: pull the next 1 h session forward, run the lab the next day at 12:00.
        const j = certQueue.findIndex((x) => x.hours === 1)
        const [one] = j > 0 ? certQueue.splice(j, 1) : []
        if (one) push('certs', one, at(day, 13), at(day, 14))
        hour = 14
        continue
      }
      certQueue.shift()
      push('certs', next, at(day, hour), at(day, hour + next.hours))
      hour += next.hours
    }
  }
  if (certQueue.length)
    throw new Error(`Certificates do not fit before ${config.certEnd}: ${certQueue.length} sessions left`)
  push(
    'certs',
    {
      title: 'Дедлайн: оба сертификата Google Partner',
      hours: 1,
      kind: 'milestone',
      availability: 'free',
      description: 'Оба сертификата (3 + 3 challenge-лабы) должны быть получены до этой даты.',
    },
    at(config.certDeadline, 0),
    at(config.certDeadline, 0),
    { allDay: true },
  )

  // ---- Courses: 11:00 HF LLM → Practical Python; 12:00 HF Agents; 13:00 Mon/Wed Practical Python ----
  const llm = [...HFLLM]
  const agents = [...HFAGENTS]
  const py = [...PRACTICALPY]
  let lastDay = config.coursesStart
  for (let day = config.coursesStart; llm.length || agents.length || py.length; day = addDays(day, 1)) {
    if (!isWorkday(day)) continue
    const llmItem = llm.shift()
    const pyInstead = llmItem ? undefined : py.shift()
    if (llmItem) push('hfllm', llmItem, at(day, 11), at(day, 12))
    else if (pyInstead) push('pypy', pyInstead, at(day, 11), at(day, 12))
    const agentsItem = agents.shift()
    if (agentsItem) push('hfagents', agentsItem, at(day, 12), at(day, 13))
    const pyExtra = dow(day) === 1 || dow(day) === 3 ? py.shift() : undefined
    if (pyExtra) push('pypy', pyExtra, at(day, 13), at(day, 14))
    lastDay = day
  }

  // ---- Saturday buffer: free time, does not block and does not count toward the budget ----
  for (let s = config.bufferStart; s <= addDays(lastDay, 6); s = addDays(s, 7)) {
    if (s > config.certEnd && s < config.coursesStart) continue
    push(
      'journey',
      {
        title: 'Буфер — догнать отставание',
        hours: 2,
        kind: 'buffer',
        availability: 'free',
        description: 'Резерв на случай отставания. Если всё по плану — свободное время.',
      },
      at(s, 10),
      at(s, 12),
    )
  }

  // ---- Personal: gym, recurring ----
  push(
    'personal',
    { title: 'Спортзал', hours: 2, kind: 'personal', description: '' },
    at(config.gymStart, 8, 30),
    at(config.gymStart, 10, 30),
    { rrule: 'FREQ=WEEKLY;BYDAY=TU,TH' },
  )

  events.sort((a, b) => a.start.localeCompare(b.start) || a.calendar.localeCompare(b.calendar))

  return {
    meta: {
      title: 'AI Agent Engineer',
      version: 1,
      timezone: config.timezone,
      generated,
      weeklyBudgetHours: config.weeklyBudgetHours,
      holidays: config.holidays,
      days: [
        ...config.holidays.map((day): DayEntry => {
          const name = config.holidayNames?.[day]
          return { id: contentDayId(day), kind: 'holiday', from: day, ...(name ? { name } : {}) }
        }),
        ...Object.entries(config.labels ?? {}).map(([day, name]): DayEntry => ({
          id: contentDayId(day),
          kind: 'note',
          from: day,
          name,
        })),
      ].toSorted((a, b) => a.from.localeCompare(b.from)),
      planEnd: lastDay,
    },
    calendars: CALENDARS,
    events,
  }
}
