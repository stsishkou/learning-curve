import { dowShort, fmtDay, fmtHours } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import {
  DAY,
  LABEL_MAX,
  cleanLabel,
  fillModuleHours,
  markModuleLine,
  moduleHours,
  nowMinsk,
  parseLocal,
  parseModules,
  planCourse,
  planLabels,
  sameLabel,
  statedMinutes,
  ymd,
  type BusyBlock,
  type CourseInput,
  type CourseModule,
  type NewSession,
  type Plan,
  type PlanChange,
  type KindChoice,
  type SessionKind,
} from '@lc/plan-domain'
import { courseRoom, newCoursePace, type CourseRoom, type NewCoursePace } from '@lc/plan-domain/insights'
import { draftLinks, draftText, type CourseDraft, type IntakeAnswer } from '@lc/plan-domain/intake'
import { previewUpdate, type UpdatePreview } from '@lc/plan-domain/protocol'
import { defaultStudyHours } from '@lc/plan-domain/rebalance'
import { Button, FIELD, INPUT, Modal, TriangleAlert } from '@lc/ui'
import { useDeferredValue, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type SubmitEvent } from 'react'

import { useKept, usePlaceBusy, type PlaceBusy } from '../../../shared/lib'
import { DateField, RuleWarningList, TimeField } from '../../../shared/ui'
import { markLines, type MarkedLines } from '../model/mark-lines'
import { PACE_MAX, PACE_MIN, PACE_STEP, paceOf, paceValue, roundPace } from '../model/pace'
import { freeColor } from '../model/palette'
import { CourseReadStatus, type ReadState } from './CourseRead'
import { CourseRoomNote } from './CourseRoomNote'
import { ModuleGoals, type ModuleAim } from './ModuleGoals'
import { PasteSyllabus } from './PasteSyllabus'

interface Props {
  /** The whole plan, hidden calendars included: their sessions are still planned, so the course keeps clear of them */
  plan: Plan
  /** Minsk wall-clock ms; null before the clock is known */
  now: number | null
  open: boolean
  /** Stores the changes in order, rejecting with the reason */
  onApply: (changes: PlanChange[]) => Promise<void>
  /** After the course is stored, with the start of its first session */
  onAdded?: ((start: string) => void) | undefined
  onClose: () => void
  /** Reads a course's address into a draft, storing nothing; absent, the form has no **Заполнить по ссылке** */
  intake?: ((url: string) => Promise<IntakeAnswer>) | undefined
  /** Reads the busy time of the person's calendars the sessions go around; absent, they go around the plan alone */
  around?: PlaceBusy | undefined
}

// Shown only once the person has left a field with a wrong value or submitted it.
const CHECKED = `${INPUT} user-invalid:border-today`
const CHIP =
  'inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-full border border-line-soft px-3 text-[0.8125rem] text-muted tabular-nums hover:text-ink has-checked:border-focus has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus'
const WARN = 'flex items-start gap-2 text-[0.8125rem]/[1.45] text-today-ink'
const MARK =
  'inline-flex min-h-8 items-center rounded-full border border-line-soft px-3 text-[0.8125rem] text-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus max-md:min-h-11'
// The checkpoints first, then the plain session that takes a mark off.
const MARKS: readonly SessionKind[] = ['lab', 'quiz', 'exam', 'study']
const KIND_NAMES: Record<KindChoice, () => string> = {
  study: m.kind_option_study,
  lab: m.kind_option_lab,
  quiz: m.kind_option_quiz,
  exam: m.kind_option_exam,
  personal: m.kind_option_personal,
}
/** The word a mark writes in front of a line: one `parseModules` reads in every language */
const KEYWORDS: Record<SessionKind, () => string> = {
  study: () => '',
  lab: m.course_keyword_lab,
  quiz: m.course_keyword_quiz,
  exam: m.course_keyword_exam,
}
// Monday first, as the week grid shows it; the numbers are `weekday()`'s, 0 Sunday … 6 Saturday.
const WEEK: readonly number[] = [1, 2, 3, 4, 5, 6, 0]
const WORKDAYS: readonly number[] = [1, 2, 3, 4, 5]
const PER_DAY: readonly number[] = [1, 2, 3]
const A_MONDAY = parseLocal('2026-11-30T00:00')
const dayName = (weekday: number) => dowShort(A_MONDAY + ((weekday + 6) % 7) * DAY)
const DAY_FORMAT = /^\d{4}-\d{2}-\d{2}$/
const TIME_FORMAT = /^\d{2}:\d{2}$/
/** How many weeks of busy time are read at a time for the sessions, up to the year `planCourse` looks through */
const READ_WEEKS = 8
const MAX_WEEKS = 56
const NO_AIM: ModuleAim = { goal: '', link: '' }
/** The days the plan studies on, picked at first; Monday to Friday for a plan that names no study time */
const studyDays = ({ meta }: Plan) =>
  meta.studyTime?.length ? [...new Set(meta.studyTime.map((w) => w.day))] : WORKDAYS
/** The start offered: when the earliest study window opens, else the hour the sessions keep */
const firstStart = (plan: Plan) =>
  plan.meta.studyTime?.map((w) => w.from).toSorted((a, b) => a.localeCompare(b))[0] ?? defaultStudyHours(plan).from
const numberIn = (text: string) => Number(text.trim().replace(',', '.'))

function hostOf(address: string): string {
  try {
    return new URL(address).hostname
  } catch {
    return address
  }
}

interface Outcome {
  /** What Add stores: the course, and the sessions of others it goes before */
  changes: PlanChange[]
  sessions: NewSession[]
  unplaced: number
  /** Why it ends after its deadline as laid out behind the other courses; null when it does not */
  room: CourseRoom | null
  /** The end of the last session it lays down or moves, `YYYY-MM-DDTHH:MM` */
  reaches: string
}

/** The course behind the others, or before them when the person asked for it and it can go there. */
function layOut(plan: Plan, input: CourseInput, now: number, busy: BusyBlock[], goesFirst: boolean): Outcome {
  const behind = planCourse(plan, input, now, busy)
  const room = courseRoom(plan, input, behind, now, busy)
  const first = goesFirst ? room?.first : null
  const { change, unplaced } = first?.course ?? behind
  const moves = first?.moves ?? []
  const sessions = change.sessions.filter((s) => s.kind !== 'milestone')
  return {
    changes: moves.length ? [change, { type: 'events.move', moves }] : [change],
    sessions,
    unplaced,
    room,
    reaches: [...sessions, ...moves].reduce((end, s) => (s.end > end ? s.end : end), ''),
  }
}

/** A whole course from its pasted module list: its sessions placed in free time, shown before anything is added. */
export function NewCourseDialog({ open, now, ...form }: Props) {
  const kept = useKept(open ? true : null, () => true)
  return kept.value && <CourseForm key={kept.generation} open={kept.open} now={now ?? nowMinsk()} {...form} />
}

function CourseForm({
  plan,
  now,
  open,
  onApply,
  onAdded,
  onClose,
  intake,
  around,
}: Omit<Props, 'now'> & { now: number }) {
  const ids = useId()
  const formId = useId()
  const known = useMemo<string[]>(() => planLabels(plan).map((label) => label.name), [plan])
  const [name, setName] = useState('')
  const [short, setShort] = useState('')
  const [color, setColor] = useState(() => freeColor(plan))
  const [picked, setPicked] = useState<string[]>([])
  const [another, setAnother] = useState('')
  const [link, setLink] = useState('')
  const [text, setText] = useState('')
  const [aims, setAims] = useState<Readonly<Record<string, ModuleAim>>>({})
  const modulesField = useRef<HTMLTextAreaElement>(null)
  // Where the caret goes back once a mark has changed the text
  const marked = useRef<MarkedLines | null>(null)
  const [firstDay, setFirstDay] = useState(() => ymd(now + DAY))
  const [weekdays, setWeekdays] = useState<readonly number[]>(() => studyDays(plan))
  const [start, setStart] = useState(() => firstStart(plan))
  const [perDay, setPerDay] = useState(1)
  const [deadline, setDeadline] = useState('')
  const [goesFirst, setGoesFirst] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [read, setRead] = useState<ReadState>({ kind: 'idle' })
  const [pasting, setPasting] = useState(false)
  // A press of Cancel, or a newer read, leaves the answer of an older one unused.
  const readCount = useRef(0)
  const [hoursEach, setHoursEach] = useState('')
  const offered = useMemo<NewCoursePace>(() => newCoursePace(plan, now), [plan, now])
  const [paceText, setPaceText] = useState(() => paceValue(offered.pace))
  const pace = paceOf(paceText) ?? roundPace(offered.pace)

  const listed = useMemo<CourseModule[]>(() => parseModules(text), [text])
  const modules = useMemo<CourseModule[]>(
    () =>
      listed.map((module) => {
        const aim = aims[module.title]
        // A link typed for the module wins over one at the end of its line; an empty field leaves that one.
        return aim ? { ...module, goal: aim.goal, link: aim.link.trim() || module.link } : module
      }),
    [listed, aims],
  )
  const taken = plan.calendars.some((c) => c.name.trim().toLowerCase() === name.trim().toLowerCase())
  const input = useMemo<CourseInput>(() => {
    const extra = cleanLabel(another)
    // A known label keeps its spelling, so a different case does not start a second one in the filter.
    const typed =
      extra && !picked.some((label) => sameLabel(label, extra)) ? [known.find((k) => sameLabel(k, extra)) ?? extra] : []
    return {
      name,
      short,
      color,
      labels: [...picked, ...typed],
      link,
      modules,
      firstDay,
      weekdays: [...weekdays],
      start,
      perDay,
      deadline: DAY_FORMAT.test(deadline) ? deadline : null,
      pace,
    }
  }, [name, short, color, picked, another, known, link, modules, firstDay, weekdays, start, perDay, deadline, pace])
  // Typing in the module list stays quick: the sessions are placed again once the typing pauses.
  const shown = useDeferredValue(input)
  // The busy time is read from the first day for as far as the sessions reach, and further once they reach past it.
  const opening = DAY_FORMAT.test(shown.firstDay) ? parseLocal(`${shown.firstDay}T00:00`) : null
  const [reach, setReach] = useState({ opening, weeks: READ_WEEKS })
  const weeks = reach.opening === opening ? reach.weeks : READ_WEEKS
  const end = opening === null ? 0 : opening + weeks * 7 * DAY
  const placing = usePlaceBusy(around, opening ?? 0, end)
  const outcome = useMemo<(Outcome & { preview: UpdatePreview }) | null>(() => {
    if (!shown.name.trim() || !shown.modules.length) return null
    if (!DAY_FORMAT.test(shown.firstDay) || !TIME_FORMAT.test(shown.start)) return null
    const laid = layOut(plan, shown, now, placing.blocks, goesFirst)
    return { ...laid, preview: previewUpdate(plan, laid.changes, now) }
  }, [plan, shown, now, placing.blocks, goesFirst])
  const reaches = outcome?.reaches
  const further =
    around !== undefined &&
    reaches !== undefined &&
    reaches !== '' &&
    weeks < MAX_WEEKS &&
    parseLocal(reaches) >= end - DAY
  useEffect(() => {
    if (further) setReach({ opening, weeks: weeks + READ_WEEKS })
  }, [further, opening, weeks])
  const hours = modules.reduce((sum, module) => sum + moduleHours(module, pace), 0)
  const lessons = modules.reduce((sum, module) => sum + (module.lessons?.length ?? 0), 0)
  const stated = modules.some((module) => statedMinutes(module) !== null)
  const labs = modules.filter((module) => module.kind === 'lab').length
  const quizzes = modules.filter((module) => module.kind === 'quiz').length
  const exams = modules.filter((module) => module.kind === 'exam').length
  const unknown = modules.filter((module) => module.kind !== 'lab' && statedMinutes(module) === null).length
  const reading = read.kind === 'reading'
  const rate = read.kind === 'done' ? read.draft.rate : null
  // What the paste path answered shows under it; a read of the link shows under the link.
  const pasted = (read.kind === 'ask' || read.kind === 'done') && read.draft.provider === 'pasted'
  const each = numberIn(hoursEach)
  const placed = !placing.reading && !further
  const ready =
    outcome !== null && outcome.sessions.length > 0 && outcome.preview.problem === null && !taken && !busy && placed

  function toggleDay(day: number) {
    setWeekdays((days) => (days.includes(day) ? days.filter((d) => d !== day) : [...days, day]))
  }

  function toggleLabel(label: string) {
    setPicked((labels) => (labels.includes(label) ? labels.filter((l) => l !== label) : [...labels, label]))
  }

  // The button took the focus: the list gets it back, with the caret where the person left it.
  useLayoutEffect(() => {
    const field = modulesField.current
    const at = marked.current
    if (!field || !at) return
    marked.current = null
    field.focus()
    field.setSelectionRange(at.start, at.end)
  }, [text])

  function mark(kind: SessionKind) {
    const field = modulesField.current
    if (!field) return
    const word = KEYWORDS[kind]()
    const next = markLines(text, field.selectionStart, field.selectionEnd, (line) => markModuleLine(line, kind, word))
    if (next.text === text) {
      field.focus()
      return
    }
    marked.current = next
    setText(next.text)
  }

  // Esc stops a read that runs; the dialog closes on it only when none does.
  useEffect(() => {
    if (!reading) return undefined
    const stop = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      cancelRead()
    }
    window.addEventListener('keydown', stop, true)
    return () => window.removeEventListener('keydown', stop, true)
  }, [reading])

  async function readLink() {
    const address = link.trim()
    if (!intake || !address) return
    readCount.current += 1
    const mine = readCount.current
    setRead({ kind: 'reading', host: hostOf(address) })
    try {
      const answer = await intake(address)
      if (mine !== readCount.current) return
      if (answer.kind !== 'draft') setRead({ kind: 'answer', answer })
      // What is in the list now, typed while the page was read too, is asked about before it goes.
      else if (modulesField.current?.value.trim()) setRead({ kind: 'ask', draft: answer.draft })
      else fill(answer.draft)
    } catch {
      if (mine === readCount.current) setRead({ kind: 'error' })
    }
  }

  function pasteDraft(draft: CourseDraft, again: boolean) {
    readCount.current += 1
    if (!again && modulesField.current?.value.trim()) setRead({ kind: 'ask', draft })
    else fill(draft)
  }

  function cancelRead() {
    readCount.current += 1
    setRead({ kind: 'idle' })
  }

  function fill(draft: CourseDraft) {
    setText(draftText(draft, { lab: KEYWORDS.lab(), quiz: KEYWORDS.quiz(), exam: KEYWORDS.exam() }))
    setName((own) => (own.trim() ? own : (draft.name ?? own)))
    const links = draftLinks(draft)
    setAims((sofar) => {
      const next = { ...sofar }
      for (const [title, url] of Object.entries(links)) {
        const aim = next[title] ?? NO_AIM
        if (!aim.link.trim()) next[title] = { ...aim, link: url }
      }
      return next
    })
    if (draft.rate) setHoursEach(String(Math.round(draft.rate.hours * 2) / 2))
    setRead({ kind: 'done', draft })
  }

  async function submit(e: SubmitEvent) {
    e.preventDefault()
    if (taken || !weekdays.length) return
    if (!placed) return
    const { changes, sessions } = layOut(plan, input, now, placing.blocks, goesFirst)
    const [first] = sessions
    if (!first) return
    setBusy(true)
    try {
      await onApply(changes)
      onAdded?.(first.start)
      onClose()
    } catch (err) {
      setError(m.save_failed({ reason: err instanceof Error ? err.message : String(err) }))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      size="wide"
      title={m.new_course()}
      closeLabel={m.close()}
      meta={m.course_hint()}
      footer={
        <>
          <Button type="button" onClick={onClose}>
            {m.cancel()}
          </Button>
          <Button primary type="submit" form={formId} disabled={!ready}>
            {m.course_add()}
          </Button>
        </>
      }
      onClose={onClose}
    >
      <form id={formId} className="grid gap-4" onSubmit={(e) => void submit(e)}>
        <div className="grid items-start gap-4 md:grid-cols-2">
          <div className={FIELD}>
            <label htmlFor={`${ids}-name`}>{m.course_name()}</label>
            <div className="flex gap-2">
              <input
                type="color"
                className="size-[42px] flex-none cursor-pointer rounded-lg border border-line bg-surface-2 p-1"
                aria-label={m.field_color()}
                value={color}
                onChange={(e) => setColor(e.target.value)}
              />
              <input
                id={`${ids}-name`}
                name="name"
                className={`${CHECKED} min-w-0 flex-1`}
                required
                autoComplete="off"
                enterKeyHint="next"
                value={name}
                aria-invalid={taken}
                aria-describedby={taken ? `${ids}-taken` : undefined}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            {taken && (
              <p id={`${ids}-taken`} className="text-today-ink">
                {m.course_name_taken()}
              </p>
            )}
          </div>
          <div className={FIELD}>
            <label htmlFor={`${ids}-short`}>{m.course_short()}</label>
            <input
              id={`${ids}-short`}
              name="short"
              className={INPUT}
              autoComplete="off"
              enterKeyHint="next"
              placeholder={name.trim() || undefined}
              value={short}
              aria-describedby={`${ids}-short-hint`}
              onChange={(e) => setShort(e.target.value)}
            />
            <p id={`${ids}-short-hint`}>{m.course_short_hint({ short: short.trim() || name.trim() || '…' })}</p>
          </div>
          <div className={FIELD}>
            <label htmlFor={`${ids}-link`}>{m.course_link()}</label>
            <div className="flex flex-col gap-2 md:flex-row">
              <input
                id={`${ids}-link`}
                name="link"
                type="url"
                inputMode="url"
                className={`${CHECKED} min-w-0 flex-1`}
                autoComplete="off"
                enterKeyHint="next"
                placeholder="https://"
                value={link}
                aria-describedby={`${ids}-link-hint`}
                onChange={(e) => setLink(e.target.value)}
              />
              {intake && (
                <Button
                  type="button"
                  className="flex-none"
                  disabled={!reading && !link.trim()}
                  onClick={reading ? cancelRead : () => void readLink()}
                >
                  {reading ? m.course_read_cancel() : m.course_read()}
                </Button>
              )}
            </div>
            <p id={`${ids}-link-hint`}>{intake ? m.course_link_read_hint() : m.course_link_hint()}</p>
            {!pasted && (
              <CourseReadStatus
                state={read}
                onReplace={fill}
                onKeep={() => setRead({ kind: 'idle' })}
                onPaste={() => setPasting(true)}
              />
            )}
          </div>
          <fieldset className={FIELD}>
            <legend className="mb-1">{m.labels()}</legend>
            <div className="flex flex-wrap items-center gap-1.5">
              {known.map((label) => (
                <label key={label} className={CHIP}>
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={picked.includes(label)}
                    onChange={() => toggleLabel(label)}
                  />
                  {label}
                </label>
              ))}
              <input
                className="h-8 w-40 min-w-0 rounded-full border border-dashed border-line bg-surface px-3 text-[0.8125rem] text-ink outline-none focus-visible:border-focus"
                aria-label={m.course_new_label()}
                placeholder={m.course_new_label()}
                maxLength={LABEL_MAX}
                autoComplete="off"
                enterKeyHint="next"
                value={another}
                onChange={(e) => setAnother(e.target.value)}
              />
            </div>
          </fieldset>
        </div>

        <PasteSyllabus open={pasting} onOpenChange={setPasting} link={link} onDraft={pasteDraft} />
        {pasted && <CourseReadStatus state={read} onReplace={fill} onKeep={() => setRead({ kind: 'idle' })} />}

        <div className={FIELD}>
          <label htmlFor={`${ids}-modules`}>{m.course_modules()}</label>
          <textarea
            ref={modulesField}
            id={`${ids}-modules`}
            name="modules"
            // Grows with the pasted list up to a point, then scrolls; a fixed height where `field-sizing` is unknown.
            className={`${CHECKED} field-sizing-content max-h-[16lh] min-h-[6lh] w-full resize-y text-[0.875rem]/[1.45]`}
            required
            rows={6}
            spellCheck={false}
            placeholder={m.course_modules_placeholder()}
            value={text}
            aria-busy={reading}
            aria-describedby={`${ids}-modules-hint ${ids}-modules-parsed`}
            onChange={(e) => setText(e.target.value)}
          />
          <div
            role="group"
            aria-labelledby={`${ids}-mark`}
            className="flex flex-wrap items-center gap-1.5 text-[0.8125rem]"
          >
            <span id={`${ids}-mark`} className="mr-1">
              {m.course_mark_line()}
            </span>
            {MARKS.map((kind) => (
              <button key={kind} type="button" className={MARK} onClick={() => mark(kind)}>
                {KIND_NAMES[kind]()}
              </button>
            ))}
          </div>
          <p id={`${ids}-modules-hint`}>{m.course_modules_hint()}</p>
          <p id={`${ids}-modules-parsed`} className="text-ink tabular-nums">
            {modules.length > 0 &&
              [
                [
                  m.course_modules_count({ count: modules.length }),
                  lessons ? m.course_lessons_count({ count: lessons }) : '',
                  fmtHours(hours),
                ]
                  .filter(Boolean)
                  .join(', '),
                labs ? m.course_labs({ count: labs }) : '',
                quizzes ? m.course_quizzes({ count: quizzes }) : '',
                exams ? m.course_exams({ count: exams }) : '',
                unknown ? m.course_unknown({ count: unknown }) : '',
              ]
                .filter(Boolean)
                .join(' · ')}
          </p>
          {unknown > 0 && (
            <div className="grid gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor={`${ids}-hours-each`}>{m.course_hours_each()}</label>
                <input
                  id={`${ids}-hours-each`}
                  type="number"
                  inputMode="decimal"
                  min={0.5}
                  max={40}
                  step={0.5}
                  className={`${INPUT} w-20`}
                  value={hoursEach}
                  aria-describedby={rate ? `${ids}-rate` : undefined}
                  onChange={(e) => setHoursEach(e.target.value)}
                />
                <Button
                  type="button"
                  disabled={!(each > 0)}
                  onClick={() => setText((own) => fillModuleHours(own, each))}
                >
                  {m.course_hours_fill({ count: unknown })}
                </Button>
              </div>
              {rate && <p id={`${ids}-rate`}>{m.course_hours_quote({ quote: rate.quote })}</p>}
            </div>
          )}
          {stated && (
            <div className="grid gap-1">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <label htmlFor={`${ids}-pace`}>{m.course_pace()}</label>
                <span className="inline-flex items-center gap-1">
                  <span aria-hidden>×</span>
                  <input
                    id={`${ids}-pace`}
                    type="number"
                    inputMode="decimal"
                    min={PACE_MIN}
                    max={PACE_MAX}
                    step={PACE_STEP}
                    className={`${CHECKED} w-20 tabular-nums`}
                    value={paceText}
                    aria-describedby={`${ids}-pace-hint`}
                    onChange={(e) => setPaceText(e.target.value)}
                  />
                </span>
              </div>
              <p id={`${ids}-pace-hint`}>
                {offered.basis === 'all'
                  ? m.course_pace_all({ count: offered.logged, minutes: Math.round(offered.pace * 60) })
                  : m.course_pace_plan({ count: offered.logged })}
                {Math.abs(pace - roundPace(offered.pace)) > PACE_STEP / 2 && ` ${m.course_pace_own()}`}
              </p>
            </div>
          )}
        </div>

        {listed.length > 0 && (
          <ModuleGoals
            modules={listed}
            aims={aims}
            onChange={(title, aim) => setAims((sofar) => ({ ...sofar, [title]: aim }))}
          />
        )}

        <div className="grid grid-cols-2 items-start gap-4 md:grid-cols-4">
          <DateField
            className={FIELD}
            label={m.course_first_day()}
            required
            min={ymd(now)}
            value={firstDay}
            onChange={setFirstDay}
          />
          <TimeField className={FIELD} label={m.course_start()} required step={30} value={start} onChange={setStart} />
          <div className={FIELD}>
            <DateField
              className="contents"
              label={m.course_deadline()}
              min={firstDay}
              value={deadline}
              aria-describedby={`${ids}-deadline-hint`}
              onChange={setDeadline}
            />
            <p id={`${ids}-deadline-hint`}>{m.course_deadline_hint()}</p>
          </div>
          <fieldset className={FIELD}>
            <legend className="mb-1">{m.course_per_day()}</legend>
            <div className="flex flex-wrap gap-1.5">
              {PER_DAY.map((count) => (
                <label key={count} className={CHIP}>
                  <input
                    type="radio"
                    name="perDay"
                    className="sr-only"
                    value={count}
                    checked={perDay === count}
                    onChange={() => setPerDay(count)}
                  />
                  {count}
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        <fieldset className={FIELD} aria-describedby={weekdays.length ? undefined : `${ids}-no-days`}>
          <legend className="mb-1">{m.course_days()}</legend>
          <div className="flex flex-wrap gap-1.5">
            {WEEK.map((day) => (
              <label key={day} className={CHIP}>
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={weekdays.includes(day)}
                  onChange={() => toggleDay(day)}
                />
                {dayName(day)}
              </label>
            ))}
          </div>
          {!weekdays.length && (
            <p id={`${ids}-no-days`} className="text-today-ink">
              {m.course_no_days()}
            </p>
          )}
        </fieldset>

        <section aria-labelledby={`${ids}-preview`} className="grid gap-2.5 rounded-xl border border-line-soft p-3.5">
          <h3 id={`${ids}-preview`} className="text-[0.8125rem] font-semibold">
            {m.course_preview()}
          </h3>
          {outcome === null ? (
            <p className="text-[0.8125rem] text-muted">{m.course_empty()}</p>
          ) : (
            <CoursePreview
              outcome={outcome}
              plan={plan}
              input={shown}
              goesFirst={goesFirst}
              onGoesFirst={setGoesFirst}
            />
          )}
        </section>

        {error && (
          <p className="text-[0.8125rem] text-today-ink" role="alert">
            {error}
          </p>
        )}
      </form>
    </Modal>
  )
}

function CoursePreview(props: {
  outcome: Outcome & { preview: UpdatePreview }
  plan: Plan
  input: CourseInput
  goesFirst: boolean
  onGoesFirst: (first: boolean) => void
}) {
  const { outcome, plan, input, goesFirst, onGoesFirst } = props
  const { sessions, preview, unplaced, room } = outcome
  const first = sessions.at(0)
  const last = sessions.at(-1)
  const hours = sessions.reduce((sum, s) => sum + (parseLocal(s.end) - parseLocal(s.start)) / 3_600_000, 0)
  // Every session past the deadline breaks the same rule: one line says it, not one a session.
  const late = preview.warnings.filter((w) => w.rule === 'deadline').length
  const warnings = preview.warnings.filter((w) => w.rule !== 'deadline')
  const waited = first !== undefined && parseLocal(first.start) >= parseLocal(`${input.firstDay}T00:00`) + 7 * DAY
  return (
    <>
      {first && last && (
        <p className="text-[0.84375rem] tabular-nums">
          {m.course_sessions({ count: sessions.length })} · {fmtHours(hours)} · {fmtDay(parseLocal(first.start))} –{' '}
          {fmtDay(parseLocal(last.start))}
        </p>
      )}
      {waited && (
        <p className="text-[0.8125rem]/[1.45] text-muted">
          {m.course_starts_late({ day: fmtDay(parseLocal(first.start)) })}
        </p>
      )}
      {late > 0 && input.deadline && (
        <p className={WARN}>
          <TriangleAlert size={15} aria-hidden className="mt-0.5 flex-none" />
          {m.course_after_deadline({ count: late, day: fmtDay(parseLocal(`${input.deadline}T00:00`)) })}
        </p>
      )}
      {unplaced > 0 && (
        <p className={WARN}>
          <TriangleAlert size={15} aria-hidden className="mt-0.5 flex-none" />
          {m.course_unplaced({ count: unplaced })}
        </p>
      )}
      {room && <CourseRoomNote room={room} checked={goesFirst} onChange={onGoesFirst} />}
      {preview.problem && (
        <p className={WARN}>
          <TriangleAlert size={15} aria-hidden className="mt-0.5 flex-none" />
          {preview.problem.message}
        </p>
      )}
      {preview.overBudget.length > 0 && (
        <p className={WARN}>
          <TriangleAlert size={15} aria-hidden className="mt-0.5 flex-none" />
          {m.ai_over_budget({
            budget: fmtHours(plan.meta.weeklyBudgetHours),
            weeks: preview.overBudget
              .map((w) => `${fmtDay(parseLocal(`${w.week}T00:00`))} (${fmtHours(w.hours)})`)
              .join(', '),
          })}
        </p>
      )}
      <RuleWarningList warnings={warnings} />
      {sessions.length > 0 && (
        <ol
          className="grid max-h-72 gap-y-1.5 overflow-y-auto text-[0.8125rem] tabular-nums md:grid-cols-[auto_auto_minmax(0,1fr)] md:gap-x-3 md:gap-y-1"
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a long course scrolls here, with no control to reach it by
          tabIndex={0}
        >
          {sessions.map((s) => (
            <li
              key={s.start}
              className="flex flex-wrap items-baseline gap-x-2 md:col-span-3 md:grid md:grid-cols-subgrid"
            >
              <span className="whitespace-nowrap text-muted">{fmtDay(parseLocal(s.start))}</span>
              <span className="whitespace-nowrap text-muted">
                {s.start.slice(11)}–{s.end.slice(11)}
              </span>
              <span className="w-full min-w-0 break-words md:w-auto">
                {s.title}
                {s.kind && s.kind !== 'study' && s.kind !== 'milestone' && s.kind !== 'routine' && (
                  <em className="ml-1.5 rounded-md bg-surface-2 px-1.5 py-px text-[0.75rem] text-muted not-italic">
                    {KIND_NAMES[s.kind]()}
                  </em>
                )}
              </span>
            </li>
          ))}
        </ol>
      )}
    </>
  )
}
