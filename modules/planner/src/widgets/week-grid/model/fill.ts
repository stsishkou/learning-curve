export interface Hours {
  /** The first hour drawn */
  minH: number
  /** The hour the last row ends at */
  maxH: number
  /** Height of one hour in px */
  hourHeight: number
}

/**
 * The hours that fill `room` px: whole hours are added at the scale asked for, after the last one and then before
 * the first, and the px left over, less than one hour's worth, are spread over the rows. Hours taller than the room
 * stay as they are and scroll.
 */
export function fillHours({ minH, maxH, hourHeight }: Hours, room: number | undefined): Hours {
  const span = maxH - minH
  if (room === undefined || room <= span * hourHeight) return { minH, maxH, hourHeight }
  const fit = Math.min(24, Math.floor(room / hourHeight))
  const later = Math.min(fit - span, 24 - maxH)
  return { minH: minH - (fit - span - later), maxH: maxH + later, hourHeight: room / fit }
}
