// JSON Schema (2020-12) of what a device reads and sends. `protocol.test.ts` holds it to the types and the parser.

import { REMINDER_MAX } from '../core'
import { POSTPONE_MINUTES } from './postpone'

const count = { type: 'number', minimum: 0 } as const
const moment = { type: ['number', 'null'], minimum: 0 } as const
const revision = { type: 'integer', minimum: 0 } as const

const WATCH = {
  type: 'object',
  required: ['uid', 'startedAt', 'banked', 'began'],
  additionalProperties: false,
  properties: { uid: { type: 'string', minLength: 1 }, startedAt: moment, banked: count, began: count },
} as const

const RHYTHM = {
  type: 'object',
  required: ['mode', 'work', 'rest'],
  additionalProperties: false,
  properties: { mode: { enum: ['session', 'short', 'long', 'custom'] }, work: count, rest: count },
} as const

const SITTING = {
  type: 'object',
  required: ['uid', 'from', 'restUntil', 'rest'],
  additionalProperties: false,
  properties: { uid: { type: 'string' }, from: count, restUntil: moment, rest: count },
} as const

const STATE = {
  type: 'object',
  required: ['revision', 'watch', 'rhythm', 'sitting'],
  additionalProperties: false,
  properties: {
    revision,
    watch: { anyOf: [{ type: 'null' }, WATCH] },
    rhythm: RHYTHM,
    sitting: { anyOf: [{ type: 'null' }, SITTING] },
    putOffs: {
      type: 'object',
      required: ['day', 'last'],
      additionalProperties: false,
      properties: { day: { type: 'string' }, last: { type: 'object', additionalProperties: count } },
    },
  },
} as const

const local = { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}$' } as const

const SESSIONS = {
  type: 'array',
  items: {
    type: 'object',
    required: [
      'uid',
      'title',
      'calendar',
      'calendarName',
      'labels',
      'color',
      'start',
      'end',
      'planned',
      'state',
      'allDay',
    ],
    additionalProperties: false,
    properties: {
      uid: { type: 'string', minLength: 1 },
      title: { type: 'string' },
      calendar: { type: 'string' },
      calendarName: { type: 'string' },
      labels: { type: 'array', items: { type: 'string' } },
      color: { type: 'string' },
      start: local,
      end: local,
      planned: count,
      state: { enum: ['open', 'done', 'skipped', 'event'] },
      allDay: { type: 'boolean' },
      reminder: { oneOf: [{ const: 'off' }, { type: 'integer', minimum: 0, maximum: REMINDER_MAX }] },
      putOff: {
        type: 'object',
        additionalProperties: false,
        properties: { minutes: count, until: local, next: local },
      },
    },
  },
} as const

const day = { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' } as const

const PROGRESS = {
  type: 'object',
  required: ['today', 'week', 'dayLimit', 'pace', 'streak', 'weeks', 'planned', 'finish', 'weekShare', 'days'],
  additionalProperties: false,
  properties: {
    today: {
      type: 'object',
      required: ['planned', 'done', 'spent', 'pulled'],
      additionalProperties: false,
      properties: { planned: count, done: count, spent: count, pulled: count },
    },
    week: {
      type: 'object',
      required: ['planned', 'done', 'budget'],
      additionalProperties: false,
      properties: { planned: count, done: count, budget: count },
    },
    dayLimit: { type: ['number', 'null'], minimum: 0 },
    pace: { type: ['number', 'null'], minimum: 0 },
    streak: { type: 'integer', minimum: 0 },
    weeks: { type: 'integer', minimum: 0 },
    planned: { anyOf: [{ type: 'null' }, day] },
    finish: { anyOf: [{ type: 'null' }, day] },
    weekShare: { type: ['number', 'null'], minimum: 0, maximum: 1 },
    days: {
      type: 'array',
      items: {
        type: 'object',
        required: ['day', 'planned', 'done', 'pulled'],
        additionalProperties: false,
        properties: { day, planned: count, done: count, pulled: count },
      },
    },
  },
} as const

/** `GET /api/focus`, the `focus` event of `/api/focus/events`, and `snapshot` in an answer to a command */
export const FOCUS_SNAPSHOT_SCHEMA = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  type: 'object',
  required: ['state', 'now', 'queue', 'more', 'today', 'current', 'block', 'canCommand'],
  additionalProperties: false,
  properties: {
    state: STATE,
    now: count,
    queue: SESSIONS,
    more: SESSIONS,
    today: SESSIONS,
    current: { type: ['string', 'null'] },
    block: {
      anyOf: [
        { type: 'null' },
        {
          type: 'object',
          required: ['kind', 'length', 'from', 'until', 'key'],
          additionalProperties: false,
          properties: {
            kind: { enum: ['work', 'rest'] },
            length: count,
            from: count,
            until: moment,
            key: { type: 'string' },
          },
        },
      ],
    },
    canCommand: { type: 'boolean' },
    progress: PROGRESS,
    away: {
      type: 'array',
      items: {
        type: 'object',
        required: ['day', 'kind', 'blocks'],
        additionalProperties: false,
        properties: {
          day: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' },
          kind: { enum: ['holiday', 'off', 'sick', 'vacation', 'note', 'busy'] },
          name: { type: 'string' },
          blocks: { type: 'boolean' },
        },
      },
    },
  },
} as const

const command = (type: string, properties: Readonly<Record<string, unknown>> = {}, required: readonly string[] = []) =>
  ({
    type: 'object',
    required: ['type', 'revision', 'at', ...required],
    additionalProperties: false,
    properties: { type: { const: type }, revision, at: count, ...properties },
  }) as const

/** The body of `POST /api/focus` */
export const FOCUS_COMMAND_SCHEMA = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  oneOf: [
    command('start', { uid: { type: 'string', minLength: 1 }, pull: { const: true } }, ['uid']),
    command('pause'),
    command('reset'),
    command('break'),
    command('skip'),
    command(
      'postpone',
      { uid: { type: 'string', minLength: 1 }, minutes: { enum: [...POSTPONE_MINUTES] }, push: { const: true } },
      ['uid', 'minutes'],
    ),
    command('postpone', { uid: { type: 'string', minLength: 1 }, to: local }, ['uid', 'to']),
    command('finish', {
      as: {
        anyOf: [
          { const: 'measured' },
          {
            type: 'object',
            required: ['recalled'],
            additionalProperties: false,
            properties: { recalled: { type: 'integer', minimum: 5, maximum: 1440 } },
          },
        ],
      },
    }),
    command('restore', { watch: WATCH }, ['watch']),
    command('reopen', { uid: { type: 'string', minLength: 1 } }, ['uid']),
    command('rhythm', { rhythm: RHYTHM }, ['rhythm']),
  ],
} as const
