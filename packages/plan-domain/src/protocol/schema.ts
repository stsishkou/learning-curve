// JSON Schemas (draft 2020-12) of the two documents a tool outside the viewer deals with: the plan file it reads
// and the update it gives back. The descriptions are written for a language model: every field says what it means
// and how to fill it. `parseUpdate` is the code that enforces them; change both together.

import { SPLIT_PARTS_MAX } from '../core/changes'
import { DAY_KINDS } from '../core/days'
import { LABEL_MAX, LABELS_MAX } from '../core/labels'

type Schema = Record<string, unknown>

export const PLAN_FORMAT = 'learning-curve/plan@1'
export const UPDATE_FORMAT = 'learning-curve/update@1'

const LOCAL_TIME: Schema = {
  type: 'string',
  pattern: String.raw`^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$`,
  description:
    'A wall-clock moment in the plan\'s own time zone (meta.timezone, Europe/Minsk), written "YYYY-MM-DDTHH:MM". No seconds, no "Z", no UTC offset: "2026-11-23T12:00" means noon in Minsk.',
  examples: ['2026-11-23T12:00'],
}

const DAY: Schema = {
  type: 'string',
  pattern: String.raw`^\d{4}-\d{2}-\d{2}$`,
  description: 'A calendar day in the plan\'s time zone, "YYYY-MM-DD".',
  examples: ['2026-11-23'],
}

const SWITCH_DAY_OFF: Schema = {
  type: 'boolean',
  description:
    'Time away only, and only when the person says so: true when its weekdays lower the weekly budget by a fifth each, false when they do not. Without it, its kind decides (`meta.away`): a holiday, a day off, sick leave and a vacation do; a label and a busy whole day do not.',
}

const SWITCH_STUDY: Schema = {
  type: 'boolean',
  description:
    'Time away only, and only when the person says so: true when study may be planned on its days, false when they are kept free of it. Without it, its kind decides (`meta.away`): only a label lets study in.',
}

const DAY_ENTRY: Schema = {
  type: 'object',
  required: ['kind', 'from'],
  additionalProperties: false,
  properties: {
    id: {
      type: 'string',
      minLength: 1,
      description:
        "The entry to change. Leave it out for a new one; one of the plan's own holidays is `holiday-` and its day.",
    },
    kind: {
      enum: ['holiday', 'off', 'sick', 'vacation', 'note'],
      description: 'Why the days are set apart. `note` is a label and never keeps study off a day.',
    },
    from: { ...DAY, description: 'The first day.' },
    to: { ...DAY, description: 'The last day, inclusive, at most a year after the first. Leave out for one day.' },
    name: { type: 'string', maxLength: 80, description: 'What the person calls it, such as "Trip to Vilnius".' },
    dayOff: SWITCH_DAY_OFF,
    study: SWITCH_STUDY,
    repeat: {
      type: 'object',
      required: ['weeks', 'until'],
      additionalProperties: false,
      description:
        'Makes the days come back, as every second Friday off: again every `weeks` weeks, the last time starting on or before `until`. The days must be shorter than the gap between repeats.',
      properties: {
        weeks: { type: 'integer', minimum: 1, maximum: 8 },
        until: { ...DAY, description: 'After `from`, at most a year after it.' },
      },
    },
  },
}

const COLOR: Schema = {
  type: 'string',
  pattern: '^#[0-9a-fA-F]{6}$',
  description:
    'Color of the calendar as "#rrggbb". Pick one that is easy to tell from the colors of the other calendars and reads on both a light and a dark background.',
  examples: ['#2F5BEA'],
}

const LABELS: Schema = {
  type: 'array',
  maxItems: LABELS_MAX,
  items: { type: 'string', minLength: 1, maxLength: LABEL_MAX },
  description:
    'Labels of the calendar: short names that group courses, such as a provider or a program ("Google Skills for Partners", "Certification"). Reuse a label the plan already has, with the same spelling; case does not matter.',
  examples: [['Google Skills for Partners']],
}

const PAUSES: Schema = {
  type: 'array',
  maxItems: 100,
  description:
    'The days the course is paused, by first day: its sessions stay off them while the other courses go on. Time away for every calendar is a day entry instead.',
  items: {
    type: 'object',
    required: ['from', 'to'],
    additionalProperties: false,
    properties: {
      from: { ...DAY, description: 'The first day.' },
      to: { ...DAY, description: 'The last day, inclusive.' },
    },
  },
}

const FINISH: Schema = {
  ...DAY,
  description:
    'The planned finish: the day the course is meant to be done by. It is not a deadline: no warning comes from it, and moving sessions leaves it as it is, so the slip a re-plan absorbs stays in view.',
}

const COUNTS: Schema = {
  type: 'boolean',
  description:
    "A routine only: true when its hours are part of the week's planned hours against the weekly budget (reading that is study), false or left out for a block that takes room and counts for nothing (the gym). Set it only as the person says.",
}

const RRULE: Schema = {
  type: 'string',
  pattern:
    '^FREQ=WEEKLY(;INTERVAL=([2-9]|[1-4][0-9]|5[0-2]))?;BYDAY=(MO|TU|WE|TH|FR|SA|SU)(,(MO|TU|WE|TH|FR|SA|SU))*(;UNTIL=[0-9]{8}T205959Z|;COUNT=[1-9][0-9]{0,2})?$',
  description:
    'Makes the event repeat on the named days of every week, or of every few weeks with ";INTERVAL=2" (weeks are counted from the week of `start`). Only this form is understood: "FREQ=WEEKLY", the optional interval, ";BYDAY=" and two-letter days, then, for a repeat that ends, either ";UNTIL=" with the last day and "T205959Z" (the end of that day in Minsk) or ";COUNT=" with the number of repeats. `start` and `end` give the first repeat and the time of day of all of them.',
  examples: [
    'FREQ=WEEKLY;BYDAY=TU,TH',
    'FREQ=WEEKLY;BYDAY=MO;UNTIL=20270301T205959Z',
    'FREQ=WEEKLY;INTERVAL=2;BYDAY=SA;COUNT=6',
  ],
}

const TITLE: Schema = {
  type: 'string',
  minLength: 1,
  description:
    'What the calendar shows. A course session is named by its module or topic alone, with "(i/n)" at the end when a topic takes n sessions: "ADK: tools (2/3)". A lab is "Лаба N: <name>". Do not open it with the course: the calendar says the course, and a feed adds the calendar\'s short name. Anything that is not a course session has a plain name: "Спортзал".',
}

const SHORT: Schema = {
  type: 'string',
  maxLength: 40,
  description:
    'The course in two or three words, such as "GE Agent Dev": a feed and a synced calendar open every session title with it. Left out, the calendar\'s name is used.',
}

const DESCRIPTION: Schema = {
  type: 'string',
  description:
    'Notes of the event. For a course session, three parts on separate lines: "Course: <URL of the course>", "Module: <URL of the module>", then a goal of one to three lines that ends with a line "Done: <how to tell the session is finished>". Leave out a URL line that is not known; never invent a URL. Empty for other events.',
}

const PATCH_DESCRIPTION: Schema = {
  ...DESCRIPTION,
  description: `${String(DESCRIPTION.description)} For a session already in the plan, keep its "Done:" lines as they are: a new goal is sent with \`goal.draft\`. A change that adds, changes or removes one is refused, and so is \`patch: null\`, which puts back the plan's own text.`,
}

const AVAILABILITY: Schema = {
  enum: ['busy', 'free'],
  description:
    '"busy" blocks the time; a busy session also counts toward the weekly study budget, and busy time away (kind "personal", or any event in the calendar `personal`) does not. "free" blocks nothing: use it for optional time and reminders.',
}

const EVENT: Schema = {
  type: 'object',
  description: 'One event of the plan. Its `uid` is how an update refers to it.',
  required: ['uid', 'calendar', 'title', 'start', 'end', 'kind', 'availability'],
  properties: {
    uid: {
      type: 'string',
      description:
        'Stable id of the event, also its UID in an exported .ics file. Read it from the plan; never make one up. An event generated from the course content looks like "certs-012@learning-curve", one added later like "custom-…@learning-curve".',
    },
    calendar: { type: 'string', description: 'The `id` of the calendar (the course) the event belongs to.' },
    title: TITLE,
    start: LOCAL_TIME,
    end: {
      ...LOCAL_TIME,
      description: `${String(LOCAL_TIME.description)} After \`start\`. A timed event may run past midnight, as 23:00 to 01:00; an all-day event ends at 00:00 after its last day.`,
    },
    description: DESCRIPTION,
    kind: {
      enum: ['study', 'lab', 'quiz', 'exam', 'buffer', 'personal', 'milestone', 'review', 'routine'],
      description:
        '"study": an ordinary session of a course. "lab": a hands-on session with a timer that cannot be paused, so it is never split. "quiz" and "exam": a session that ends in a test; with labs they are the checkpoints of a course. "buffer": spare time to catch up. "personal": not study at all. "milestone": a deadline, usually an all-day event. "review": a short repetition of a finished module. "routine": a repeating block next to the plan (reading, a drill, the gym) that is never a course session; `counts` says whether its hours are part of the week.',
    },
    availability: AVAILABILITY,
    allDay: { type: 'boolean', description: 'true for an event that takes a day and has no time, such as a deadline.' },
    rrule: RRULE,
    counts: COUNTS,
    skip: {
      type: 'array',
      items: DAY,
      description: 'Days on which a repeating event does not happen.',
    },
    done: {
      type: 'boolean',
      description:
        'true once the person has finished the session. Only they know that: an update sets it only when they said so.',
    },
    actual: {
      type: 'integer',
      minimum: 5,
      maximum: 1440,
      description: 'Minutes a done session really took, when that was logged. Without it the planned length counts.',
    },
    unfinished: {
      type: 'boolean',
      description:
        'true when a done session ran out of time before its goal was met: the rest goes on in a later session. Only on a done session.',
    },
    skipped: {
      type: 'boolean',
      description:
        'true when the person chose not to do the session: it is done with, so no longer open work, but it counts as missed. Only on a done session.',
    },
    estimate: {
      type: 'integer',
      minimum: 1,
      maximum: 1440,
      description:
        'Minutes the session was first planned with, once a change made it longer or shorter. Kept by the app: read it, never send it.',
    },
    goalDraft: {
      type: 'string',
      minLength: 1,
      maxLength: 300,
      description:
        'A goal drafted for the session with `goal.draft` and not answered yet: the person keeps, edits or drops it in the planner. Not the goal until kept; the goal is the `Done:` line of the description.',
    },
    from: {
      type: 'string',
      description:
        'The `uid` of the session this one continues or was split from. Kept by the app: read it, never send it.',
    },
    series: {
      type: 'string',
      description:
        'The `uid` of the repeating event this one was a repeat of, before it was moved or changed alone. Kept by the app: read it, never send it.',
    },
    seriesDay: {
      ...DAY,
      description: 'The day that repeat was on in its series. Kept by the app: read it, never send it.',
    },
    dayOff: SWITCH_DAY_OFF,
    study: SWITCH_STUDY,
    away: {
      type: 'string',
      enum: [...DAY_KINDS],
      description:
        'On an all-day event of «Личное» (uid `away-<id>@learning-curve`): the kind of the day set apart it shows, from `meta.days`. Change it with `day.save` or `day.remove` by the entry `id`; `event.patch` (title, start, end) and `event.remove` on it change the entry too. Kept by the app: read it, never send it.',
    },
    pulled: {
      ...DAY,
      description:
        'The day the session stood on before the person took it ahead and worked on it earlier. Kept by the app: read it, never send it.',
    },
    measured: {
      const: true,
      description:
        '`actual` was measured by the stopwatch of the Focus page; without it the person recalled the time. Written by the app only: read it, never send it.',
    },
    began: {
      ...LOCAL_TIME,
      description:
        'When the stopwatch first started on the session: the real start, which may differ from `start`. Written by the app only.',
    },
    paused: {
      type: 'integer',
      minimum: 0,
      maximum: 1440,
      description:
        'Minutes the stopwatch stood paused between `began` and the finish; absent when it never stood. Written by the app only.',
    },
    paced: {
      type: 'boolean',
      description: 'true when the length of the session was already adjusted to the real pace of its course.',
    },
    stated: {
      type: 'integer',
      minimum: 1,
      maximum: 1440,
      description:
        "Minutes of the course's own stated length the session covers, before the length factor and the rounding to whole hours. The pace is measured and forecast against it.",
    },
    reminder: {
      anyOf: [{ type: 'integer', minimum: 0, maximum: 10080 }, { enum: ['off'] }],
      description:
        'Minutes before the start at which the person is reminded of the event: 0 is at the start, 1440 a day before. "off" for no reminder. Absent, the event takes the lead the person keeps for every event.',
    },
  },
}

/** Schema of a plan file: what `GET /api/plan` returns, what `Plan file → Download` saves and what a brief holds. */
export const PLAN_SCHEMA: Schema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: PLAN_FORMAT,
  title: 'Study plan',
  description:
    'A personal study plan: calendars (one per course, plus personal ones) and dated events in them. It is read-only for a tool: to change the plan, return an update document (see the update schema), never an edited copy of this file. A short copy of the file may leave out `description` of the events.',
  type: 'object',
  required: ['meta', 'calendars', 'events'],
  properties: {
    meta: {
      type: 'object',
      description: 'Facts about the whole plan.',
      required: ['title', 'timezone', 'weeklyBudgetHours', 'planEnd'],
      properties: {
        title: { type: 'string', description: 'Name of the plan.' },
        version: { type: 'integer', description: 'Version of the file layout.' },
        timezone: {
          type: 'string',
          description:
            'IANA time zone every time in the file is written in. All times are wall-clock strings in this zone.',
        },
        generated: { ...DAY, description: 'Day the schedule was last generated.' },
        weeklyBudgetHours: {
          type: 'number',
          description:
            'Most hours of study a week (Monday to Sunday) may hold. Busy, timed, non-repeating events count; free time and repeats such as the gym do not. An update must not push a week over it unless the person asked for that.',
        },
        holidays: {
          type: 'array',
          items: DAY,
          description: 'Days without study: never put a session on one.',
        },
        days: {
          type: 'array',
          description:
            'The days set apart, once the person set one: holidays, days off, sick leave, vacations and labels. They belong to no calendar. Every kind but `note` keeps study off its days.',
          items: DAY_ENTRY,
        },
        planEnd: { ...DAY, description: 'Day of the last event.' },
        countdown: {
          type: 'string',
          description:
            'The `id` of the calendar whose deadline the person counts down to. Without it, the nearest deadline. A calendar\'s deadline is its earliest event of kind "milestone".',
        },
        queue: {
          type: 'array',
          items: { type: 'string' },
          description:
            'Course calendar ids in order of priority, once the person set one: which course goes first where courses compete. The courses not named follow in the order of `calendars`. Apart from the order of `calendars`, which is only how the list is shown.',
        },
        away: {
          type: 'object',
          description:
            'The kinds of time away whose switches the person changed in Settings, by kind (`holiday`, `off`, `sick`, `vacation`, `note`, `busy` for a busy whole day): `{ "dayOff": boolean, "study": boolean }`. A kind not here keeps its defaults. An item may override its kind with its own `dayOff` and `study`.',
        },
        dayLimit: {
          type: 'number',
          description:
            'Most hours of study one day may hold, counted as for the weekly budget. Without it, no limit. Do not make a day longer unless the person asked for that.',
        },
        weekCapacity: {
          type: 'object',
          description:
            'The weeks the person lowered, by Monday: `{ "share": 0.5 }` or `{ "hours": 6 }`. The hours a week lists as its budget already include it. Do not put more in such a week, and do not make it up in another.',
        },
        studyTime: {
          type: 'array',
          minItems: 1,
          description:
            'The weekdays and hours the person keeps for study. A weekday may have several entries (a morning, a lunch break, an evening), with a gap between each two; a session goes inside one of them. A weekday not listed is not a study day: do not put a session on it, a Saturday or a Sunday included, unless the person asked for that day. Without it: Monday to Friday.',
          items: {
            type: 'object',
            additionalProperties: false,
            required: ['day', 'from', 'to'],
            properties: {
              day: {
                type: 'integer',
                minimum: 0,
                maximum: 6,
                description: 'The weekday: 0 for Sunday to 6 for Saturday.',
              },
              from: { type: 'string', description: 'Start of the study hours, "HH:MM" on the half hour.' },
              to: {
                type: 'string',
                description:
                  'End of the study hours, "HH:MM" on the half hour; "24:00" for midnight. An end before `from` is on the next day: 22:00 to 01:00 runs past midnight, and a session after midnight inside it is of `day`.',
              },
            },
          },
        },
      },
    },
    calendars: {
      type: 'array',
      description:
        'The calendars. Each course has its own; "personal" holds what is not study. Events are exported into calendars of the same names.',
      items: {
        type: 'object',
        required: ['id', 'name', 'color'],
        properties: {
          id: { type: 'string', description: 'Id an event names in its `calendar` field.' },
          name: { type: 'string', description: 'Name of the course or of the calendar, as people see it.' },
          color: COLOR,
          isNew: {
            type: 'boolean',
            description: "true when the calendar does not exist in the person's calendar app yet.",
          },
          note: { type: 'string', description: 'What the calendar is for.' },
          labels: LABELS,
          finish: FINISH,
          pauses: PAUSES,
          hidden: {
            type: 'boolean',
            description:
              'true when the person hid it from every view; it is still planned and counts toward the budget.',
          },
          custom: { type: 'boolean', description: 'true for a calendar added after the schedule was generated.' },
          system: {
            type: 'boolean',
            description:
              'true for «Личное» (id "personal"), the calendar of time away every plan has: it cannot be removed or hidden, and nothing in it is study.',
          },
        },
      },
    },
    events: {
      type: 'array',
      description: 'Every event, sorted by start.',
      items: EVENT,
    },
    weekNotes: {
      type: 'array',
      description:
        "The weeks the person reviewed, in date order: their note and the week's numbers when it was saved. Read them to see how past weeks went in the person's words.",
      items: {
        type: 'object',
        required: ['week', 'note'],
        properties: {
          week: { ...DAY, description: 'Monday of the week.' },
          note: { type: 'string' },
          planned: { type: 'number', description: 'Study hours planned.' },
          done: { type: 'number', description: 'Study hours done as planned.' },
          spent: { type: 'number', description: 'Hours really spent on the done sessions.' },
          missed: { type: 'integer', description: 'Sessions over and not done, the skipped ones included.' },
          skipped: { type: 'integer', description: 'Sessions the person chose to skip.' },
          goals: { type: 'integer', description: 'Module goals of the week.' },
          goalsMet: { type: 'integer', description: 'Goals met.' },
        },
      },
    },
  },
}

const NEW_SESSION_PROPERTIES: Schema = {
  title: TITLE,
  start: LOCAL_TIME,
  end: {
    ...LOCAL_TIME,
    description:
      'When it ends: after `start`. Sessions are 1 or 2 hours and may run past midnight, as 23:00 to 01:00; an event that is not a session may end days later.',
  },
  description: DESCRIPTION,
  availability: { ...AVAILABILITY, default: 'busy' },
  allDay: {
    type: 'boolean',
    description:
      'All day: `start` at 00:00 of the first day, `end` at 00:00 after the last. A busy all-day event means no study on those days (a trip, a day off, sick leave); it does not lower the weekly budget unless its `dayOff` or its kind in `meta.away` says so. With "availability": "free" it is only a marker.',
  },
  kind: {
    enum: ['study', 'lab', 'quiz', 'exam', 'personal', 'milestone', 'routine'],
    default: 'study',
    description:
      '"lab" for a hands-on session that cannot be paused: give it one whole block. "quiz" or "exam" for a session that ends in a test. "personal" for busy time away that is never study: an appointment, a few hours of work. An event in the calendar `personal` is "personal" without saying so. "milestone" for the deadline of its calendar: all day, with `start` and `end` both at 00:00 of the day, and never a repeat. "routine" for a repeating block that is not a course (reading, language practice, the gym): it needs an `rrule`, lives in the calendar `personal`, is busy and timed, and is never a session, in the queue or late. Leave out for an ordinary session.',
  },
  counts: COUNTS,
  reminder: {
    anyOf: [{ type: 'integer', minimum: 0, maximum: 10080 }, { enum: ['off'] }],
    description:
      'Minutes before the start at which the person is reminded of the event: 0 is at the start, 1440 a day before. "off" for no reminder. Leave out unless the person asked for one: the event then takes their usual lead.',
  },
  paced: {
    type: 'boolean',
    description:
      "true when the session's length already holds how long sessions really take: the page's length times the length factor `read_course` offered, which the person accepted. Forecasts then take it as it is. Leave out for a length as the course states it.",
  },
  stated: {
    type: 'integer',
    minimum: 1,
    maximum: 1440,
    description:
      "Minutes of the course's stated length this session covers, before the length factor and the rounding to whole hours: the sum of the lessons it holds, or its share of a module. Give it whenever the course states a length; forecasts then measure the pace against it.",
  },
  rrule: {
    ...RRULE,
    description: `${String(RRULE.description)} \`start\` must fall on one of the named days. Only for a habit or a standing appointment (gym, a weekly call): a course session is never a repeat, because a repeat cannot be marked done. Give each session its own event.`,
  },
}

const NEW_SESSION: Schema = {
  type: 'object',
  description: 'A session of the course that is being added. Its calendar is the new course.',
  required: ['title', 'start', 'end'],
  additionalProperties: false,
  properties: NEW_SESSION_PROPERTIES,
}

const NEW_EVENT: Schema = {
  type: 'object',
  description: 'An event to add. It gets its `uid` when the update is applied, so the same update cannot refer to it.',
  required: ['calendar', 'title', 'start', 'end'],
  additionalProperties: false,
  properties: {
    calendar: { type: 'string', description: 'The `id` of a calendar that is in the plan.' },
    ...NEW_SESSION_PROPERTIES,
  },
}

const UID: Schema = { type: 'string', description: 'The `uid` of an event that is in the plan.' }

/** The parts of a session split into sittings, as `event.split` takes them. */
const PARTS: Schema = {
  type: 'array',
  minItems: 2,
  maxItems: SPLIT_PARTS_MAX,
  items: {
    type: 'object',
    required: ['start', 'end'],
    additionalProperties: false,
    properties: { start: LOCAL_TIME, end: LOCAL_TIME },
  },
}

/** Sessions a re-balance puts in sittings, each as `event.split` splits it. */
const SPLITS: Schema = {
  type: 'array',
  items: {
    type: 'object',
    required: ['uid', 'parts'],
    additionalProperties: false,
    properties: { uid: UID, parts: PARTS },
  },
}

/**
 * What a change that sets time away does with the open sessions on its days: slide them, or put them in `moves` and
 * `splits`.
 */
const FOLLOW: Schema = {
  slide: {
    type: 'boolean',
    description:
      'true moves the open sessions on those days past them in the same step of the history, as `events.slide` from the first day would. Only when the person agreed to it. Not with `moves` or `splits`.',
  },
  moves: {
    type: 'array',
    minItems: 1,
    description:
      'The new slots of the open sessions on those days, worked out by a re-balance of their courses from the first day on the plan with these days, stored in the same step of the history. Each is an open single session, moved once, to a day its course still studies on. Only when the person agreed to it. Not with `slide`.',
    items: {
      type: 'object',
      required: ['uid', 'start', 'end'],
      additionalProperties: false,
      properties: { uid: UID, start: LOCAL_TIME, end: LOCAL_TIME },
    },
  },
  splits: {
    ...SPLITS,
    minItems: 1,
    description:
      'The sessions on those days the same re-balance put in sittings, in the same step: each split as `event.split` splits it, the first part keeping the `uid`, every part on a day its course still studies on. A session is in `moves` or in `splits`, never both. Not with `slide`.',
  },
}

/** A change that sets time away slides its sessions or moves and splits them, never both. */
const SLIDE_OR_MOVES: Schema = { not: { anyOf: [{ required: ['slide', 'moves'] }, { required: ['slide', 'splits'] }] } }

const change = (type: string, description: string, properties: Schema, required: string[] = []): Schema => ({
  type: 'object',
  description,
  required: ['type', ...required],
  additionalProperties: false,
  properties: { type: { const: type }, ...properties },
})

/** The change needs at least one of `keys`. */
const withOneOf = (keys: string[], schema: Schema): Schema => ({
  ...schema,
  anyOf: keys.map((key) => ({ required: [key] })),
})

const CHANGES: Schema[] = [
  change(
    'course.add',
    'Adds a new course: a calendar with this name and color and all its sessions, as one step the person can undo. Use it once per new course. For a course whose calendar is already in the plan use "events.add".',
    {
      name: { type: 'string', minLength: 1, description: 'Name of the course as the calendar shows it.' },
      short: SHORT,
      color: COLOR,
      sessions: { type: 'array', minItems: 1, maxItems: 400, items: NEW_SESSION },
      labels: LABELS,
      finish: {
        ...FINISH,
        description: `${String(FINISH.description)} Left out, it is the day of the course's last session. Give it only when the person named a day.`,
      },
    },
    ['name', 'color', 'sessions'],
  ),
  change(
    'events.add',
    'Adds several events to calendars that are in the plan, as one step: more sessions of a course, or a repeating habit.',
    { events: { type: 'array', minItems: 1, maxItems: 400, items: NEW_EVENT } },
    ['events'],
  ),
  {
    ...change(
      'event.add',
      'Adds one event. A busy whole day that keeps study off may say what happens to the open sessions on its days, in the same step: `slide`, or `moves` and `splits`.',
      { event: NEW_EVENT, ...FOLLOW },
      ['event'],
    ),
    ...SLIDE_OR_MOVES,
  },
  {
    ...change(
      'event.patch',
      'Changes fields of one event. Only the fields that are named change. When it newly keeps study off days (time away moved onto them, or its `study` turned off), it may say what happens to the open sessions on them, in the same step: `slide`, or `moves` and `splits`.',
      {
        uid: UID,
        patch: {
          type: 'object',
          additionalProperties: false,
          minProperties: 1,
          properties: {
            title: TITLE,
            description: PATCH_DESCRIPTION,
            start: LOCAL_TIME,
            end: LOCAL_TIME,
            calendar: { type: 'string', description: 'Moves the event to another calendar: its `id`.' },
            reminder: {
              anyOf: [{ type: 'integer', minimum: 0, maximum: 10080 }, { enum: ['off', 'usual'] }],
              description:
                'Minutes before the start at which the person is reminded of the event: 0 is at the start, 1440 a day before. "off" for no reminder. "usual" takes the event back to the lead the person keeps for every event.',
            },
            kind: {
              enum: ['study', 'lab', 'quiz', 'exam', 'personal'],
              description:
                'Makes a session an ordinary one or a checkpoint: a lab, a quiz or an exam. "personal" makes one dated block with hours busy time away, never study, and a session kind makes it a session again. A deadline, a review, spare time, a repeat and a day without hours keep their kind.',
            },
            done: {
              type: 'boolean',
              description:
                'Marks a session or an occurrence of a routine finished or not. Only when the person said so.',
            },
            counts: { ...COUNTS, description: 'Turns a routine\'s "counts toward my weekly hours" on or off.' },
            actual: {
              type: 'integer',
              minimum: 5,
              maximum: 1440,
              description: 'Minutes a done session really took.',
            },
            unfinished: {
              type: 'boolean',
              description:
                'true when the person says a done session ended before its goal was met; false takes that back. Kept only while the session is done.',
            },
            skipped: {
              type: 'boolean',
              description:
                'true, with `done: true`, when the person says they will not do the session: it leaves the open work and counts as missed. `done: false` takes it back.',
            },
            rrule: {
              anyOf: [RRULE, { type: 'null' }],
              description:
                'New days for a repeating event, or the days on which an event that is not a session starts to repeat: its `start` is the first repeat and falls on one of them. A course session, a deadline and a done event never repeat. null makes a repeating event one dated event, its first repeat; to keep a later one, send `event.following` with `rrule: null`.',
            },
            skip: {
              type: 'array',
              items: DAY,
              description:
                'The full list of days a repeating event does not happen on. It replaces the list in the plan.',
            },
            dayOff: SWITCH_DAY_OFF,
            study: SWITCH_STUDY,
          },
        },
        ...FOLLOW,
      },
      ['uid', 'patch'],
    ),
    ...SLIDE_OR_MOVES,
  },
  {
    ...change(
      'event.detach',
      'Moves one repeat of a repeating event and leaves the others: the repeat on `day` is skipped and an event of its own runs from `start` to `end`. When it moves time away onto days that had study, it may say what happens to the open sessions on them, in the same step: `slide`, or `moves` and `splits`.',
      {
        uid: UID,
        day: DAY,
        start: LOCAL_TIME,
        end: LOCAL_TIME,
        fields: {
          type: 'object',
          additionalProperties: false,
          description: 'What differs for this one repeat. Left out, it keeps what the series says.',
          properties: { title: TITLE, description: { type: 'string' }, calendar: { type: 'string' } },
        },
        ...FOLLOW,
      },
      ['uid', 'day', 'start', 'end'],
    ),
    ...SLIDE_OR_MOVES,
  },
  {
    ...change(
      'event.following',
      'Changes a repeating event from its repeat on `day` on, and leaves the repeats before it: the series ends the day before, and a new series starts on `day` with the `patch` applied. `patch: null` stops the series on that day. On the first repeat the whole series changes or goes. When it moves time away onto days that had study, it may say what happens to the open sessions on them, in the same step: `slide`, or `moves` and `splits`.',
      {
        uid: UID,
        day: DAY,
        patch: {
          type: ['object', 'null'],
          additionalProperties: false,
          description:
            'What the repeats from `day` on get. `start` and `end` are the first of them: give both to change the hour, on `day` or on the day the first of them moves to.',
          properties: {
            title: TITLE,
            description: { type: 'string' },
            calendar: { type: 'string' },
            start: LOCAL_TIME,
            end: LOCAL_TIME,
            rrule: {
              anyOf: [RRULE, { type: 'null' }],
              description:
                'New days for the repeats from `day` on. null keeps the repeat on `day` as one dated event and drops the later ones.',
            },
          },
        },
        ...FOLLOW,
      },
      ['uid', 'day', 'patch'],
    ),
    ...SLIDE_OR_MOVES,
  },
  change(
    'event.split',
    'Splits one session into parts, as one step: the first part keeps the event and its `uid`, the others are new events with the same title and notes. The parts must add up to the length of the session; a part may run past midnight. A lab, a repeat or a finished session cannot be split.',
    {
      uid: UID,
      parts: PARTS,
    },
    ['uid', 'parts'],
  ),
  change(
    'session.continue',
    "Adds another sitting of a session whose goal was not met: an event linked to it (`from`), with its title, calendar and notes, at `start`–`end`; the session's latest done sitting is marked unfinished. A sitting ends by the midnight after its start. `uid` is any sitting of the session.",
    { uid: UID, start: LOCAL_TIME, end: LOCAL_TIME },
    ['uid', 'start', 'end'],
  ),
  change(
    'event.remove',
    'Moves an event to the trash, a whole series when it repeats. The person can restore it for 30 days.',
    { uid: UID },
    ['uid'],
  ),
  {
    ...change(
      'events.move',
      'Puts several sessions into new slots as one step: the way to rearrange a week or to catch up. A move with a `day` moves that one occurrence of a repeating event and leaves the series. A re-balance that only splits sessions leaves `moves` empty.',
      {
        moves: {
          type: 'array',
          items: {
            type: 'object',
            required: ['uid', 'start', 'end'],
            additionalProperties: false,
            properties: { uid: UID, start: LOCAL_TIME, end: LOCAL_TIME, day: DAY },
          },
        },
        reason: {
          enum: ['rebalance'],
          description: 'Only when the moves are a re-balance, given with its `calendar` (and `calendars` for several).',
        },
        calendar: {
          type: 'string',
          description: 'The `id` of the calendar that was re-balanced, the first of several.',
        },
        calendars: {
          type: 'array',
          minItems: 1,
          items: { type: 'string' },
          description: 'The `id` of every calendar re-balanced together, in order of priority.',
        },
        splits: {
          ...SPLITS,
          description:
            'Sessions a re-balance puts in sittings, in the same step: each split as `event.split` splits it, the first part keeping the `uid`.',
        },
      },
      ['moves'],
    ),
    // At least one session moves or splits, as the parser asks.
    anyOf: [
      { properties: { moves: { minItems: 1 } } },
      { required: ['splits'], properties: { splits: { minItems: 1 } } },
    ],
  },
  {
    ...withOneOf(
      ['days', 'hours'],
      change(
        'events.shift',
        'Moves every session that is not done and starts on `from` or later by whole days, by whole or half hours, or both, in the calendars named or in all: the way to make room after time off, or to study later in the day. It does not skip weekends or holidays: check where the sessions land. A session that would cross midnight stops the change.',
        {
          from: DAY,
          days: {
            type: 'integer',
            minimum: -366,
            maximum: 366,
            description: 'Days to move by; negative moves earlier.',
          },
          hours: {
            type: 'number',
            multipleOf: 0.5,
            minimum: -23.5,
            maximum: 23.5,
            description:
              'Hours to move by, whole or half; negative moves earlier. Give `days`, `hours` or both, not 0.',
          },
          calendars: {
            type: 'array',
            minItems: 1,
            uniqueItems: true,
            items: { type: 'string', minLength: 1 },
            description: 'The `id` of each calendar to shift. Leave out to shift all.',
          },
          deadlines: {
            const: true,
            description:
              'The deadlines of those calendars move by the same `days`, whatever their date: pass it when a whole course moves. Needs `days`. Left out, the deadlines stay.',
          },
        },
        ['from'],
      ),
    ),
    dependentRequired: { deadlines: ['days'] },
  },
  change(
    'events.slide',
    'Moves the open sessions past the days without study: in each calendar that has a session on such a day on or after `from`, that session and every later one take the next slot the course already studies in, in order, and the days past its end repeat its last week. Reviews, repeats and done sessions stay. Send it after `day.save`, in the same update, when the person chose to slide. It stops the update when no session is on such a day.',
    {
      from: DAY,
      calendars: {
        type: 'array',
        minItems: 1,
        uniqueItems: true,
        items: { type: 'string', minLength: 1 },
        description: 'The `id` of each calendar to slide. Leave out for all.',
      },
    },
    ['from'],
  ),
  {
    ...change(
      'day.save',
      'Sets a day or a run of days apart: a holiday, a day off, sick leave, a vacation, or a label that only names the day. It moves no session unless `slide`, `moves` or `splits` is given: the preview warns of each open session left on those days, so ask the person what to do with them.',
      { entry: DAY_ENTRY, ...FOLLOW },
      ['entry'],
    ),
    ...SLIDE_OR_MOVES,
  },
  change(
    'day.remove',
    "Takes away the entry with this `id`, one of the plan's own holidays too.",
    { id: { type: 'string', minLength: 1 } },
    ['id'],
  ),
  change(
    'events.done',
    'Marks several sessions finished or not finished, as one step. Only for sessions the person named.',
    {
      uids: { type: 'array', minItems: 1, items: UID },
      done: { type: 'boolean' },
      actual: {
        type: 'object',
        additionalProperties: { type: 'integer', minimum: 5, maximum: 1440 },
        description:
          'Minutes each finished session really took, by its `uid`, for the ones the person told. Only with `"done": true`.',
      },
    },
    ['uids', 'done'],
  ),
  change(
    'calendar.save',
    'Renames or recolors a calendar that is in the plan, or gives it a short name. Send its name and its color as they are when only one of them changes. (Without `id` it creates an empty calendar; to add a course use "course.add".)',
    {
      id: { type: 'string', description: 'The `id` of the calendar.' },
      name: { type: 'string', minLength: 1 },
      short: SHORT,
      color: COLOR,
    },
    ['name', 'color'],
  ),
  change(
    'calendar.labels',
    'Gives a calendar that is in the plan its labels, all of them: the list replaces the one it has. An empty list takes every label off.',
    { id: { type: 'string', description: 'The `id` of the calendar.' }, labels: LABELS },
    ['id', 'labels'],
  ),
  change(
    'queue.order',
    'Puts these courses first in the queue order, in this order; every other course follows in its queue order. The queue order says which course goes first where courses compete (re-balancing several, a day off); it is apart from the order of the Calendars list. Only when the person asks.',
    {
      ids: {
        type: 'array',
        minItems: 1,
        uniqueItems: true,
        items: { type: 'string', minLength: 1 },
        description: 'Course calendar ids, each once, the first first. «Личное» is no course.',
      },
    },
    ['ids'],
  ),
  change(
    'calendar.finish',
    'Sets, moves or clears the planned finish of a calendar that is in the plan. Only when the person asks: a re-plan never moves it.',
    {
      id: { type: 'string', description: 'The `id` of the calendar.' },
      day: { ...FINISH, type: ['string', 'null'], description: `${String(FINISH.description)} null clears it.` },
    },
    ['id', 'day'],
  ),
  change(
    'calendar.exam',
    'Makes the deadline of a calendar an exam, or a plain "finish by" again with `exam: null`. An exam keeps `margin` days before its date for recall: the material is meant to end before them, and the course\'s recall sessions (three short reviews, 7, 3 and 1 days before) are placed in them, move with the exam date and go when it stops being an exam. Needs a deadline: add the milestone first, in the same update. Only when the person asks.',
    {
      id: { type: 'string', description: 'The `id` of the calendar.' },
      exam: {
        type: ['object', 'null'],
        description: 'null makes the deadline a plain "finish by".',
        additionalProperties: false,
        properties: {
          margin: {
            type: 'integer',
            minimum: 1,
            maximum: 60,
            description: "Days before the exam kept for recall. Left out: a tenth of the course's span, at least 7.",
          },
        },
      },
    },
    ['id', 'exam'],
  ),
  change(
    'calendar.aside',
    'Sets a course aside without finishing it, or picks it up again. Aside, the sessions it has not done leave the plan and the weekly budget and nothing reads as missed; what it did stays. Picked up, they are placed again from now on. Only when the person asks: a course that is behind is never set aside by a re-plan.',
    {
      id: { type: 'string', description: 'The `id` of the course.' },
      aside: { type: 'boolean', description: 'true sets it aside, false picks it up.' },
    },
    ['id', 'aside'],
  ),
  change(
    'calendar.pause',
    'Sets the days a course is paused, the whole list: its sessions stay off them while the other courses go on. An empty list ends every pause. For time away from every course use "day.save".',
    {
      id: { type: 'string', description: 'The `id` of the course calendar.' },
      pauses: { ...PAUSES, description: `${String(PAUSES.description)} The list replaces the one the course has.` },
      slide: {
        type: 'boolean',
        description: 'true also moves the open sessions of the course on those days past them, as events.slide would.',
      },
    },
    ['id', 'pauses'],
  ),
  change(
    'goal.draft',
    'Drafts a goal for sessions that have none: each waits on its session until the person keeps, edits or drops it in the planner, and the description stays as it is until they keep it. Only for sessions; never write a drafted goal into a description yourself.',
    {
      goals: {
        type: 'array',
        minItems: 1,
        maxItems: 400,
        items: {
          type: 'object',
          required: ['uid', 'goal'],
          additionalProperties: false,
          properties: {
            uid: UID,
            goal: {
              type: 'string',
              minLength: 1,
              maxLength: 300,
              description:
                'One line: how to tell the session is finished, drawn from its title, its module and its place in the module.',
            },
          },
        },
      },
    },
    ['goals'],
  ),
  change(
    'week.capacity',
    "Lowers one week to a share of the hours it would hold, or to a number of hours: the person's capacity for that week, such as a light week or the first weeks back after time away. Every placer keeps the week within it and the week's streak bar follows it. It only ever lowers a week; `null` takes the lowering off. Only when the person asks, or agrees to a suggestion: never lower a week on your own, and never raise another week to make up for it.",
    {
      week: { ...DAY, description: 'The Monday of the week, YYYY-MM-DD.' },
      capacity: {
        description: 'A share of the week, to the 5 %, or hours to the half hour; null clears it.',
        oneOf: [
          { type: 'null' },
          {
            type: 'object',
            required: ['share'],
            additionalProperties: false,
            properties: { share: { type: 'number', minimum: 0.05, maximum: 1 } },
          },
          {
            type: 'object',
            required: ['hours'],
            additionalProperties: false,
            properties: { hours: { type: 'number', minimum: 0, maximum: 80 } },
          },
        ],
      },
    },
    ['week', 'capacity'],
  ),
  change('plan.rename', 'Gives the plan another name.', { title: { type: 'string', minLength: 1, maxLength: 80 } }, [
    'title',
  ]),
]

/** The `type` of every change an update may carry. Emptying the trash and removing calendars stay with the person. */
export const UPDATE_CHANGE_TYPES = [
  'course.add',
  'events.add',
  'event.add',
  'event.patch',
  'event.detach',
  'event.following',
  'event.split',
  'session.continue',
  'event.remove',
  'events.move',
  'events.shift',
  'events.slide',
  'day.save',
  'day.remove',
  'events.done',
  'calendar.save',
  'calendar.labels',
  'queue.order',
  'calendar.finish',
  'calendar.exam',
  'calendar.aside',
  'calendar.pause',
  'goal.draft',
  'week.capacity',
  'plan.rename',
] as const

/** Changes only the person makes, in the planner: an update that carries one is refused with the reason. */
export const PERSON_ONLY_CHANGES: Readonly<Record<string, string>> = {
  'goal.decide': "goal.decide is the person's answer in the planner; send goal.draft",
}

/** Why an update may not touch the `Done:` lines of a session already in the plan, by any change. */
export const GOAL_PATCH_REFUSAL =
  "the goal of a session in the plan is the person's: leave its Done: lines as they are and send goal.draft with the new goal"

/** Why an update's `event.patch` names fields and never resets an event with `patch: null`. */
export const PATCH_RESET_REFUSAL =
  "patch: null puts back the plan's own text and may change a goal the person kept: name the fields that change, and send a new goal with goal.draft"

/** Schema of an update: what a chat or a tool returns to change the plan. Also the input of the MCP tools. */
export const UPDATE_SCHEMA: Schema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: UPDATE_FORMAT,
  title: 'Study plan update',
  description:
    "A list of changes to a study plan. The changes are applied in order, each as one step of the plan's history that the person can undo. The whole update is checked first: when one change does not fit the plan, none is applied.",
  type: 'object',
  required: ['changes'],
  additionalProperties: false,
  properties: {
    format: { const: UPDATE_FORMAT, description: 'Names this document. Always this value.' },
    summary: {
      type: 'string',
      description:
        'One or two sentences for the person, in their language: what the update does and anything they should check, such as a week that is now full.',
    },
    revision: {
      type: 'string',
      description:
        'The revision a preview of this update answered. The update is then stored only on that plan, and refused when the plan changed after the preview. Leave it out when you could not preview.',
    },
    changes: {
      type: 'array',
      minItems: 1,
      maxItems: 200,
      description: 'The changes, in the order they are applied.',
      items: { oneOf: CHANGES },
    },
  },
}
