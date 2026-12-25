import { MIN_LOGGED } from '../core/accuracy'
import { goalOf } from '../core/brief'
import { finishedCourseIds } from '../core/course-life'
import { DAY, mondayOf, startOfDay, weekday, ymd } from '../core/dates'
import { isSystemCalendar } from '../core/kinds'
import { isSession, plannedHours } from '../core/progress'
import { queueOrder } from '../core/queue'
import { studyTimeOf } from '../core/study-time'
import type { Plan, PlanEvent } from '../core/types'
import { weekBudget, weeklyHours } from '../core/weekly-hours'
import { accuracyReport } from '../insights/accuracy-report'
import { UPDATE_FORMAT } from './schema'

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

/** The first day after `now` that is the weekday `dow` (0 Sunday … 6 Saturday), so the examples are never in the past. */
const nextWeekday = (now: number, dow: number) => startOfDay(now) + (((dow - weekday(now) + 6) % 7) + 1) * DAY

const CONTRACT = `- Answer with **one** \`\`\`json block that holds an update, and no other code block.
- Point at events only by a \`uid\` you read in the plan.
- Every time is \`YYYY-MM-DDTHH:MM\` in the plan's time zone.
- Send only what changes, never a copy of the plan.
- When the request is unclear or breaks a rule, ask a question instead of sending an update.`

const code = (value: unknown) => `\`\`\`json\n${JSON.stringify(value, null, 2)}\n\`\`\``

/** A plan small enough for a prompt: the same file with the event descriptions left out unless asked for. */
export function compactPlan(plan: Plan, descriptions = false): Plan {
  if (descriptions) return plan
  return {
    ...plan,
    events: plan.events.map(({ description: _notes, ...event }): PlanEvent => ({ ...event, description: '' })),
  }
}

function calendarLines(plan: Plan): string[] {
  const queue = queueOrder(plan)
  const finished = finishedCourseIds(plan)
  // A course set aside or finished is out of the queue but stays in the list, so its id can be picked up or read.
  const out = plan.calendars.filter((c) => !isSystemCalendar(c.id) && !queue.includes(c))
  const listed = [...queue, ...out, ...plan.calendars.filter((c) => isSystemCalendar(c.id))]
  return listed.map((c) => {
    const sessions = plan.events.filter((e) => e.calendar === c.id && isSession(e))
    const left = sessions.filter((e) => !e.done)
    const titles = c.short ? `, short name: "${c.short}"` : ''
    const goalless = left.filter((e) => goalOf(e) === null)
    const drafted = goalless.filter((e) => e.goalDraft !== undefined).length
    const goals = goalless.length
      ? `, ${goalless.length} not done without a goal${drafted ? ` (${drafted} with a draft waiting)` : ''}`
      : ''
    const facts = sessions.length
      ? `${sessions.length} sessions, ${left.length} not done (${left.reduce((sum, e) => sum + plannedHours(e), 0)} h)${goals}${titles}`
      : 'no sessions'
    const labels = c.labels?.length ? `, labels: ${c.labels.map((label) => `"${label}"`).join(', ')}` : ''
    const finish = c.finish ? `, planned finish: ${c.finish}` : ''
    const hidden = c.hidden ? ', hidden in the viewer' : ''
    const aside = c.aside !== undefined ? `, set aside on ${c.aside}` : finished.has(c.id) ? ', finished' : ''
    const place = queue.indexOf(c) + 1
    const queued = place ? `, queue place ${place}` : ''
    return `- \`${c.id}\`: ${c.name} (${c.color}${labels}${finish}${hidden}${aside}${queued}): ${facts}`
  })
}

/** The study days with their hours, in words: `Monday 07:00–08:00 and 20:00–22:00, Tuesday 11:00–14:00`. */
function studyDays(plan: Plan): string {
  const days = new Map<number, string[]>()
  for (const w of studyTimeOf(plan)) days.set(w.day, [...(days.get(w.day) ?? []), `${w.from}–${w.to}`])
  return [...days].map(([day, hours]) => `${WEEKDAYS[day] ?? ''} ${hours.join(' and ')}`).join(', ')
}

function weekLines(plan: Plan, now: number): string[] {
  const hours = weeklyHours(plan)
  const first = mondayOf(now)
  return Array.from({ length: 8 }, (_, i) => first + i * 7 * DAY).map(
    (monday) => `- week of ${ymd(monday)}: ${hours[ymd(monday)] ?? 0} of ${weekBudget(plan, monday)} h`,
  )
}

/**
 * The instructions a chat or a tool needs to change this plan: how the plan is laid out, the rules it follows and
 * how to answer with an update. Written for a language model, in English; `now` is a Minsk wall-clock moment.
 */
export function planGuide(plan: Plan, now: number): string {
  const { meta } = plan
  const uid = plan.events.find((e) => isSession(e) && !e.done)?.uid ?? 'certs-001@learning-curve'
  const thursday = ymd(nextWeekday(now, 4))
  const wednesday = ymd(nextWeekday(now, 3))
  // A course that starts on the Monday four weeks from now and has its lab that Wednesday.
  const courseStart = mondayOf(now) + 28 * DAY
  const example = {
    format: UPDATE_FORMAT,
    summary: 'Moved one session to Thursday evening and marked it done with the 75 minutes it took.',
    changes: [
      { type: 'event.patch', uid, patch: { start: `${thursday}T19:00`, end: `${thursday}T20:00` } },
      { type: 'events.done', uids: [uid], done: true, actual: { [uid]: 75 } },
    ],
  }
  const course = {
    type: 'course.add',
    name: 'LangGraph Academy',
    short: 'LangGraph',
    color: '#0A7F5A',
    sessions: [
      {
        title: 'Введение: графы и состояние (1/2)',
        start: `${ymd(courseStart)}T12:00`,
        end: `${ymd(courseStart)}T13:00`,
        description:
          'Course: https://academy.langchain.com/courses/intro-to-langgraph\nModule: https://academy.langchain.com/courses/intro-to-langgraph\nГраф, узлы, рёбра, состояние.\nDone: первый граф из двух узлов запускается локально.',
      },
      {
        title: 'Лаба 1: агент с инструментами',
        start: `${ymd(courseStart + 2 * DAY)}T12:00`,
        end: `${ymd(courseStart + 2 * DAY)}T14:00`,
        kind: 'lab',
        description:
          'Course: https://academy.langchain.com/courses/intro-to-langgraph\nDone: агент вызывает два инструмента.',
      },
    ],
  }
  const routine = {
    type: 'events.add',
    events: [
      {
        calendar: 'personal',
        title: 'Чтение',
        start: `${wednesday}T07:00`,
        end: `${wednesday}T08:00`,
        kind: 'routine',
        counts: true,
        rrule: 'FREQ=WEEKLY;BYDAY=MO,WE,FR',
      },
    ],
  }
  const habit = {
    type: 'events.add',
    events: [
      {
        calendar: 'personal',
        title: 'Бассейн',
        start: `${wednesday}T07:00`,
        end: `${wednesday}T08:00`,
        availability: 'free',
        rrule: 'FREQ=WEEKLY;BYDAY=WE,SA',
      },
    ],
  }

  return `# How to work with this study plan

You are helping a person keep a personal study plan called "${meta.title}". You get the plan as a JSON file and
you change it by answering with an **update**: a small JSON document that lists changes. You never return an
edited copy of the plan.

The contract, in short (each point is explained below):

${CONTRACT}

Now it is ${ymd(now)} (${WEEKDAYS[new Date(now).getUTCDay()]}) in the plan's time zone, ${meta.timezone}.

## The plan file

- \`meta\`: the name of the plan, its time zone, the weekly study budget (\`weeklyBudgetHours\`: ${meta.weeklyBudgetHours} h), days
  without study (\`holidays\`) and the last day (\`planEnd\`).
- \`calendars\`: one per course, plus \`personal\` («Личное», \`system: true\`), the calendar of time away that
  every plan has. It cannot be removed or hidden (\`calendar.remove\` and \`calendar.hide\` on it fail); it may be
  renamed, recoloured or emptied. An event names its calendar by \`id\`.
- \`events\`: every event, sorted by start. Each has a \`uid\`: that is how you point at it.

Every time is a wall-clock string in ${meta.timezone}, written \`YYYY-MM-DDTHH:MM\`, with no seconds, no \`Z\` and no
offset. A day is \`YYYY-MM-DD\`. Do not convert times to another zone.

The plan's texts (titles, descriptions) are in the language the plan already uses. Write new ones in that
language. A short copy of the plan may come with empty \`description\` fields: that is the copy, not the plan, so
never "restore" or rewrite a description you were not asked to change.

The person's notes on their sessions (Markdown, with the sections Done, Key notes, Questions, Next and Resources)
are kept apart from the plan: read them with the \`get_notes\` tool or \`GET /api/notes\`. They are no part of an
update, and an update never changes them. You may add one line under a section with the \`add_to_note\` tool or
\`POST /api/notes/append\`, when the person asks you to note something or agrees to your offer; never rewrite or
clear a note, which is the person's own writing. \`get_brief\` reads what the person sees before a session (its links, goal,
the course's last note and at most three of their own questions) and the one question its end asks; read it to prepare
them, never to list what is due: there is no queue of questions.

Calendars now, the courses in their queue order (which goes first where courses compete; it is apart from the order
the Calendars list shows them in, and \`queue.order\` changes it only when the person asks):

${calendarLines(plan).join('\n')}

Study hours already planned, by week (Monday to Sunday):

${weekLines(plan, now).join('\n')}

## Rules of the plan

1. **Budget.** A week holds at most ${meta.weeklyBudgetHours} h of study, a fifth less for each of its Monday-to-Friday
   days in \`meta.holidays\` (the weeks listed above say what each holds). Busy, timed events that do not repeat count, and so do
   the occurrences of a routine whose \`counts\` is true; \`free\` events, other repeats (the gym) and time away do not. Time away is an event of kind \`personal\`, or any event in the
   calendar \`personal\`. Do not fill a week past the budget unless the person asks for it, and say
   so in \`summary\` when you do.${meta.dayLimit ? ` A day holds at most ${meta.dayLimit} h of study, counted the same way (\`meta.dayLimit\`); a longer day comes back as a \`day\` warning.` : ''}
2. **Days off.** No sessions on \`meta.holidays\`${meta.holidays.length ? ` (${meta.holidays.join(', ')})` : ''}. Study only on the person's study
   days, ${studyDays(plan)}: a session never goes on another weekday, a Saturday or a Sunday included, unless the
   person asks for that day.
3. **Sessions.** A session is 1 hour, or 2 hours for a lab, and starts on the hour or the half hour. It may run past
   midnight: 23:00 to 01:00 is one session of 2 hours, of the day it starts on. After midnight inside a study window
   that opened the evening before, a session is of that evening, for days off, the day limit and the budget. Do not put
   two busy events at the same time: read the events of that day first, repeats included.
4. **Where sessions go.** Follow the slots the course's sessions already use (look at their start times). For a
   new course, ask which days and hours suit when the person did not say.
5. **What is done stays.** Do not move, rename or remove a session with \`"done": true\`. Mark a session done only
   when the person says they finished it. A resized session keeps the length it was first planned with in
   \`estimate\`, and a part of a split session names the session it came from in \`from\`: the app keeps both, so
   read them and never send them.
6. **Deadlines.** A \`milestone\` event is a deadline: sessions of its course must end before it. A calendar has one:
   set it with \`event.add\` (\`"kind": "milestone"\`, \`start\` and \`end\` both \`<day>T00:00\`, titled
   \`Дедлайн: <calendar name>\`), move it by patching its \`start\` and \`end\`, clear it with \`event.remove\`.
   A calendar's \`finish\` is its planned finish, the day the course is meant to be done by: not a deadline, so no
   warning comes from it. Moving sessions never moves it; change it with \`calendar.finish\` only when the person asks.
   A deadline is "finish by" until \`calendar.exam\` makes it an exam: the material then ends a \`margin\` of days
   before the date, and three short \`review\` sessions of the course (7, 3 and 1 days before, on its first, middle
   and last module) are placed in those days, move with the date and go when \`exam: null\` makes it plain again.
   Never add or move those reviews yourself.
   How late a course is comes in its \`status\` from \`get_accuracy\` (or the \`<accuracy>\` part of a brief), in the
   numbers the planner shows: \`planVsTarget\`, \`forecastVsTarget\` and \`youVsPlan.days\` are whole days, above 0 to
   spare and below 0 late, against the \`target\` it names. Quote them; do not count the days yourself.
7. **Lengths from logged time.** Before you resize sessions to a pace or choose the length of a new session, read
   how long sessions really take: the \`get_accuracy\` tool, \`GET /api/plan-accuracy\`, or the \`<accuracy>\` part of
   a brief. Judge a session by its kind in its course; while that has fewer than ${MIN_LOGGED} logged sessions, by its kind in
   every course; with fewer there too, keep the lengths of rule 3. Round a length to the half hour, quote the ratio
   with the number of logged sessions it rests on ("×1.3 over 12 logged sessions"), and say so in \`summary\`.

8. **Sittings.** Rule 3's "1 hour, on the hour or the half hour" is for sessions planned ahead and does not bind a
   sitting of \`session.continue\`: a sitting is in 5-minute steps, usually at least 15 minutes, and its length is
   the first plan (the root's \`estimate\`, or its length) minus the done sittings' \`actual\`, scaled by the
   course's pace from \`get_accuracy\`. It ends by midnight. When the session already has a sitting booked, move it
   with \`event.patch\` instead of adding another.

## How to name things

- A course session is named by its module or topic alone: \`ADK: tools\`. When a topic takes several sessions,
  number them at the end: \`ADK: tools (2/3)\`. Do not open a title with the course: the calendar says it. A feed
  and a synced calendar put the calendar's short name first by themselves (\`GE Agent Dev — ADK: tools (2/3)\`).
- A lab: \`Лаба N: <name>\`, with \`"kind": "lab"\`.
- A quiz or an exam: \`Тест: <name>\` with \`"kind": "quiz"\`, \`Экзамен: <name>\` with \`"kind": "exam"\`. Labs,
  quizzes and exams are the checkpoints of a course: its countdown strip marks them. To make a session one, or an
  ordinary session again, patch its \`kind\`.
- A calendar's \`short\` is the course in two or three words. Set or change it with \`calendar.save\`.
- Anything else has a plain name: \`Спортзал\`, \`Бассейн\`.
- A session's \`description\` has three parts on separate lines: \`Course: <URL>\`, \`Module: <URL>\`, then a goal of
  one to three lines ending with \`Done: <how to tell it is finished>\`. Use the real URLs the person gave or the
  ones already in the plan; leave a line out rather than invent a URL.
- A calendar is named after its course. Give a new one a color that differs from the colors above.
- Labels group calendars by provider or program (\`Google Skills for Partners\`, \`Certification\`); a name needs
  no prefix for that. Give a new course the labels of the courses it belongs with, spelled as listed above.

## How to answer: the update

Answer with one JSON code block that holds an update, and nothing the person has to edit:

${code(example)}

- \`summary\`: one or two sentences for the person, in their language: what changes and what to check.
- \`changes\`: applied in order. Each one is a step the person can undo.
- The update is all or nothing: if one change does not fit the plan, none is applied and you get the reason back.
- Its preview also lists **warnings**: a session on a holiday or a weekend, at the same time as another busy
  event, or after the deadline of its course, and a finished session changed or removed. Fix them, or keep one
  only when the person asked for it, and say so in \`summary\`.
- A tool that previews it (\`preview_update\`, or \`/api/plan-update?dry=1\`) answers the plan's \`revision\`. Put it
  in the update you then apply, beside \`changes\`: it is stored only on the plan that was previewed, and refused
  when the plan changed meanwhile, so preview it again. A chat that cannot preview leaves \`revision\` out.
- Point at events by the \`uid\` you read in the plan. Never make a uid up. A new event gets its uid when the
  update is applied, so one update cannot add an event and then change it.
- Send only what changes. An update that restates the whole plan is wrong.
- If the request is unclear or cannot be met inside the rules, ask before answering with an update.

The changes you can use:

| \`type\` | What it does |
| --- | --- |
| \`course.add\` | A new course: a calendar (\`name\`, \`color\`, optional \`labels\` and \`finish\`) and all its \`sessions\`, as one step; without \`finish\` its planned finish is the day of its last session |
| \`events.add\` | Several \`events\` in calendars that exist, as one step |
| \`event.add\` | One \`event\` |
| \`event.patch\` | Changes fields of the event \`uid\`: \`title\`, \`description\`, \`start\`, \`end\`, \`calendar\`, \`done\`, \`actual\`, \`skipped\`, \`rrule\` (\`null\` stops the repeats), \`skip\`, \`reminder\` (minutes before the start, \`"off"\` or \`"usual"\`) |
| \`event.detach\` | Moves one repeat (\`day\`) of a repeating event to \`start\`–\`end\`, with \`fields\` of its own; the series stays |
| \`event.following\` | Changes a repeating event from the repeat on \`day\` on (\`patch\`), or stops it there (\`patch: null\`) |
| \`event.split\` | Splits the session \`uid\` into \`parts\` (\`start\`, \`end\`) that add up to its length; the first part keeps the uid |
| \`session.continue\` | Adds another sitting of the session \`uid\` at \`start\`–\`end\`, linked to it; its latest done sitting is marked unfinished |
| \`event.remove\` | Moves the event \`uid\` to the trash (restorable for 30 days) |
| \`events.move\` | New \`start\` and \`end\` for several sessions (\`moves\`), as one step; a move with a \`day\` moves that one occurrence of a repeat; a re-balance names its \`calendar\`, and \`calendars\` when it took several, and puts a session it splits into sittings in \`splits\` (\`uid\`, \`parts\` as in \`event.split\`), with \`moves\` empty when it only splits |
| \`events.shift\` | Moves every not-done session from the day \`from\` on by \`days\`, \`hours\` or both, in the \`calendars\` named or in all; with \`deadlines: true\` their deadlines move by the same days |
| \`events.slide\` | Moves the open sessions past the days without study from the day \`from\` on, in the \`calendars\` named or in all: each takes the next slot its course already studies in |
| \`day.save\` | Sets the days of \`entry\` apart for every calendar (\`kind\`, \`from\`, optional \`to\`, \`name\`, \`repeat\` for days that come back every few weeks); with an \`id\` it changes that entry; \`slide: true\` also moves the open sessions on those days past them, or \`moves\` and \`splits\` put them in the slots and sittings a re-balance gave them, in the same step |
| \`day.remove\` | Takes away the entry \`id\` |
| \`events.done\` | Marks the sessions \`uids\` done or not done |
| \`calendar.save\` | Renames or recolors the calendar \`id\` |
| \`calendar.labels\` | Gives the calendar \`id\` its \`labels\`, all of them; an empty list takes them off |
| \`queue.order\` | Puts the courses \`ids\` first in the queue order, in that order; the others follow in theirs |
| \`calendar.finish\` | Sets the planned finish of the calendar \`id\` to \`day\`; \`null\` clears it |
| \`calendar.exam\` | Makes the deadline of the calendar \`id\` an exam with \`exam: { margin }\` (days before it kept for recall; a tenth of the course's span, at least 7, when left out), or a plain "finish by" with \`exam: null\`. Needs a deadline; the recall sessions follow the date. Only when the person asks |
| \`calendar.aside\` | Sets the course \`id\` aside (\`aside: true\`): its sessions not done leave the plan and the budget, nothing reads as missed, what it did stays; \`aside: false\` picks it up and places them again from now on. Only when the person asks |
| \`calendar.pause\` | Sets the \`pauses\` of the course \`id\`, the whole list of \`{ from, to }\`: its sessions stay off those days while the others go on; \`slide: true\` also moves its open sessions on them past them |
| \`goal.draft\` | Drafts a goal, one line each, for the sessions in \`goals\` (\`uid\`, \`goal\`); the person keeps, edits or drops each in the planner |
| \`week.capacity\` | Lowers the week starting on Monday \`week\` to \`{ share }\` of the hours it would hold (0.05 to 1) or to \`{ hours }\`; \`null\` takes it off. A week only goes down: no other week takes what it gives up, and the plan ends later instead |
| \`plan.rename\` | Gives the plan another \`title\` |

The JSON Schema of the update describes every field; follow it when you have it.

## A lighter week

A person with less to give one week (illness, a hard stretch, the weeks after being away) lowers that week with
\`week.capacity\`. The weeks above already show their lowered hours as the budget. Lower a week only when the person
asks, or agrees to a suggestion; never lower one on your own, never raise another to make up for it, and never put
work in a lowered week beyond its hours: work that does not fit makes the plan end later. To move what no longer fits,
preview a \`week.capacity\` followed by an \`events.move\` that puts those sessions in free slots of later weeks.

${code({ type: 'week.capacity', week: ymd(mondayOf(now) + 7 * DAY), capacity: { share: 0.5 } })}

## Goals of sessions

A session's goal is its \`Done:\` line. The calendars above count the open sessions without one. To give them a
goal, send \`goal.draft\` with one line per session: how to tell that session is finished, drawn from its title, its
module and its place in the module; never invent a URL. A session with \`goalDraft\` already has a draft waiting:
leave it. The person keeps, edits or drops each draft in the planner; \`goal.decide\` is theirs alone and an update
that carries it is refused. Never write a goal into a description yourself: a change that adds, changes or removes a
\`Done:\` line of a session already in the plan is refused, by whatever path, and so is an \`event.patch\` with
\`patch: null\`, which puts back the plan's own text. A new event you add keeps the description you give it, and so
does a repeat of a series: a repeat is not a session.

${code({ type: 'goal.draft', goals: [{ uid, goal: 'конспект модуля готов, три вопроса к следующей части записаны' }] })}

## How to add a new course

1. Find out, from the person or a page they gave: the course's name and URL, its modules with their URLs, and how
   many hours each takes. Do not invent modules. For a page's address, call \`read_course\` first: it reads only the
   sites whose robots and terms allow it, stores nothing, and answers the modules and lessons with their lengths and
   the length factor New course would offer: every course's logged time against the minutes courses state. Show the
   person that draft; they add the course in New course, or agree to the \`course.add\` you preview. When it refuses
   or fails, say why and ask for the modules instead.
2. Choose a short name (two or three words, the \`short\` of \`course.add\`) and a color.
3. Split each module into sessions of 1 hour; a lab or an exam is one block of 2 hours. Short lessons of one module
   share a session of an hour; never put two modules in one session. Where the person accepted the length factor
   \`read_course\` offered, the hours are the page's times that factor, and each such session carries
   \`"paced": true\`. Every session whose length the course states carries \`"stated"\`: the minutes it covers before
   the length factor and rounding.
4. Put the sessions on free slots in order, inside the weekly budget, skipping holidays and days that are taken.
   Start after the sessions the plan already has for those hours, or on the date the person named.
5. Answer with **one** \`course.add\` change that carries every session:

${code({ format: UPDATE_FORMAT, summary: `Added the course LangGraph Academy: 2 sessions from ${ymd(courseStart)}.`, changes: [course] })}

For more sessions of a course that is already in the plan, use \`events.add\` with its calendar \`id\`.

## How to mark something as repeating

A repeat is for a habit or a standing appointment: the gym, a weekly call. Add it with \`rrule\`:

${code(habit)}

- The only form is \`FREQ=WEEKLY;BYDAY=\` and two-letter days (\`MO TU WE TH FR SA SU\`). Every second week is
  \`FREQ=WEEKLY;INTERVAL=2;BYDAY=SA\`: the weeks are counted from the week of \`start\`. A repeat that ends adds
  either \`;UNTIL=20270301T205959Z\` (the last day, then \`T205959Z\`) or \`;COUNT=6\` (the number of repeats).
- Days without study (a trip, a day off, sick leave) are not a new event: use \`day.save\`. Each entry for every
  calendar shows in \`get_plan\` as an all-day event of \`personal\` with \`"away"\` set to its kind and the uid
  \`away-<id>@learning-curve\`: change it by its \`id\` with \`day.save\` or \`day.remove\`, or with \`event.patch\`
  (title, start, end, \`dayOff\`, \`study\`) and \`event.remove\` on that uid. An event with \`"allDay": true\` is for
  something that happens on those days and should show in a calendar; busy, it keeps sessions off them too.
- Time away has two switches, set only when the person asks: \`dayOff\` (its weekdays lower the weekly budget) and
  \`study\` (study may be planned on its days). Its kind decides without them (\`meta.away\`): a day set apart is a day
  off without study, a label is neither, a busy whole day keeps study off without lowering the budget. Set them on an
  entry (\`day.save\`) or on a whole-day event of \`personal\` (\`event.patch\`).
- \`start\` and \`end\` are the first repeat; it must fall on one of the named days.
- Use \`"availability": "free"\` when it should not block study time; leave it out when it does.
- **A course session is never a repeat.** A repeat cannot be marked done (a routine's can) and does not count toward progress.
  "Every Tuesday for six weeks" is six events with their own dates and \`(1/6)\`…\`(6/6)\` in the titles.
- Ask which repeats a change is for, when the person has not said: this one, this and the following ones, or all.
- This one: \`event.detach\` moves it to another day or hour, and \`fields\` gives it a title of its own; it stays
  a repeat of its series (\`series\`, \`seriesDay\`) and goes when the series is removed. Cancelled:
  \`event.patch\` with the full \`skip\` list.
- This and the following ones: \`event.following\` with the \`day\` of the first repeat that changes. The repeats
  before it stay as they were. "No gym from March": \`event.following\` with \`patch: null\`.
- All: \`event.patch\` with the new fields or a new \`rrule\`. To remove a series: \`event.remove\`.
- An event that is not a session starts to repeat: \`event.patch\` with an \`rrule\` that names the day of its \`start\`.
- A repeat becomes one dated event: \`event.following\` with \`"patch": { "rrule": null }\` on the \`day\` of the repeat that
  stays. The repeats before it stay, the later ones go.

## Routines

A routine is a repeating block that is not a course: reading, a language drill, exercise. Add it with \`events.add\`
in the calendar \`personal\` with \`"kind": "routine"\`, an \`rrule\`, busy and timed:

${code(routine)}

- \`counts: true\` puts its hours into the week's planned hours against the budget, so over-budget marking and
  re-balance see them as taken; false or left out takes room and counts for nothing, as the gym does. Turn it on only
  when the person says the block is study; change it later with \`event.patch\` and \`counts\`.
- A routine has no modules, no deadline and no forecast, is never in the queue or a course's list and is never late:
  an occurrence not marked done simply passed. Mark one done with \`event.detach\` and \`fields: {"done": true}\` on its
  \`day\`, and take it back with \`event.patch\` and \`done: false\` on the uid that came of it.
- No placer moves a routine, and its blocks keep sessions out of their time.

## How to give other updates

- **Finished sessions**: \`events.done\` with their uids, and the minutes each took in \`actual\` (by uid) when the
  person says them. Time spent on one session: \`event.patch\` with \`actual\` in minutes. \`measured\`, \`began\` and \`paused\` are written by the stopwatch of the Focus page: read
  them, never send them. A time you send replaces them, as the person recalled it. When the person says a session
  ended before its goal was met, add \`unfinished: true\` to the same patch: the rest of the module goes on later.
- **A session the person will not do**: \`event.patch\` with \`done: true, skipped: true\`. It leaves the open work
  (no catch-up, no forecast) and counts as missed in every success figure. \`done: false\` brings it back.
- **Moving a few sessions**: one \`events.move\` with all of them, so it is one step to undo.
- **A session too long for one sitting**: \`event.split\` with the slots of its parts, on the same or other days.
  They must add up to its length. A lab stays one block.
- **The goal of a session was not met**: \`session.continue\` with the slot of the next sitting.

${code({ type: 'session.continue', uid, start: `${thursday}T19:00`, end: `${thursday}T19:35` })}

- **Busy hours** (an appointment, a few hours of work): \`event.add\` in the calendar \`personal\` with those hours.
  They keep sessions out of that time and never count as study. In a course's calendar, \`"kind": "personal"\` does
  the same.
- **Time off** (a trip, sick leave, a day off): \`day.save\` with the days. Its preview warns of each open session
  left on them. Ask the person what happens to those sessions, offering first to re-balance their courses from that
  day (store the \`day.save\`, then \`rebalance_calendar\` for each course from its first day, and apply its moves),
  then to slide them past the days (\`slide: true\` in the same \`day.save\`, one step to undo), then to leave them.
  The planner itself sends a re-balance with the days as \`moves\` and \`splits\` in one \`day.save\`. The same
  \`slide\`, or \`moves\` and \`splits\`, ride on \`event.add\` of a busy whole day, and on \`event.patch\`,
  \`event.detach\` or \`event.following\` when they move time away onto days with sessions or turn its \`study\` off.
- **One course on pause** (the others go on): \`calendar.pause\` with the course's whole list of \`pauses\`, the
  ones in \`get_plan\` kept; \`slide: true\` moves its open sessions on those days past them. It is not time away.
- **A late start**: \`events.shift\` from the first affected day, then check that nothing landed on a holiday or a
  weekend and fix those with \`events.move\`.
- **A whole course starts later or earlier**: \`events.shift\` of its calendar by whole weeks with
  \`deadlines: true\`, so its deadline keeps its distance from the last session.
- **Studying at another time of day**: \`events.shift\` with \`hours\` (whole or half, negative for earlier). A session
  that would cross midnight stops the change: shift fewer sessions or move that one with \`events.move\`.
- **More or fewer sessions a day, or finishing a course by a date**: re-balancing works out the days and times, in
  the planner's Reschedule dialog or with the \`rebalance_calendar\` tool. Its result is an \`events.move\` with
  \`reason: "rebalance"\`, previewed and applied like any update. It keeps to the study days and hours, the days off,
  the budget and the day limit, and says why each session moved; called with \`options: true\` the tool also says
  what would finish sooner (a weekend day, a longer day, a week over the budget), for the person to choose. Several
  courses that share the time go in one call (\`also\`, in order of priority: the queue order unless the person says
  otherwise), and their moves are one step. A
  session no free stretch before the deadline holds whole comes back in \`splits\` as sittings, and the report says
  why: tell the person before applying it. A session marked done or skipped after the re-balance was worked out
  stops it: work it out again.
- **One session to another time, or a time for a new one**: the \`find_free_time\` tool (or
  \`GET /api/plan-free-time\`) answers the first free time of each day inside the study hours, the day limit and the
  budget, clear of the person's busy calendar; given the session's \`uid\`, each time comes with the
  \`events.move\` that moves it there.
- **A course is dropped**: \`event.remove\` for each session that is not done. Removing a calendar is left to the
  person.
- **Renaming**: \`event.patch\` with \`title\`, keeping the naming pattern.

After the person applies an update the uids of new events exist. Ask for the plan again before you change them.
`
}

/** One text to paste into a chat: the guide, the plan and, when given, what the person wants. */
export function planBrief(
  plan: Plan,
  now: number,
  options: { request?: string | undefined; descriptions?: boolean } = {},
): string {
  const request = options.request?.trim()
  return [
    planGuide(plan, now),
    // The tags keep the data apart from the instructions; the request comes last, after the long plan.
    `## The plan\n\n<plan>\n${JSON.stringify(compactPlan(plan, options.descriptions))}\n</plan>`,
    `## How long sessions really take\n\n<accuracy>\n${JSON.stringify(accuracyReport(plan, now))}\n</accuracy>`,
    `## What I want\n\n<request>\n${request || 'Ask me what to change.'}\n</request>`,
    `## Before you answer\n\n${CONTRACT}`,
  ].join('\n\n')
}
