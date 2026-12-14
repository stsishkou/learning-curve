import type { OtherEvent } from '@lc/plan-domain/sync'
import type { CSSProperties } from 'react'

declare module 'react' {
  interface CSSProperties {
    '--other'?: string | undefined
  }
}

/** The account calendars shown beside the plan, as a grid draws them: read-only, behind the plan's events. */
export interface OtherLayer {
  /** Their events on screen, of the calendars not hidden */
  readonly events: readonly OtherEvent[]
  /** The colour of an other calendar, by its key */
  readonly colorOf: (calendar: string) => string
  /** The name of an other calendar, by its key */
  readonly nameOf: (calendar: string) => string
  /** Opens the read-only card of an event */
  readonly onOpen: (event: OtherEvent) => void
}

/** The colour of an other calendar the app gave none: a neutral grey, the same in both themes. */
export const OTHER_GREY = '#8a94a6'

/** Sets the colour an other calendar's event is drawn in. */
export const otherStyle = (color: string): CSSProperties => ({ '--other': color })

/**
 * A busy event of an other calendar: a light fill and a bar at its start in the calendar's colour. A free one is only
 * outlined: it takes no time. Written out whole: Tailwind finds a class only as it stands in the source.
 */
export const OTHER_BUSY =
  'border-l-[3px] border-(--other) bg-[color-mix(in_srgb,var(--other)_14%,var(--surface))] text-ink'
export const OTHER_FREE = 'border border-dashed border-(--other) bg-surface text-muted'

/** The title of an event of an other calendar, or `untitled` when it has none. */
export const otherTitle = (event: OtherEvent, untitled: string): string => event.title || untitled
