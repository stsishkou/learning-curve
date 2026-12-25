import { fmtDay, fmtMonth, fmtMonthShort, fmtShort } from '@lc/i18n/format'
import {
  DAY,
  mondayOf,
  nowMinsk,
  parseLocal,
  planStart,
  startOfDay,
  startOfMonth,
  ymd,
  type Plan,
} from '@lc/plan-domain'
import { useEffect, useState } from 'react'

import type { PlannerSearch, PlannerView, PlannerZoom } from './search'
import { slideTo, type SlideHint } from './slide'

function defaultWeek(plan: Plan) {
  const now = nowMinsk()
  const first = planStart(plan)
  return mondayOf(now < first ? first : now)
}

/** The first Monday of a month: its Thursday is always inside that month. */
const firstWeekOf = (month: number) => mondayOf(month + 6 * DAY)
const yearOf = (t: number) => new Date(t).getUTCFullYear()

const ZOOM: (PlannerZoom | undefined)[] = ['compact', undefined, 'large']
const HOUR_HEIGHT = { compact: 40, normal: 56, large: 84 }

/** `on` while the week grid shows all 24 hours; absent while it shows the hours around the events */
export const FULL_DAY_KEY = 'learning-curve:full-day'

/** What the URL says is on screen, as dates, and the ways to move it. */
export function usePlannerView(
  plan: Plan,
  search: PlannerSearch,
  onSearchChange: (patch: PlannerSearch, hint?: SlideHint) => void,
) {
  const view: PlannerView = search.view ?? 'week'
  const expanded = search.expanded === true
  // All 24 hours is remembered per browser, read after mount so the first render matches the server's HTML; a link
  // may still ask for it.
  const [keptFullDay, setKeptFullDay] = useState(false)
  useEffect(() => {
    try {
      setKeptFullDay(localStorage.getItem(FULL_DAY_KEY) === 'on')
    } catch {
      // storage unavailable: the URL alone says
    }
  }, [])
  const fullDay = search.fullDay === true || keptFullDay
  const workWeek = search.workWeek === true
  const weekStart = search.week ? mondayOf(parseLocal(search.week)) : defaultWeek(plan)
  // The month and the year a week belongs to are those of its Thursday, so a week that straddles two is not lost.
  const monthStart = startOfMonth(weekStart + 3 * DAY)
  const monthGridStart = mondayOf(monthStart)
  const monthWeeks = Math.ceil((startOfMonth(monthStart, 1) - monthGridStart) / (7 * DAY))
  // The year view runs twelve months from the month on screen, so in December it still shows the plan ahead.
  const yearStart = monthStart
  const yearEnd = startOfMonth(yearStart, 11)

  // Without a day in the URL the day view shows today, or the Monday of a week that today is not in.
  const today = startOfDay(nowMinsk())
  const dayStart = search.day
    ? startOfDay(parseLocal(search.day))
    : today >= weekStart && today < weekStart + 7 * DAY
      ? today
      : weekStart
  /** The day columns of the grid: one day, a work week or a week */
  const grid = view === 'day' ? { start: dayStart, days: 1 } : { start: weekStart, days: workWeek ? 5 : 7 }

  /** The URL keys of the period that holds `day`, in the view that is on screen */
  const periodOf = (day: number): PlannerSearch => ({
    week: ymd(mondayOf(day)),
    day: view === 'day' ? ymd(day) : undefined,
  })
  /** The days on screen, for telling which way another day lies. The year and the list do not slide. */
  const shown =
    view === 'day'
      ? { start: dayStart, days: 1 }
      : view === 'week'
        ? { start: weekStart, days: 7 }
        : view === 'month'
          ? // Every day the month's grid draws, the ends of its neighbours too: a day already drawn is not gone to.
            { start: monthGridStart, days: monthWeeks * 7 }
          : null
  const hintTo = (day: number, live = false): SlideHint | undefined => {
    const slide = shown && slideTo(shown, day)
    if (!slide) return undefined
    return { slide, axis: view === 'month' ? 'y' : 'x', ...(live && { live }) }
  }
  const change = (patch: PlannerSearch, hint: SlideHint | undefined) =>
    hint ? onSearchChange(patch, hint) : onSearchChange(patch)
  /** Shows the period that holds `day`, in the view that is on screen */
  const goTo = (day: number, live = false) => change(periodOf(day), hintTo(day, live))
  const zoomBy = (direction: 1 | -1) => {
    const next = Math.max(0, Math.min(ZOOM.length - 1, ZOOM.indexOf(search.zoom) + direction))
    onSearchChange({ zoom: ZOOM[next] })
  }

  const lastDay = weekStart + (grid.days - 1) * DAY
  const titles: Record<PlannerView, string> = {
    day: `${fmtDay(dayStart)} ${yearOf(dayStart)}`,
    week: `${fmtShort(weekStart)} – ${fmtShort(lastDay)} ${yearOf(lastDay)}`,
    month: fmtMonth(monthStart),
    year: `${fmtMonthShort(yearStart)} ${yearOf(yearStart)} – ${fmtMonthShort(yearEnd)} ${yearOf(yearEnd)}`,
    list: '',
  }
  const steps: Record<PlannerView, (direction: 1 | -1) => number> = {
    day: (direction) => dayStart + direction * DAY,
    week: (direction) => weekStart + direction * 7 * DAY,
    month: (direction) => firstWeekOf(startOfMonth(monthStart, direction)),
    year: (direction) => firstWeekOf(startOfMonth(monthStart, 12 * direction)),
    list: () => weekStart,
  }

  return {
    view,
    expanded,
    fullDay,
    workWeek,
    weekStart,
    dayStart,
    grid,
    monthStart,
    monthGridStart,
    monthWeeks,
    /** The first month of the year view, wall-clock ms */
    yearStart,
    hourHeight: HOUR_HEIGHT[search.zoom ?? 'normal'],
    /** The day the date picker shows as chosen */
    anchorDay: view === 'day' ? dayStart : weekStart,
    /** The period on screen, as the toolbar names it */
    title: titles[view],
    periodOf,
    goTo,
    /** One period back or forward: a day, a week, a month or a year, as the view has it */
    step: (direction: 1 | -1, live = false) => goTo(steps[view](direction), live),
    /** Which way the calendar would go to show `day`, or undefined when it is on screen */
    hintTo,
    today: () => {
      const week = defaultWeek(plan)
      const day = view === 'day' ? (today >= week && today < week + 7 * DAY ? today : week) : week + 3 * DAY
      change({ week: undefined, day: undefined }, hintTo(day))
    },
    show: (next: PlannerView) => onSearchChange({ view: next, day: next === 'day' ? search.day : undefined }),
    /** Opens one day in the day view */
    showDay: (day: number) => onSearchChange({ view: 'day', day: ymd(day), week: ymd(mondayOf(day)) }),
    /** Opens the week that holds `day` */
    showWeek: (day: number) => onSearchChange({ view: 'week', week: ymd(mondayOf(day)), day: undefined }),
    toggleFullDay: () => {
      const next = !fullDay
      setKeptFullDay(next)
      try {
        if (next) localStorage.setItem(FULL_DAY_KEY, 'on')
        else localStorage.removeItem(FULL_DAY_KEY)
      } catch {
        // ignore: the choice then lasts as long as the URL does
      }
      onSearchChange({ fullDay: next ? true : undefined })
    },
    toggleExpanded: () => onSearchChange({ expanded: expanded ? undefined : true }),
    hideDone: search.hideDone === true,
    toggleHideDone: () => onSearchChange({ hideDone: search.hideDone ? undefined : true }),
    threads: search.threads !== false,
    toggleThreads: () => onSearchChange({ threads: search.threads === false ? undefined : false }),
    toggleWorkWeek: () => onSearchChange({ workWeek: workWeek ? undefined : true }),
    canZoomIn: search.zoom !== 'large',
    canZoomOut: search.zoom !== 'compact',
    zoomIn: () => zoomBy(1),
    zoomOut: () => zoomBy(-1),
  }
}

export type PlannerViewState = ReturnType<typeof usePlannerView>
