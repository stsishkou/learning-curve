/**
 * The JSON Schemas of what the plan's tools and routes answer: an MCP tool declares one as its `outputSchema` and
 * answers the same object as `structuredContent`. They are written for JSON Schema draft-07, which every MCP client
 * validates with, and `results.test.ts` holds each one to the code that builds the answer.
 */

import { DAY, MOMENT, count, hours, list, nullable, object, text, type Schema } from '../core/json-schema'

const BRIEF_EVENT = object({
  uid: { type: 'string' },
  calendar: { type: 'string' },
  title: { type: 'string' },
  start: MOMENT,
  end: MOMENT,
})

/** `reportPreview`, as `preview_update` answers it; `apply_update` adds `applied`. */
export const PREVIEW_RESULT_SCHEMA: Schema = object(
  {
    ok: {
      type: 'boolean',
      description: 'True when every change fits the plan; an update that does not is never stored',
    },
    problem: nullable(
      object({
        change: { type: 'integer', minimum: 1, description: 'The place of the change at fault in the list, from 1' },
        message: text('Why it does not fit'),
      }),
    ),
    calendarsAdded: list(object({ id: { type: 'string' }, name: { type: 'string' } }), 'Calendars the update creates'),
    added: list(BRIEF_EVENT),
    removed: list(BRIEF_EVENT),
    changed: list(object({ before: BRIEF_EVENT, after: BRIEF_EVENT })),
    weeksOverBudget: list(
      object({ week: DAY, hours: hours('Study hours of the week after the update') }),
      'Weeks, by their Monday, that the update fills past the weekly budget',
    ),
    warnings: list(
      object({
        rule: { enum: ['holiday', 'weekend', 'overlap', 'deadline', 'done', 'day'] },
        uid: { type: 'string', description: 'The event that breaks the rule' },
        message: text('The rule and the event, in words to read to the person'),
      }),
      'Rules of the plan the update breaks. They do not stop it: the person decides',
    ),
    applied: count('How many changes were stored; only after apply_update'),
    revision: text('The revision of the plan the preview was worked out on: send it with the update to apply'),
  },
  ['applied', 'revision'],
)

const RATIO = nullable(object({ ratio: { type: 'number' }, low: { type: 'number' }, high: { type: 'number' } }))

const ACCURACY_NUMBERS: Record<string, Schema> = {
  done: count('Sessions marked done'),
  logged: count('Done sessions with a logged time'),
  unlogged: count('Done sessions without one; they count in no ratio'),
  pace: nullable(hours('Real ÷ planned hours of the logged sessions; null below `minLogged`')),
  typical: RATIO,
}

const KIND_ACCURACY = object({
  kind: { enum: ['study', 'lab', 'quiz', 'exam', 'buffer', 'personal', 'milestone', 'review'] },
  ...ACCURACY_NUMBERS,
})

const YOU_VS_PLAN = object({
  hours: hours('Сделано к плану in hours: the earned hours less the hours due; below 0 behind'),
  days: { type: 'integer', description: "Сделано к плану in days of the plan's own schedule; below 0 behind" },
})

const GAP = (description: string): Schema => nullable({ type: 'integer', description })

/** `accuracyReport`, as `get_accuracy` and `GET /api/plan-accuracy` answer it. */
export const ACCURACY_RESULT_SCHEMA: Schema = object({
  today: DAY,
  minLogged: count('Logged sessions a group needs before it has a pace'),
  minWeeks: count('Worked weeks the forecasts need before a week ahead does the share of its work they did'),
  week: object({
    basis: { enum: ['budget', 'worked'], description: 'All of the work (`budget`), or the share worked weeks did' },
    weeks: count('Worked weeks counted so far'),
    share: { type: 'number', description: 'The share of its work each week ahead does in every forecast' },
  }),
  youVsPlan: YOU_VS_PLAN,
  courses: list(
    object({
      calendar: { type: 'string' },
      name: { type: 'string' },
      ...ACCURACY_NUMBERS,
      kinds: list(KIND_ACCURACY),
      hoursLeft: hours('Planned hours of the sessions not done'),
      plannedFinish: nullable(DAY),
      forecastFinish: nullable(DAY),
      forecastBasis: nullable({
        enum: ['course', 'all', 'plan'],
        description: "Whose logged sessions the forecast's pace came from; `plan` is ×1",
      }),
      range: nullable(
        object({
          likely: DAY,
          late: DAY,
          scope: { enum: ['course', 'all'], description: 'Whose logged sessions the simulation drew from' },
        }),
      ),
      status: object({
        target: nullable(
          object({
            kind: { enum: ['deadline', 'planned'], description: 'The deadline, else the planned finish' },
            day: DAY,
          }),
        ),
        youVsPlan: YOU_VS_PLAN,
        planVsTarget: GAP("План к цели: days from the plan's finish to the target; below 0 late"),
        forecastVsTarget: GAP('Прогноз к цели: days from `forecastFinish` to the target; below 0 late'),
      }),
    }),
  ),
  kinds: list(KIND_ACCURACY),
})
