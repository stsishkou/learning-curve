import type { Plan, PlanEvent } from '../core'

/** A study session of the calendar `c` for the notes tests, one hour from `start`. */
export const session = (uid: string, title: string, start: string, extra: Partial<PlanEvent> = {}): PlanEvent => ({
  uid,
  calendar: 'c',
  title,
  start,
  end: `${start.slice(0, 11)}${String(Number(start.slice(11, 13)) + 1).padStart(2, '0')}${start.slice(13)}`,
  description: '',
  kind: 'study',
  availability: 'busy',
  ...extra,
})

/** A plan of one course, `c` («HF LLM»), holding `events`. */
export const planOf = (events: PlanEvent[]): Plan => ({
  meta: {
    title: 'Test',
    version: 1,
    timezone: 'Europe/Minsk',
    generated: '2026-12-01',
    weeklyBudgetHours: 12,
    holidays: [],
    planEnd: '2027-12-31',
  },
  calendars: [{ id: 'c', name: 'Hugging Face: LLM Course', short: 'HF LLM', color: '#2F5BEA', isNew: false }],
  events,
})
