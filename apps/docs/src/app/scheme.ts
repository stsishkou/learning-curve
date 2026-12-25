import { type RefObject, useEffect, useState } from 'react'

export type Scheme = 'light' | 'dark'

/**
 * On a probe: a colour that says which scheme it is drawn in, and a transition so every change of it raises an event.
 * The probe must be rendered and have a size: an element with `display: none` runs no transition, and the hook learns
 * that it is drawn again from its box.
 */
export const SCHEME_PROBE_STYLE = {
  color: 'light-dark(rgb(0 0 0), rgb(255 255 255))',
  transition: 'color 1ms',
} as const

const read = (probe: Element): Scheme => (getComputedStyle(probe).color.includes('255') ? 'dark' : 'light')

/**
 * The scheme the probe is drawn in: `light` until it is mounted, then whatever `color-scheme` gives it. The guide's own
 * switch, the system's setting and a host that sets the scheme on the drawer all end in a change of the probe's
 * colour, so the hook listens to that and to nothing else about where it runs.
 */
export function useScheme(probe: RefObject<Element | null>): Scheme {
  const [scheme, setScheme] = useState<Scheme>('light')
  useEffect(() => {
    const element = probe.current
    if (!element) return undefined
    const update = () => setScheme(read(element))
    update()
    element.addEventListener('transitionrun', update)
    element.addEventListener('transitionend', update)
    // A change made while the probe is not drawn (the drawer of a host is closed) raises no transition, then or
    // later; its box coming back is the one sign that it is shown again.
    const shown = new ResizeObserver(update)
    shown.observe(element)
    return () => {
      shown.disconnect()
      element.removeEventListener('transitionrun', update)
      element.removeEventListener('transitionend', update)
    }
  }, [probe])
  return scheme
}
