import { expect, test } from 'vitest'

import { newCoursePace, paceForecast } from '../insights/forecast'
import { previewUpdate } from '../protocol/update'
import { sessionBrief } from './brief'
import { applyChange } from './changes'
import {
  fillModuleHours,
  markModuleLine,
  moduleHours,
  parseModules,
  planCourse,
  statedMinutes,
  type CourseInput,
} from './course-plan'
import { parseLocal, toLocalString } from './dates'
import { applyEdits, emptyEdits, parseEdits } from './edits'
import type { Plan, PlanEvent } from './types'

const busy = (uid: string, start: string, end: string, more: Partial<PlanEvent> = {}): PlanEvent => ({
  uid,
  calendar: 'other',
  title: uid,
  start,
  end,
  description: '',
  kind: 'study',
  availability: 'busy',
  ...more,
})

const planOf = (events: PlanEvent[] = [], meta: Partial<Plan['meta']> = {}): Plan => ({
  meta: {
    title: 'Plan',
    version: 1,
    timezone: 'Europe/Minsk',
    generated: '2026-11-25',
    weeklyBudgetHours: 12,
    holidays: [],
    planEnd: '2027-03-01',
    ...meta,
  },
  calendars: [{ id: 'other', name: 'Other', color: '#6b7280', isNew: false }],
  events,
})

const NOW = parseLocal('2026-11-25T09:00')

// Mondays and Wednesdays from Monday Nov 30, two sessions an evening from 19:00.
const input = (more: Partial<CourseInput> = {}): CourseInput => ({
  name: 'Agents Course',
  short: 'Agents',
  color: '#0f8fc4',
  labels: [],
  link: '',
  modules: [{ title: 'Intro', minutes: 150, kind: 'study' }],
  firstDay: '2026-11-30',
  weekdays: [1, 3],
  start: '19:00',
  perDay: 2,
  deadline: null,
  ...more,
})

const slots = (plan: Plan, course: CourseInput) =>
  planCourse(plan, course, NOW).change.sessions.map((s) => `${s.start}–${s.end.slice(11)} ${s.title}`)

test('a Google Skills path copied from its page gives its modules, lengths and labs', () => {
  const text = [
    'Course',
    'Accelerate Agent Development with Antigravity and Agents CLI',
    '33%',
    'course iconCourse',
    'Build with the Managed Agents API on Gemini platform',
    'pace',
    '2 hours 30 minutes',
    'course iconCourse',
    'award_star',
    'Skill badge',
    'Accelerate Development with Antigravity',
    'pace',
    '1 hour 45 minutes',
    'course iconCourse',
    'Upgrade to the Latest Gemini Models',
    'pace',
    '1 hour',
  ].join('\n')
  expect(parseModules(text)).toEqual([
    { title: 'Accelerate Agent Development with Antigravity and Agents CLI', minutes: null, kind: 'study' },
    { title: 'Build with the Managed Agents API on Gemini platform', minutes: 150, kind: 'study' },
    { title: 'Accelerate Development with Antigravity', minutes: 105, kind: 'lab' },
    { title: 'Upgrade to the Latest Gemini Models', minutes: 60, kind: 'study' },
  ])
})

test('one module a line takes its length after a dash, a colon or in brackets', () => {
  const text = [
    '- Intro — 2h 30m',
    'Model Armor: Securing AI Deployments - 90 min',
    'Lab: Deploy an agent — 1.5h',
    'Memory (45m)',
    'Wrap-up',
  ].join('\n')
  expect(parseModules(text)).toEqual([
    { title: 'Intro', minutes: 150, kind: 'study' },
    { title: 'Model Armor: Securing AI Deployments', minutes: 90, kind: 'study' },
    { title: 'Deploy an agent', minutes: 90, kind: 'lab' },
    { title: 'Memory', minutes: 45, kind: 'study' },
    { title: 'Wrap-up', minutes: null, kind: 'study' },
  ])
})

test('Quiz, Test, Тест or Квиз before a title makes a quiz; Exam or Экзамен makes an exam', () => {
  const text = [
    'Quiz: Agents basics — 30m',
    'Тест: Инструменты',
    'Test - Memory',
    'Квиз: Память (15m)',
    'Exam: Professional ML Engineer — 2h',
    'Экзамен — Финал',
    'Testing agents — 1h',
  ].join('\n')
  expect(parseModules(text)).toEqual([
    { title: 'Agents basics', minutes: 30, kind: 'quiz' },
    { title: 'Инструменты', minutes: null, kind: 'quiz' },
    { title: 'Memory', minutes: null, kind: 'quiz' },
    { title: 'Память', minutes: 15, kind: 'quiz' },
    { title: 'Professional ML Engineer', minutes: 120, kind: 'exam' },
    { title: 'Финал', minutes: null, kind: 'exam' },
    { title: 'Testing agents', minutes: 60, kind: 'study' },
  ])
})

test('Laboratorio, Cuestionario and Examen mark a module as well', () => {
  const text = ['Laboratorio: Agente — 2h', 'Cuestionario: Básico', 'Examen - Final'].join('\n')
  expect(parseModules(text).map((module) => [module.title, module.kind])).toEqual([
    ['Agente', 'lab'],
    ['Básico', 'quiz'],
    ['Final', 'exam'],
  ])
})

test('a line is marked with the word of a kind, in place of the word it had, after its bullet', () => {
  expect(markModuleLine('Final — 2h', 'exam', 'Экзамен')).toBe('Экзамен: Final — 2h')
  expect(markModuleLine('- Lab: Deploy — 1h', 'quiz', 'Quiz')).toBe('- Quiz: Deploy — 1h')
  expect(markModuleLine('  Тест: Память', 'study', 'Занятие')).toBe('  Память')
  expect(markModuleLine('Testing agents', 'lab', 'Lab')).toBe('Lab: Testing agents')
  expect(markModuleLine('   ', 'lab', 'Lab')).toBe('   ')
  expect(parseModules(markModuleLine('Final — 2h', 'exam', 'Examen'))).toEqual([
    { title: 'Final', minutes: 120, kind: 'exam' },
  ])
})

test('a quiz and an exam are one session each, as long as the list says or an hour', () => {
  const course = input({
    modules: [
      { title: 'Checks', minutes: 20, kind: 'quiz' },
      { title: 'Final', minutes: 150, kind: 'exam' },
      { title: 'Retake', minutes: null, kind: 'exam' },
    ],
  })
  const sessions = planCourse(planOf(), course, NOW).change.sessions
  expect(sessions.map((s) => [s.title, (parseLocal(s.end) - parseLocal(s.start)) / 3_600_000, s.kind])).toEqual([
    ['Тест: Checks', 1, 'quiz'],
    ['Экзамен: Final', 3, 'exam'],
    ['Экзамен: Retake', 1, 'exam'],
  ])
})

test('a module becomes one-hour sessions rounded up and numbered; a lab is one two-hour block', () => {
  const course = input({
    link: 'https://example.com/course',
    modules: [
      { title: 'Intro', minutes: 150, kind: 'study' },
      { title: 'Badge', minutes: 90, kind: 'lab' },
      { title: 'Recap', minutes: null, kind: 'study' },
    ],
  })
  expect(slots(planOf(), course)).toEqual([
    '2026-11-30T19:00–20:00 Intro (1/3)',
    '2026-11-30T20:00–21:00 Intro (2/3)',
    '2026-12-02T19:00–20:00 Intro (3/3)',
    '2026-12-02T20:00–22:00 Лаба 1: Badge',
    '2026-12-07T19:00–20:00 Recap',
  ])
  const [first] = planCourse(planOf(), course, NOW).change.sessions
  expect(first?.description).toBe('Course: https://example.com/course\nIntro (2 ч 30 мин), часть 1 из 3.')
})

test("a module's goal and link go into every session of it, and the brief reads them back", () => {
  const course = input({
    link: 'https://example.com/course',
    modules: [
      {
        title: 'Intro',
        minutes: 120,
        kind: 'study',
        goal: ' агент отвечает\n на вопрос ',
        link: 'https://example.com/m1',
      },
      { title: 'Badge', minutes: 90, kind: 'lab', goal: 'бейдж получен', link: 'not a link' },
      { title: 'Recap', minutes: null, kind: 'study', goal: '', link: '' },
    ],
  })
  const [one, two, lab, recap] = planCourse(planOf(), course, NOW).change.sessions
  expect(one?.description).toBe(
    'Course: https://example.com/course\nModule: https://example.com/m1\nIntro (2 ч), часть 1 из 2.\nDone: агент отвечает на вопрос',
  )
  expect(two && sessionBrief(two)).toMatchObject({
    moduleUrl: 'https://example.com/m1',
    goal: 'агент отвечает на вопрос',
    part: { index: 2, count: 2 },
  })
  // Only an http(s) address is a link; an empty goal writes no Done line.
  expect(lab?.description).toBe(
    'Course: https://example.com/course\nBadge (1 ч 30 мин): один блок без перерыва.\nDone: бейдж получен',
  )
  expect(recap?.description).toBe('Course: https://example.com/course\nRecap.')
})

test('sessions take only free time, skip holidays and start after the time already gone', () => {
  const plan = planOf([busy('gym', '2026-11-30T19:00', '2026-11-30T20:30')], { holidays: ['2026-12-02'] })
  expect(slots(plan, input({ firstDay: '2026-11-25', weekdays: [1, 3] }))).toEqual([
    '2026-11-25T19:00–20:00 Intro (1/3)',
    '2026-11-25T20:00–21:00 Intro (2/3)',
    '2026-11-30T20:30–21:30 Intro (3/3)',
  ])
  const late = parseLocal('2026-11-25T19:10')
  const [first] = planCourse(planOf(), input({ firstDay: '2026-11-25' }), late).change.sessions
  expect(first?.start).toBe('2026-11-25T19:30')
})

test('sessions go around the busy time they are given (PL-busy-reads)', () => {
  // A weekly 12:00 meeting of a connected calendar, on the Mondays and Wednesdays the course takes.
  const meetings = ['2026-11-30', '2026-12-02', '2026-12-07'].map((day) => ({
    title: 'Планёрка',
    s: parseLocal(`${day}T12:00`),
    e: parseLocal(`${day}T13:00`),
  }))
  const course = input({ start: '12:00', perDay: 1, modules: [{ title: 'Intro', minutes: 240, kind: 'study' }] })
  expect(planCourse(planOf(), course, NOW, meetings).change.sessions.map((s) => s.start)).toEqual([
    '2026-11-30T13:00',
    '2026-12-02T13:00',
    '2026-12-07T13:00',
    '2026-12-09T12:00',
  ])
})

test('sessions keep to the study windows of their day, one past midnight included (PL-course-windows)', () => {
  const studyTime = [
    { day: 1, from: '09:00', to: '10:00' },
    { day: 1, from: '23:00', to: '01:00' },
  ]
  const modules = [{ title: 'Intro', minutes: 360, kind: 'study' as const }]
  // Wednesday has no window: picked all the same, it takes the start time.
  expect(slots(planOf([], { studyTime }), input({ start: '09:00', perDay: 3, modules }))).toEqual([
    '2026-11-30T09:00–10:00 Intro (1/6)',
    '2026-11-30T23:00–00:00 Intro (2/6)',
    '2026-12-01T00:00–01:00 Intro (3/6)',
    '2026-12-02T09:00–10:00 Intro (4/6)',
    '2026-12-02T10:00–11:00 Intro (5/6)',
    '2026-12-02T11:00–12:00 Intro (6/6)',
  ])
})

test('the weekly budget and the day limit hold', () => {
  const plan = planOf([busy('full', '2026-11-30T09:00', '2026-11-30T19:00')], { dayLimit: 11 })
  // Ten hours on Monday leave one under the day limit, and two under the budget of the week.
  expect(slots(plan, input({ modules: [{ title: 'Intro', minutes: 240, kind: 'study' }] }))).toEqual([
    '2026-11-30T19:00–20:00 Intro (1/4)',
    '2026-12-02T19:00–20:00 Intro (2/4)',
    '2026-12-07T19:00–20:00 Intro (3/4)',
    '2026-12-07T20:00–21:00 Intro (4/4)',
  ])
})

test('the deadline comes as the milestone, and what finds no room is counted', () => {
  const course = input({ deadline: '2026-12-20', labels: ['Partner', ' '] })
  const { change, unplaced } = planCourse(planOf(), course, NOW)
  expect(change.labels).toEqual(['Partner'])
  expect(change.sessions.at(-1)).toEqual({
    title: 'Дедлайн: Agents Course',
    start: '2026-12-20T00:00',
    end: '2026-12-20T00:00',
    description: '',
    availability: 'free',
    kind: 'milestone',
  })
  expect(unplaced).toBe(0)
  expect(planCourse(planOf(), input({ weekdays: [] }), NOW).unplaced).toBe(3)
})

test('the change adds the course with no rule broken', () => {
  const plan = planOf([busy('gym', '2026-11-30T19:00', '2026-11-30T20:30')])
  const preview = previewUpdate(plan, [planCourse(plan, input({ deadline: '2026-12-20' }), NOW).change], NOW)
  expect(preview.problem).toBeNull()
  expect(preview.warnings).toEqual([])
  // Every plan has «Личное», the calendar of time away.
  expect(preview.calendars.map((c) => c.name)).toEqual(['Личное', 'Agents Course'])
})

const LANGGRAPH = [
  'AI Agents in LangGraph',
  '  Introduction — 6 мин https://academy.test/intro',
  '  Build an Agent from Scratch — 13 мин',
  '  LangGraph Components — 19 мин',
  '  Agentic Search Tools — 6 мин',
  '  Persistence and Streaming — 9 мин',
  '  Human in the loop — 15 мин',
  '  Essay Writer — 18 мин',
  '  LangChain Resources — 2 мин',
  '  Conclusion — 5 мин',
  '  Тест: Quiz — 10 мин',
].join('\n')

const sessionsOf = (course: Partial<CourseInput>) => planCourse(planOf(), input(course), NOW).change.sessions

test('a line indented under a module is its lesson, and a line may end in its link', () => {
  const [module] = parseModules(LANGGRAPH)
  expect(parseModules(LANGGRAPH)).toHaveLength(1)
  expect(module?.minutes).toBeNull()
  expect(module?.lessons).toHaveLength(10)
  expect(module?.lessons?.[0]).toEqual({
    title: 'Introduction',
    minutes: 6,
    kind: 'study',
    link: 'https://academy.test/intro',
  })
  expect(module?.lessons?.at(-1)).toMatchObject({ title: 'Quiz', minutes: 10, kind: 'quiz' })
  expect(statedMinutes(module ?? { title: '', minutes: null, kind: 'study' })).toBe(103)
})

test('a paste indented as a whole stays a list of modules, and a module may end in its link', () => {
  const modules = parseModules('  Intro — 1h https://academy.test/intro\n  Tools — 30m')
  expect(modules.map((module) => [module.title, module.minutes, module.link, module.lessons])).toEqual([
    ['Intro', 60, 'https://academy.test/intro', undefined],
    ['Tools', 30, undefined, undefined],
  ])
})

test('short lessons of a module pack into the fewest one-hour sessions, spread evenly (IN-pack-hour)', () => {
  const sessions = sessionsOf({ modules: parseModules(LANGGRAPH) })
  expect(sessions.map((s) => [s.title, (parseLocal(s.end) - parseLocal(s.start)) / 3_600_000])).toEqual([
    ['AI Agents in LangGraph (1/2)', 1],
    ['AI Agents in LangGraph (2/2)', 1],
  ])
  // 103 minutes in two sessions: 53 and 50, not 60 and 43.
  const [first] = sessions
  expect(first?.description.split('\n')).toEqual([
    'AI Agents in LangGraph (1 ч 43 мин), часть 1 из 2.',
    'Introduction (6 мин) https://academy.test/intro',
    'Build an Agent from Scratch (13 мин)',
    'LangGraph Components (19 мин)',
    'Agentic Search Tools (6 мин)',
    'Persistence and Streaming (9 мин)',
  ])
})

test('a session never holds lessons of two modules (IN-pack-module)', () => {
  const text = ['Graphs', '  State — 10 мин', '  Edges — 10 мин', 'Tools', '  Calling — 10 мин'].join('\n')
  expect(sessionsOf({ modules: parseModules(text) }).map((s) => s.title)).toEqual(['Graphs', 'Tools'])
})

test('a long lesson is hours of its own, a lab its block, an exam one sitting (IN-pack-long)', () => {
  const text = [
    'Agents',
    '  Intro — 20 мин',
    '  Deep dive — 1 ч 30 мин',
    '  Recap — 20 мин',
    '  Лаба: Build it — 30 мин',
    '  Экзамен: Final — 1 ч 20 мин',
    '  Wrap — 10 мин',
  ].join('\n')
  const sessions = sessionsOf({ modules: parseModules(text) })
  expect(
    sessions.map((s) => [s.title, s.kind ?? 'study', (parseLocal(s.end) - parseLocal(s.start)) / 3_600_000]),
  ).toEqual([
    ['Agents (1/5)', 'study', 1],
    ['Agents (2/5)', 'study', 1],
    ['Agents (3/5)', 'study', 1],
    ['Agents (4/5)', 'study', 1],
    ['Лаба 1: Build it', 'lab', 2],
    ['Экзамен: Final', 'exam', 2],
    ['Agents (5/5)', 'study', 1],
  ])
  expect(sessions[1]?.description).toContain('Deep dive (1 ч 30 мин), часть 1 из 2')
})

test('a module with no stated length is one hour with all its lessons; missing lengths share the rest (IN-pack-unknown)', () => {
  const unknown = sessionsOf({ modules: parseModules('Setup\n  Install\n  Configure') })
  expect(unknown.map((s) => [s.title, s.paced])).toEqual([['Setup', undefined]])
  expect(unknown[0]?.description).toContain('Install\nConfigure')
  const shared = parseModules('Chapter — 1 ч 40 мин\n  Intro — 20 мин\n  Body\n  Practice')
  expect(sessionsOf({ modules: shared }).map((s) => s.title)).toEqual(['Chapter (1/2)', 'Chapter (2/2)'])
})

test('a packed session is titled by its module and lists its lessons after the generated line (IN-pack-titles)', () => {
  const [session] = sessionsOf({
    link: 'https://academy.test/course',
    modules: parseModules('Graphs\n  State — 10 мин https://academy.test/state\n  Тест: Check — 5 мин').map((m) => ({
      ...m,
      goal: 'граф запускается',
    })),
  })
  expect(session?.title).toBe('Graphs')
  expect(session?.description).toBe(
    [
      'Course: https://academy.test/course',
      'Graphs (15 мин).',
      'State (10 мин) https://academy.test/state',
      'Тест: Check (5 мин)',
      'Done: граф запускается',
    ].join('\n'),
  )
  expect(sessionBrief({ title: session?.title ?? '', description: session?.description ?? '' })).toMatchObject({
    moduleMinutes: 15,
    goal: 'граф запускается',
    lines: ['State (10 мин) https://academy.test/state', 'Тест: Check (5 мин)'],
  })
})

test('stated lengths take the pace before they pack, and those sessions are paced (IN-pace-lengths, IN-pace-once)', () => {
  const modules = parseModules('Graphs\n  State — 40 мин\n  Edges — 30 мин\nNotes — 50 мин\nЛаба: Build — 30 мин\nOpen')
  const plain = sessionsOf({ modules })
  expect(plain.map((s) => [s.title, s.paced])).toEqual([
    ['Graphs (1/2)', undefined],
    ['Graphs (2/2)', undefined],
    ['Notes', undefined],
    ['Лаба 1: Build', undefined],
    ['Open', undefined],
  ])
  const slow = sessionsOf({ modules, pace: 1.3 })
  expect(slow.map((s) => [s.title, s.paced])).toEqual([
    ['Graphs (1/2)', true],
    ['Graphs (2/2)', true],
    ['Notes (1/2)', true],
    ['Notes (2/2)', true],
    ['Лаба 1: Build', undefined],
    ['Open', undefined],
  ])
  expect(plain.map((s) => s.stated)).toEqual([40, 30, 50, undefined, undefined])
  expect(slow.map((s) => s.stated)).toEqual([40, 30, 25, 25, undefined, undefined])
  const quick = sessionsOf({ modules, pace: 0.8 })
  expect(quick.map((s) => s.title)).toEqual(['Graphs', 'Notes', 'Лаба 1: Build', 'Open'])
  expect(moduleHours(modules[0] ?? { title: '', minutes: null, kind: 'study' }, 0.8)).toBe(1)
})

const loggedAt = (uid: string, start: string): PlanEvent =>
  busy(uid, start, start.replace('T10', 'T11'), { calendar: 'old', done: true, actual: 78 })

test('a course planned at its pace keeps its planned finish in the forecast (IN-pace-once)', () => {
  const course = planCourse(planOf(), input({ modules: parseModules('Notes — 50 мин\nMore — 50 мин'), pace: 1.3 }), NOW)
  const logged = ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06', '2026-11-09'].map((day, i) =>
    loggedAt(`old-${i}`, `${day}T10:00`),
  )
  const base = {
    ...planOf(logged),
    calendars: [...planOf().calendars, { id: 'old', name: 'Old', color: '#111111', isNew: false }],
  }
  const plan = applyEdits(base, applyChange(base, emptyEdits(), course.change, NOW)).plan
  const id = plan.calendars.find((c) => c.name === 'Agents Course')?.id ?? ''
  const forecast = paceForecast(plan, NOW, id)
  expect(forecast.basis).toBe('all')
  expect(forecast.remaining).toBe(4)
  expect(forecast.needed).toBeCloseTo((100 / 60) * 1.3)
  expect(forecast.finish).toBe(forecast.planned)
})

/** Four 50-minute modules planned at ×1.3: eight one-hour sessions for 260 minutes of work. */
const pacedCourse = () => {
  const modules = parseModules(['One', 'Two', 'Three', 'Four'].map((title) => `${title} — 50 мин`).join('\n'))
  const course = planCourse(planOf(), input({ modules, pace: 1.3, perDay: 1 }), NOW)
  const base = planOf()
  // Read back as the planner reads its file of edits.
  const added = parseEdits(structuredClone(applyChange(base, emptyEdits(), course.change, NOW)))
  const plan = applyEdits(base, added).plan
  const id = plan.calendars.find((c) => c.name === 'Agents Course')?.id ?? ''
  const sessions = plan.events.filter((e) => e.calendar === id).toSorted((a, b) => a.start.localeCompare(b.start))
  /** The first `count` sessions done, each taking its stated minutes times `ratio` */
  const loggedEdits = (count: number, ratio: number) =>
    sessions
      .slice(0, count)
      .reduce(
        (edits, e) =>
          applyChange(
            base,
            edits,
            { type: 'event.patch', uid: e.uid, patch: { done: true, actual: Math.round((e.stated ?? 60) * ratio) } },
            NOW,
          ),
        added,
      )
  const logged = (count: number, ratio: number) => applyEdits(base, loggedEdits(count, ratio)).plan
  return { id, base, sessions, logged, loggedEdits }
}

test('a paced course logged at its pace measures that pace again, not its rounded hours (IN-pace-pool)', () => {
  const { sessions, logged } = pacedCourse()
  expect(sessions).toHaveLength(8)
  expect(sessions.map((e) => e.stated)).toEqual(Array.from({ length: 8 }, () => 25))
  expect(newCoursePace(logged(6, 1.3), NOW).pace).toBeCloseTo(1.3, 1)
})

test('a paced course with a pool of its own needs its stated length at that pool (IN-pace-once)', () => {
  const { id, logged } = pacedCourse()
  const forecast = paceForecast(logged(6, 2), NOW, id)
  expect(forecast.basis).toBe('course')
  expect(forecast.remaining).toBe(2)
  expect(forecast.needed).toBeCloseTo((50 / 60) * 2, 1)
})

test('hours a module write a length into every module line without one, before its link (IN-hours-fill)', () => {
  const text = [
    'Setup https://hf.co/learn/c/chapter0/1',
    '  Introduction https://hf.co/learn/c/chapter0/1',
    'Transformers — 2 ч',
    'Лаба: Build',
    'Timed lessons',
    '  One — 20 мин',
    '  Two — 30 мин',
    'Bare',
  ].join('\n')
  expect(fillModuleHours(text, 7)).toBe(
    [
      'Setup — 7 ч https://hf.co/learn/c/chapter0/1',
      '  Introduction https://hf.co/learn/c/chapter0/1',
      'Transformers — 2 ч',
      'Лаба: Build',
      'Timed lessons',
      '  One — 20 мин',
      '  Two — 30 мин',
      'Bare — 7 ч',
    ].join('\n'),
  )
  const modules = parseModules(fillModuleHours(text, 1.5))
  expect(modules.map((module) => statedMinutes(module))).toEqual([90, 120, null, 50, 90])
  expect(modules[0]?.link).toBe('https://hf.co/learn/c/chapter0/1')
  expect(fillModuleHours(text, 0)).toBe(text)
})

test('a paced session split into sittings counts its stated minutes once in the forecast (IN-pace-once)', () => {
  const { id, base, sessions, loggedEdits } = pacedCourse()
  const edits = loggedEdits(6, 2)
  const whole = paceForecast(applyEdits(base, edits).plan, NOW, id)
  const last = sessions.at(-1)
  if (!last) throw new Error('a last session')
  const middle = toLocalString(parseLocal(last.start) + 30 * 60_000)
  const parts = [
    { start: last.start, end: middle },
    { start: middle, end: last.end },
  ]
  const split = applyChange(base, edits, { type: 'event.split', uid: last.uid, parts }, NOW)
  const forecast = paceForecast(applyEdits(base, split).plan, NOW, id)
  expect(forecast.remaining).toBe(whole.remaining)
  expect(forecast.needed).toBeCloseTo(whole.needed)
})
