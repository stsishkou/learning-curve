import type { CSSProperties } from 'react'

declare module 'react' {
  interface CSSProperties {
    '--c-pick'?: string | undefined
  }
}

/**
 * Sets the calendar's stored colour, as picked. The stylesheet derives from it the colour `bg-cal`, `border-cal` and
 * the `var(--c)` gradients read, for the theme in use (`theme.css`).
 */
export const calendarColor = (color: string | undefined): CSSProperties => ({ '--c-pick': color })

/**
 * The colours a new calendar is offered, in order. None is red, which says now, late and missed (`UI kit/Red`).
 */
export const CALENDAR_PALETTE: readonly [string, ...string[]] = [
  '#0f8fc4',
  '#5b8c2a',
  '#783b6f',
  '#b0562b',
  '#3f51b5',
  '#00897b',
  '#9c27b0',
  '#6b7280',
]
