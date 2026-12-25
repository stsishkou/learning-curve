import { NOTE_LOCALES, NOTE_SECTIONS } from '@lc/plan-domain/notes'
import {
  ACCURACY_RESULT_SCHEMA,
  CATCH_UP_RESULT_SCHEMA,
  FREE_TIME_RESULT_SCHEMA,
  HISTORY_MOVE_SCHEMA,
  HISTORY_RESULT_SCHEMA,
  PREVIEW_RESULT_SCHEMA,
  UPDATE_SCHEMA,
} from '@lc/plan-domain/protocol'
import { REBALANCE_REPLY_SCHEMA, REPAIRS } from '@lc/plan-domain/rebalance'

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
      "How the times logged on done sessions compare with their plan. Per course and per kind of session: the done, logged and unlogged counts, the pace (real ÷ planned hours of every logged session; a forecast takes the same ratio over the last 183 days only) and the typical session (geometric mean of real ÷ planned, with its 95% interval), both null below `minLogged` logged sessions. Per course also the hours left and the finish: as planned, at the pace of its forecast, and the range by which half and nine in ten of simulated futures are done. The date and the range take one pace, named by `forecastBasis`: `course` its own logged sessions, `all` every course's while it has fewer than `minLogged` of its own, `plan` ×1 with no range while every course together has fewer; null for a course with nothing left to forecast. Every forecast takes each week ahead to do `week.share` of its work: all of it (`week.basis` `budget`, share 1) until `minWeeks` worked weeks are counted (`week.weeks`: full weeks since the first logged session that asked hours), then the mean share of their planned hours those weeks got done, at most 1 (`worked`); it is a share of the work, not hours worked, and a forecast by plan keeps all of it. `forecastFinish` and `range` are null too when the work does not finish within three years at that share, as at a share of 0, and `range` alone when one simulated future in ten does not. Each course also has `status`, how late it is in the numbers the planner shows: `youVsPlan` (the work done against the plan, in hours and days), `planVsTarget` and `forecastVsTarget` (the finish of the plan and the forecast finish against the `target`, its deadline or planned finish), whole days, above 0 to spare and below 0 late; `youVsPlan` of the whole plan comes first. Read it before resizing sessions to a pace or choosing the length of a new session, and quote the number of logged sessions with any ratio.",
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
    name: 'get_forecast',
    title: 'Read the chance of making each deadline',
    description:
      "For each course with a deadline (an exam's own day is not it: its material must end before the day `target.day`) the chance of finishing by it, worked out from the weeks the person really worked and how long their sessions really took, not from the assumption that every planned session happens. `percent` is whole percent in steps of 5, within 5 and 95, rounded down so it never claims more than it knows; it is null, with no `likely` and no `advice`, while fewer than `minWeeks` full weeks are counted (`weeks`) or no session has a logged time: say plainly that there is not enough history yet, and give no number. `likely` is the range of days the middle 60 in 100 simulated futures finish in. Below 90 `advice` names the single cheapest change that takes it to 90 or more, tried in this order: `hours` (that many more hours a week until the deadline), `date` (a later deadline, the day given; never for an exam), `aside` (set another course aside); `reaches` false means none gets there and this is the best one. The tool changes nothing: show the advice to the person and, if they agree, make it with preview_update and apply_update or rebalance_calendar. Same plan and day give the same answer.",
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        calendar: { type: 'string', description: 'Only the course of the calendar with this `id`.' },
      },
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'read_course',
    title: 'Read a course page into a draft',
    description:
      "Reads a course page the planner may read (DeepLearning.AI, Hugging Face Learn, Microsoft Learn learning paths, Google Skills; never a site whose robots or terms forbid it) and returns its modules as a draft. It stores nothing: show the person the draft; they add the course in New course, or agree to a `course.add` you preview. A draft comes with `modules`, the module list as New course reads it (lessons indented, page lengths), `links` by module, `pace`, the length factor (real hours per hour a page states, from every course's logged sessions; `basis` `plan` and ×1 below six), and `hours`, each module's session hours with that factor. A refusal or failure says why in `reason`.",
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['url'],
      properties: { url: { type: 'string', description: "The course page's address, as the person gave it." } },
    },
    annotations: { readOnlyHint: true, openWorldHint: true },
  },
  {
    name: 'get_notes',
    title: "Read the person's session notes",
    description:
      "The person's notes on their study sessions: Markdown, one note per session (every sitting of a split session shares its first sitting's note, under `key`), with the sections Done, Key notes, Questions, Next and Resources as `##` headings. Each comes with its session's title, calendar and start; a note whose session was removed has them null. With `uid`, only the note of that session's group, or null. Notes are kept apart from the plan: an update never changes them. Read them to recall what was done or where to start, or to prepare a review of a module.",
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        uid: { type: 'string', description: 'Only the note of the session with this `uid` (any of its sittings).' },
        calendar: { type: 'string', description: 'Only the notes of the sessions of the calendar with this `id`.' },
      },
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'get_brief',
    title: "Read a session's brief",
    description:
      "What the person sees before a study session starts, and the question they are asked when it ends. `prep`: the session's own text (`brief`: module and course links, the goal, free lines, its part), `last`, the newest note of its course written before it (its module's first; an excerpt of its Next, else Key notes, else Done), and `questions`, at most three the person wrote in earlier notes that belong before this session. `debrief`: the one question the end of the session asks, chosen by rule (`idea`, `explain`, `stopped`, `hardest` or `resume`), and the note section its answer is filed under; the person answers it, not you, and add_to_note files a line they give you. Without `uid` it is the next open session. Read it to prepare the person for the session, never to build a list of what is due: there is none. Quiet mode never asks `hardest`.",
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        uid: {
          type: 'string',
          description: 'The session, by the `uid` of any of its sittings; the next open one when left out.',
        },
      },
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'get_knowledge',
    title: 'Read how solid each topic stands',
    description:
      'Every topic of every course with how solid it stands now, in words: `not-started`, `in-progress`, `learned` (every part done within the last 14 days, never recalled), `reviewed` (a review session done or a question answered Got it, within the last 30 days), `shaky` (a question of it was last answered Again and no review has been done since) and `fading` (learned or reviewed longer ago than that: the plan has not brought it back, which says nothing about what the person remembers). Each topic names its `done` and total `parts`, its `reviewsDone` and `reviews`, the start of its next review still to do (`nextReview`), how many questions stand at Again, when it was last touched (`touched`, Minsk time) and its `last` session. There is no score: do not make one up. Read it to say what the person has covered and what the plan has not revisited, never to build a list of what is due: there is none, and reviews are calendar sessions the person plans. The tool changes nothing. Pass `calendar` to keep one course.',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        calendar: { type: 'string', description: 'Only the topics of the calendar with this `id`.' },
      },
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'get_history',
    title: 'Read the history of changes',
    description:
      'The changes stored in the plan, oldest first, `cursor`: how many of them are applied, and the `revision` of the plan it was read at. Each step says when it was made, its kind, what it touched, whether it is undone, and its `source` when the person did not make it in the planner: the id of a calendar connection (`google`, `outlook`) for an edit taken from that calendar app, `assistant` for one an assistant stored, such as you. Read it to answer what changed and when (`since` keeps the steps made after a moment), and before undo_changes or redo_changes. It lists the newest 20 unless `last` says how many; ask for `changes` to get each change in full.',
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
    name: 'add_to_note',
    title: "Add a line to a session's note",
    description:
      "Adds one line to the person's note on a study session, under one of its sections, as the Mac menu-bar panel does: the server puts it at the end of that section, writing the heading when the note has none; a Done line starts with the time it was added, and a web address under Resources becomes a link, titled with `title`. Nothing else in the note changes, and no tool rewrites or clears a note: those are the person's. Add a line when the person asks you to note something or agrees to your offer, and say what you added. Answers the note as stored; refused where the plan is read-only.",
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['uid', 'section', 'text'],
      properties: {
        uid: { type: 'string', description: 'The session, by the `uid` of any of its sittings.' },
        section: {
          type: 'string',
          enum: [...NOTE_SECTIONS],
          description: 'done (Done), key (Key notes), questions (Questions), next (Next) or resources (Resources).',
        },
        text: {
          type: 'string',
          minLength: 1,
          description:
            'The line: plain Markdown, best kept to one line. Under questions it is a question that comes back in the module’s reviews; a second line is its answer.',
        },
        title: { type: 'string', description: 'For a web address under resources: the title of the link.' },
        locale: {
          type: 'string',
          enum: [...NOTE_LOCALES],
          description:
            "The language of the section's heading when the note has none yet; the note's own headings win. Default ru.",
        },
      },
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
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
      "Takes back the newest applied changes, `steps` of them (one when left out), as Undo in the planner does: the plan returns to how it was before them, and they stay in the history to redo. Send the `revision` get_history answered: when the plan changed since, nothing is undone and you are asked to read the history again. Undo only what the person asked for, and name those changes to them first. The answer lists the steps undone and what that did to the plan's events.",
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['revision'],
      properties: {
        revision: { type: 'string', description: 'The `revision` get_history answered.' },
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
      "Brings back undone changes, `steps` of them (one when left out), oldest first, as Redo in the planner does. Send the `revision` get_history answered: when the plan changed since, nothing is redone and you are asked to read the history again. A change stored after an undo drops the undone steps, so they can no longer be redone. The answer lists the steps redone and what that did to the plan's events.",
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['revision'],
      properties: {
        revision: { type: 'string', description: 'The `revision` get_history answered.' },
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
      "Works out new days and times for the sessions of one calendar from a day on, or of several in one room (`also`), keeping the order of each course: evenly at a rhythm (sessions a study day), or towards a deadline (the calendar's milestone unless one is given), only on the plan's study days and inside their hours, never on a weekend day the person did not make a study day, inside the weekly budget and the day limit, around holidays, days off, other events and the person's busy time. A day's sessions take a study window each before one window takes two. A session no free stretch before the deadline holds whole may be split into sittings, as a last resort; the report says so. Nothing is stored. The answer is an `update` (an events.move with reason \"rebalance\", its `calendars` and any `splits`; null when nothing moves, or while a session finds no room, as the rest would move around it) to check with preview_update and store with apply_update once the person agrees; `gain`, what it buys against the plan as it stands (`nothing` moves, `none`: sessions would move with nothing better, or a `change`, with the days the finish moves and the hours the heaviest week changes by), to say first; and a `report`: the finish, the heaviest week and day, weeks over the budget, late and unplaced sessions, the reasons nothing better exists, and in `causes` why each moved session left its slot. With `also`, `report` is the whole and `courses` gives each course's own report. It can take several seconds.",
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
        freeze: {
          type: 'string',
          enum: ['none', 'today', 'week'],
          default: 'none',
          description:
            'The near part that stays as it is: `today` holds the sessions still ahead today, `week` those up to this Sunday. Of each course it holds the sessions at its head only, so a session never stays behind one of its course that moves; a session whose slot is at fault (a day off, outside the study hours) is not held. `report.kept` counts what it held, and `report.loose` the sessions of that part that move all the same because one before them in their course is not marked done or cannot stay: say so to the person. The dialog opens with `week`; pass it when the person wants this week left alone.',
        },
        repair: {
          type: 'string',
          enum: REPAIRS,
          description:
            "A named answer in place of the one `mode` asks for. `slide`, by rule and the same every time: each course keeps the days its sessions ahead stand on and its open sessions take them in order, so a session that is not marked done takes the next one's day and the course ends that much later; `mode`, `perDay`, `deadline` and `freeze` then shape nothing, and the report still counts what lands after the deadline. `soonest`, by rule too: every session on the first day it fits, inside the budget and the day limit, several courses in turn, each in proportion to its hours left; say the hours of its heaviest day. `fewest-moves`: every course with a deadline meets it, and then as few sessions as can be leave their day; it suits a plan that is mostly right. For one course the answer also carries `paces`: where it would end at each rhythm, with the heaviest week and the sessions after the deadline, worked out without a solve; show it when the person is choosing a rhythm. An answer without `repair` lists in `repairs` the slide and the soonest end when they apply and differ, each with its report: offer them to the person beside the full answer. The fewest moves is worked out only when named.",
        },
        also: {
          type: 'array',
          minItems: 1,
          description:
            'Further courses re-balanced together with `calendar` in one room, in order of priority after it: a course higher up gets its aim first, and the ones below take the room it leaves. Each course keeps its own target and deadline, and each calendar is named once.',
          items: {
            type: 'object',
            additionalProperties: false,
            required: ['calendar', 'mode'],
            properties: {
              calendar: { type: 'string', description: 'The `id` of the calendar.' },
              mode: { type: 'string', enum: ['rhythm', 'deadline'], description: 'As `mode` above, for this course.' },
              perDay: { type: 'number', exclusiveMinimum: 0, description: 'As `perDay` above, for this course.' },
              deadline: {
                type: 'string',
                pattern: DAY,
                description: "As `deadline` above, for this course: its calendar's milestone when left out.",
              },
            },
          },
        },
        options: {
          type: 'boolean',
          default: false,
          description:
            'Also work out what would give more: weeks over the budget, Saturday, the whole weekend, an hour more a day, and, when no one of them brings everything in before its date, several `together`, the mildest first. Each comes back in `options` with its own report, best first, only when it finishes sooner or places more sessions. Several times slower.',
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
