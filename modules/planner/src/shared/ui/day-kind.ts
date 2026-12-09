import { m } from '@lc/i18n/messages'
import type { AwayDay, AwayKind, DayKind } from '@lc/plan-domain'

const NAMES: Record<DayKind, () => string> = {
  holiday: m.day_kind_holiday,
  off: m.day_kind_off,
  sick: m.day_kind_sick,
  vacation: m.day_kind_vacation,
  note: m.day_kind_note,
}

/** What a kind of day set apart is called. */
export const dayKindName = (kind: DayKind): string => NAMES[kind]()

/** What a kind of time away is called; `busy` is a busy whole day. */
export const awayKindName = (kind: AwayKind): string => (kind === 'busy' ? m.day_kind_busy() : NAMES[kind]())

/** What an item of time away is called: its own name, or its kind's. */
export const awayName = (item: Pick<AwayDay, 'kind' | 'name'>): string =>
  item.name ?? (item.kind === 'busy' ? m.day_kind_busy() : NAMES[item.kind]())
