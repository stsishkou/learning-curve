/** The duration tokens of the theme (`--lc-dur-*` in theme.css) */
export type MotionDuration = 'tap' | 'layer' | 'enter' | 'step' | 'travel' | 'mark' | 'glow'
/** The easing tokens of the theme (`--lc-ease-*` in theme.css) */
export type MotionEasing = 'move' | 'arrive' | 'leave'

/**
 * A duration token in milliseconds as the theme sets it now, for the Web Animations API: under reduced motion
 * `travel` is 0.
 */
export function motionDuration(name: MotionDuration, root: Element = document.documentElement): number {
  const value = getComputedStyle(root).getPropertyValue(`--lc-dur-${name}`).trim()
  const number = Number.parseFloat(value)
  if (!Number.isFinite(number)) return 0
  return value.endsWith('ms') ? number : number * 1000
}

/** An easing token as the theme sets it, for the Web Animations API. */
export function motionEasing(name: MotionEasing, root: Element = document.documentElement): string {
  return getComputedStyle(root).getPropertyValue(`--lc-ease-${name}`).trim() || 'ease'
}
