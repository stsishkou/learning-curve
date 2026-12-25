/** Pieces of the JSON Schemas (draft-07) the plan's tools and routes declare for what they answer. */

export type Schema = Record<string, unknown>

export const DAY: Schema = {
  type: 'string',
  pattern: String.raw`^\d{4}-\d{2}-\d{2}$`,
  description: 'A day, YYYY-MM-DD',
}
export const MOMENT: Schema = {
  type: 'string',
  pattern: String.raw`^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$`,
  description: 'Europe/Minsk wall-clock time, YYYY-MM-DDTHH:MM',
}
export const nullable = (schema: Schema): Schema => ({ anyOf: [schema, { type: 'null' }] })
/** An object with exactly these properties, each required unless named in `optional` */
export const object = (properties: Record<string, Schema>, optional: readonly string[] = []): Schema => ({
  type: 'object',
  additionalProperties: false,
  required: Object.keys(properties).filter((key) => !optional.includes(key)),
  properties,
})
export const list = (items: Schema, description?: string): Schema => ({
  type: 'array',
  items,
  ...(description ? { description } : {}),
})
export const text = (description: string): Schema => ({ type: 'string', description })
export const count = (description: string): Schema => ({ type: 'integer', minimum: 0, description })
export const hours = (description: string): Schema => ({ type: 'number', description })

/** An update of one `events.move`, ready for `preview_update` and `apply_update` */
export const MOVES_UPDATE: Schema = object({
  changes: {
    type: 'array',
    minItems: 1,
    maxItems: 1,
    items: object(
      {
        type: { const: 'events.move' },
        moves: list(object({ uid: { type: 'string' }, start: MOMENT, end: MOMENT })),
        paced: { type: 'boolean', description: 'The moves set real lengths, so the pace is not applied to them twice' },
        reason: { const: 'rebalance' },
        calendar: { type: 'string' },
        calendars: list({ type: 'string' }, 'Every calendar re-balanced together, in order of priority'),
        splits: list(
          object({ uid: { type: 'string' }, parts: list(object({ start: MOMENT, end: MOMENT })) }),
          'Sessions put in sittings, in the same step',
        ),
      },
      ['paced', 'reason', 'calendar', 'calendars', 'splits'],
    ),
  },
})
