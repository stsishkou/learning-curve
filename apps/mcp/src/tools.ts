import {
  ACCURACY_RESULT_SCHEMA,
  CATCH_UP_RESULT_SCHEMA,
  FREE_TIME_RESULT_SCHEMA,
  HISTORY_MOVE_SCHEMA,
  HISTORY_RESULT_SCHEMA,
  PREVIEW_RESULT_SCHEMA,
  UPDATE_SCHEMA,
} from '@lc/plan-domain/protocol'
import { REBALANCE_REPLY_SCHEMA } from '@lc/plan-domain/rebalance'

const DAY = String.raw`^\d{4}-\d{2}-\d{2}$`
const HOUR = String.raw`^([01]\d|2[0-3]):(00|30)$`

/** The tools of the server, as `tools/list` answers them. */
export const TOOLS = [
  {
    name: 'get_guide',
    title: 'Read the plan guide',
    description:
      'The instructions for working with this study plan: how it is laid out, its rules (weekly budget, holidays, naming), how to add a course, how to mark something as repeating and how to write an update. Call it first, before any other tool, and again after the plan changed: it lists the calendars and the hours already planned per week.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'get_plan',
    title: 'Read the plan',
    description:
      "The study plan as JSON (calendars and events with their uids), described by the resource plan://schema/plan. Without `from` and `to` it holds the events of eight weeks from this week's Monday; give `from` or `to` for other days (`from` alone runs to the end of the plan, `to` alone from its start). Narrow it with `calendar` when you need one course; ask for `descriptions` only when you need the notes of the events, they make the answer several times longer.",
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        calendar: { type: 'string', description: 'Only the events of the calendar with this `id`.' },
        from: {
          type: 'string',
          pattern: DAY,
          description: 'Only events that start on this day or later, "YYYY-MM-DD".',
        },
        to: {
          type: 'string',
          pattern: DAY,
          description: 'Only events that start on this day or earlier, "YYYY-MM-DD".',
        },
        descriptions: { type: 'boolean', default: false, description: 'Include the `description` of every event.' },
      },
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'get_accuracy',
    title: 'Read how long sessions really take',
    description:
      'How the times logged on done sessions compare with their plan. Per course and per kind of session: the done, logged and unlogged counts, the pace (real ÷ planned hours, what a forecast multiplies by) and the typical session (geometric mean of real ÷ planned, with its 95% interval), both null below `minLogged` logged sessions. Per course also the hours left; the finish: as planned, at its pace, and the range by which half and nine in ten of simulated futures are done; and `status`, how late it is in the numbers the planner shows: `youVsPlan` (the work done against the plan, in hours and days), `planVsTarget` and `forecastVsTarget` (the finish of the plan and the forecast finish against the `target`, its deadline or planned finish), whole days, above 0 to spare and below 0 late; `youVsPlan` of the whole plan comes first. Read it before resizing sessions to a pace or choosing the length of a new session, and quote the number of logged sessions with any ratio.',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        calendar: {
          type: 'string',
          description: 'Only the course of the calendar with this `id`; the kinds stay those of every course.',
        },
      },
    },
    outputSchema: ACCURACY_RESULT_SCHEMA,
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'get_history',
    title: 'Read the history of changes',
    description:
      'The changes stored in the plan, oldest first, and `cursor`: how many of them are applied. Each step says when it was made, its kind, what it touched, whether it is undone, and its `source` when the person did not make it in the planner: `google` or `outlook` for an edit taken from that calendar app, `assistant` for one an assistant stored, such as you. Read it to answer what changed and when (`since` keeps the steps made after a moment), and before undo_changes or redo_changes. It lists the newest 20 unless `last` says how many; ask for `changes` to get each change in full.',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        since: {
          type: 'string',
          description: 'Only the steps made after this moment, an ISO date and time such as "2026-12-06T09:00:00Z".',
        },
        last: { type: 'integer', minimum: 1, maximum: 100, default: 20, description: 'How many of the newest steps.' },
        changes: { type: 'boolean', default: false, description: 'Each step with its change in full.' },
      },
    },
    outputSchema: HISTORY_RESULT_SCHEMA,
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'get_catch_up',
    title: 'Work out ways to catch up',
    description:
      "Whether the plan is on track, and when it is not, the ways to bring it back in line, each worked out and priced as Catch-up in the planner does. `asIs` is the plan as it stands: missed sessions, the finish, the nearest deadline with the days to spare before it, the heaviest week and the weeks over budget, and `onTrack`. Each option is one of `push` (every open session slides to a later study day: the weekly load stays, the plan ends later), `squeeze` (only the missed sessions move, into the Saturday buffers and an extra hour after the coming days' sessions: the end stays, those weeks get heavier) or `pace` (every session ahead gets the length it really takes at its course's pace so far). It comes with the `update` that does it, ready for preview_update and apply_update, the sessions it found no room for, its outlook, and `buys`: how that outlook differs from the plan as it stands. Nothing is stored. Say the verdict first, then the options with their price, and store one only when the person picks it.",
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    outputSchema: CATCH_UP_RESULT_SCHEMA,
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'find_free_time',
    title: 'Find free time for a session',
    description:
      "Free times for a session, as the planner's Move finds them: the first free time of each day, inside the study hours of the plan, off holidays and days off, clear of its events and of the person's own busy calendar, inside the day limit, and in a week the session keeps inside the weekly budget. `sooner` is an earlier time that would take its week over the budget, for the person to choose. Give `minutes` for a new session, or the `uid` of an event to move: then each time keeps its length and is near its hour, and comes with the `update` that moves it, for preview_update and apply_update; an event still ahead is offered later times only. `busy` says whether the busy calendar was read. Nothing is stored.",
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        minutes: {
          type: 'integer',
          minimum: 5,
          maximum: 720,
          description: 'How long the session is; the length of the event when `uid` is given and this is left out.',
        },
        uid: { type: 'string', description: 'The event to find a new time for, as read in the plan.' },
        from: {
          type: 'string',
          pattern: DAY,
          description: 'The first day to look on, "YYYY-MM-DD"; today when left out.',
        },
        days: { type: 'integer', minimum: 1, maximum: 90, default: 28, description: 'How many days to look at.' },
        count: { type: 'integer', minimum: 1, maximum: 10, default: 5, description: 'At most this many times.' },
        hour: {
          type: 'integer',
          minimum: 0,
          maximum: 23,
          description: 'The hour of the day to try first; the hour of the event when `uid` is given.',
        },
      },
    },
    outputSchema: FREE_TIME_RESULT_SCHEMA,
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'preview_update',
    title: 'Check an update without storing it',
    description:
      'Works out what an update would do: events added, removed and changed, calendars created, weeks filled past the weekly budget, the first change that does not fit the plan, and warnings for the rules of the plan it breaks (holidays, weekends, overlapping events, course deadlines, finished sessions). Nothing is stored. Call it before apply_update and show the person the result. It answers the `revision` of the plan: put it in the update you apply.',
    inputSchema: UPDATE_SCHEMA,
    outputSchema: PREVIEW_RESULT_SCHEMA,
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'apply_update',
    title: 'Apply an update to the plan',
    description:
      "Stores an update: every change becomes one step of the plan's history, which the person can undo in the viewer. All or nothing: when one change does not fit, nothing is stored and the reason comes back. Call it only after the person agreed to what preview_update showed, with the `revision` it answered: when the plan changed meanwhile, nothing is stored and you preview again.",
    inputSchema: UPDATE_SCHEMA,
    // Destructive: an update can remove events and calendars. They go to the trash and every step can be undone, but
    // a client asks the person before a destructive call, and that is the agreement this tool needs.
    outputSchema: PREVIEW_RESULT_SCHEMA,
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false },
  },
  {
    name: 'undo_changes',
    title: 'Undo changes',
    description:
      "Takes back the newest applied changes, `steps` of them (one when left out), as Undo in the planner does: the plan returns to how it was before them, and they stay in the history to redo. Send `cursor` as get_history answered it: when the plan changed since, nothing is undone and you are asked to read the history again. Undo only what the person asked for, and name those changes to them first. The answer lists the steps undone and what that did to the plan's events.",
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['cursor'],
      properties: {
        cursor: { type: 'integer', minimum: 0, description: 'The `cursor` get_history answered.' },
        steps: { type: 'integer', minimum: 1, maximum: 100, default: 1, description: 'How many changes to take back.' },
      },
    },
    outputSchema: HISTORY_MOVE_SCHEMA,
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false },
  },
  {
    name: 'redo_changes',
    title: 'Redo changes',
    description:
      "Brings back undone changes, `steps` of them (one when left out), oldest first, as Redo in the planner does. Send `cursor` as get_history answered it: when the plan changed since, nothing is redone and you are asked to read the history again. A change stored after an undo drops the undone steps, so they can no longer be redone. The answer lists the steps redone and what that did to the plan's events.",
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['cursor'],
      properties: {
        cursor: { type: 'integer', minimum: 0, description: 'The `cursor` get_history answered.' },
        steps: {
          type: 'integer',
          minimum: 1,
          maximum: 100,
          default: 1,
          description: 'How many changes to bring back.',
        },
      },
    },
    outputSchema: HISTORY_MOVE_SCHEMA,
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false },
  },
  {
    name: 'rebalance_calendar',
    title: 'Re-balance a calendar',
    description:
      "Works out new days and times for the sessions of one calendar from a day on, keeping the order of the course: evenly at a rhythm (sessions a study day), or towards a deadline (the calendar's milestone unless one is given), only on the plan's study days and inside their hours, never on a weekend day the person did not make a study day, inside the weekly budget and the day limit, around holidays, days off, other events and the person's busy time. Nothing is stored. The answer is an `update` (an events.move with reason \"rebalance\"; null when nothing moves, or while a session finds no room, as the rest would move around it) to check with preview_update and store with apply_update once the person agrees; `gain`, what it buys against the plan as it stands (`nothing` moves, `none`: sessions would move with nothing better, or a `change`, with the days the finish moves and the hours the heaviest week changes by), to say first; and a `report`: the finish, the heaviest week and day, weeks over the budget, late and unplaced sessions, the reasons nothing better exists, and in `causes` why each moved session left its slot. It can take several seconds.",
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['calendar', 'from', 'mode'],
      properties: {
        calendar: { type: 'string', description: 'The `id` of the calendar to re-balance.' },
        from: { type: 'string', pattern: DAY, description: 'Its sessions from this day on move, "YYYY-MM-DD".' },
        mode: {
          type: 'string',
          enum: ['rhythm', 'deadline'],
          description:
            '`rhythm`: a steady number of sessions a study day. `deadline`: done before the deadline, evenly.',
        },
        perDay: {
          type: 'number',
          exclusiveMinimum: 0,
          description: 'Sessions a study day, for `rhythm`: 1/3, 1/2, 1, 3/2, 2 or 3 (0.5 is one every two days).',
        },
        deadline: {
          type: 'string',
          pattern: DAY,
          description: "For `deadline`: the day everything is done before. The calendar's milestone when left out.",
        },
        overBudget: {
          type: 'boolean',
          default: false,
          description: 'Allow weeks past the weekly budget when nothing else fits.',
        },
        hoursFrom: {
          type: 'string',
          pattern: HOUR,
          description:
            'The study hours start, "HH:MM" on the half hour: one window a study day, in place of the windows the plan keeps (a day may keep several, such as a morning and an evening). The plan\'s own windows when both hours are left out.',
        },
        hoursTo: {
          type: 'string',
          pattern: HOUR,
          description:
            'The study hours end, "HH:MM" on the half hour. An end before `hoursFrom` is on the next day: 22:00 to 01:00 runs past midnight, and the sessions after midnight are of the evening they began in.',
        },
        days: {
          type: 'array',
          minItems: 1,
          uniqueItems: true,
          items: { type: 'integer', minimum: 0, maximum: 6 },
          description:
            "The weekdays sessions may go on in this one re-balance, 0 for Sunday to 6 for Saturday. The plan's study days (`meta.studyTime`; Monday to Friday when it names none) when left out. Name a weekend day only when the person agreed to study on it.",
        },
        keepOutside: {
          type: 'boolean',
          default: false,
          description:
            'Leave the sessions that stand outside the study hours where they are. Left out, the person\'s hours win: when the plan keeps a study time (`meta.studyTime`) or this call names `hoursFrom`, `hoursTo` or `days`, every session outside them moves into them and says so in `causes` ("outside-hours"); while the hours are only a guess from where the sessions stand, such a session keeps its slot.',
        },
        options: {
          type: 'boolean',
          default: false,
          description:
            'Also work out what would give more: weeks over the budget, Saturday, the whole weekend, an hour more a day. Each comes back in `options` with its own report and gain, best first, only when it finishes sooner or places more sessions. Several times slower.',
        },
      },
    },
    outputSchema: REBALANCE_REPLY_SCHEMA,
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
]

/** The documents of the server, as `resources/list` answers them. */
export const RESOURCES = [
  {
    uri: 'plan://guide',
    name: 'Plan guide',
    mimeType: 'text/markdown',
    description: 'How to work with the plan and write updates.',
  },
  {
    uri: 'plan://plan',
    name: 'Study plan',
    mimeType: 'application/json',
    description: 'The whole plan with event descriptions.',
  },
  {
    uri: 'plan://schema/plan',
    name: 'Plan schema',
    mimeType: 'application/schema+json',
    description: 'JSON Schema of the plan file.',
  },
  {
    uri: 'plan://schema/update',
    name: 'Update schema',
    mimeType: 'application/schema+json',
    description: 'JSON Schema of an update.',
  },
]
/** The one prompt of the server: the guide and the plan in one message. */
/** The prompts of the server, as `prompts/list` answers them: each opens a conversation with its data in it. */
export const PROMPTS = [
  {
    name: 'change_plan',
    title: 'Change the study plan',
    description: 'The guide and the plan in one message, with what you want to change.',
    arguments: [{ name: 'request', description: 'What to change, in your own words', required: false }],
  },
  {
    name: 'review_week',
    title: 'Review a study week',
    description:
      'How a week went: hours done and spent, the pace, the goals met and the sessions missed, with a place offered for each missed one.',
    arguments: [
      {
        name: 'week',
        description: 'Any day of the week, YYYY-MM-DD; the last full week when left out',
        required: false,
      },
    ],
  },
  {
    name: 'catch_up',
    title: 'Catch up with the plan',
    description: 'Whether the plan is on track, then the ways back, each with what it buys.',
    arguments: [],
  },
]
