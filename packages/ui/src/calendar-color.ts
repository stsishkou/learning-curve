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
