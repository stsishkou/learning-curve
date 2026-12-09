import { DAY, type Occurrence, startOfDay } from '@lc/plan-domain'

/** A rectangle drawn over the week: the days it covers (their midnights) and the span of time, ms into the day */
export interface Box {
  fromDay: number
  toDay: number
  from: number
  to: number
}

export interface Corner {
  day: number
  time: number
}

export const boxBetween = (a: Corner, b: Corner): Box => ({
  fromDay: Math.min(a.day, b.day),
  toDay: Math.max(a.day, b.day),
  from: Math.min(a.time, b.time),
  to: Math.max(a.time, b.time),
})

/** The timed events with a part inside the box; one that spans days is a hit by any of its day parts, once */
export function eventsInBox(items: readonly Occurrence[], box: Box): Occurrence[] {
  const to = Math.max(box.to, box.from + 1)
  return items.filter((o) => {
    if (o.allDay) return false
    for (let day = startOfDay(o.s); day < o.e; day += DAY) {
      if (day < box.fromDay || day > box.toDay) continue
      const start = Math.max(o.s, day) - day
      const end = Math.min(o.e, day + DAY) - day
      if (start < to && end > box.from) return true
    }
    return false
  })
}
