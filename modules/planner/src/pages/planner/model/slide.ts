import { DAY } from '@lc/plan-domain'

export type Slide = 'forward' | 'back'

/** How a change of period is shown: which way the calendar slides and along which axis */
export interface SlideHint {
  slide: Slide
  axis: 'x' | 'y'
  /** The period was turned under a drag: the page may not be frozen for a transition while the pointer is down */
  live?: boolean
}

/** Which way the calendar goes to show `day`; null when the period on screen already holds it */
export function slideTo(shown: { start: number; days: number }, day: number): Slide | null {
  if (day < shown.start) return 'back'
  return day >= shown.start + shown.days * DAY ? 'forward' : null
}
