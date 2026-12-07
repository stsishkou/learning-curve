import { useEffect, useRef, useState } from 'react'

export type TurnWay = -1 | 0 | 1

interface Options {
  /** How close to an end of the days, in px, the pointer counts as held at it */
  zone?: number
  /** ms the pointer rests there before the first turn, and between the next ones */
  first?: number
  next?: number
}

/**
 * Turns the period while a dragged event is held at an end of the days on screen. It has to rest there: an event
 * only swung past the edge on its way turns nothing. `onWaiting` says which end it rests at, so the edge can show
 * that it is about to turn.
 */
export function edgeTurner(onWaiting: (way: TurnWay) => void, { zone = 32, first = 500, next = 800 }: Options = {}) {
  let side: TurnWay = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  let turn: ((direction: 1 | -1) => void) | undefined
  const arm = (direction: 1 | -1, delay: number) => {
    timer = setTimeout(() => {
      turn?.(direction)
      arm(direction, next)
    }, delay)
  }
  const rest = (way: TurnWay) => {
    if (way === side) return
    clearTimeout(timer)
    side = way
    onWaiting(way)
    if (way) arm(way, first)
  }
  return {
    /**
     * `at` is the pointer along the axis the periods follow, `from` and `to` the ends of the days; `onTurn` is
     * called for each turn, the one given last.
     */
    track: (at: number, from: number, to: number, onTurn: (direction: 1 | -1) => void) => {
      turn = onTurn
      rest(at <= from + zone ? -1 : at >= to - zone ? 1 : 0)
    },
    stop: () => rest(0),
  }
}

type Turner = ReturnType<typeof edgeTurner>

/** `edgeTurner` for a component: `waiting` is the end the pointer rests at. */
export function useEdgeTurn() {
  const [waiting, setWaiting] = useState<TurnWay>(0)
  const turner = useRef<Turner | null>(null)
  useEffect(() => {
    const made = edgeTurner(setWaiting)
    turner.current = made
    return made.stop
  }, [])
  const track: Turner['track'] = (...where) => turner.current?.track(...where)
  return { track, stop: () => turner.current?.stop(), waiting }
}
