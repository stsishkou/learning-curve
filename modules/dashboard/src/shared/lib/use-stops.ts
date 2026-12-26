import { useState, type KeyboardEvent } from 'react'

import { stepIndex } from './chart-keys'

/**
 * The stop of a chart being read out, by the pointer or by the keys: a chart that takes focus opens on `start`, the
 * arrows, Home and End walk it, and Esc puts the readout away. Spread `keys` on the chart's `<svg>`.
 */
export function useStops(count: number, start: number) {
  const [stop, setStop] = useState<number | null>(null)

  function onKeyDown(e: KeyboardEvent<SVGSVGElement>) {
    if (e.key === 'Escape') {
      // The first Esc is the readout's; a dialog around the chart closes on the next.
      if (stop !== null) e.preventDefault()
      setStop(null)
      return
    }
    const next = stepIndex(e.key, stop ?? start, count)
    if (next === null) return
    e.preventDefault()
    setStop(next)
  }

  return {
    stop,
    setStop,
    keys: {
      tabIndex: 0,
      onFocus: () => setStop((shown) => shown ?? start),
      onBlur: () => setStop(null),
      onKeyDown,
    },
  }
}

/** The focus ring of a chart that is read with the arrows */
export const CHART_FOCUS =
  'rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus'
