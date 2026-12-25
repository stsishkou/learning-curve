import { fmtHours, fmtShort } from '@lc/i18n/format'
import { m } from '@lc/i18n/messages'
import { hm, parseLocal, type HistoryStep } from '@lc/plan-domain'

import { awayKindName, dayKindName, studyTimeText } from '../../../shared/ui'
import { stepKind } from './digest'

const sign = (n: number) => (n < 0 ? '−' : '+')

/** `+1 d 2 h`, `−1 h`: the hours carry a sign of their own only when they go the other way. */
function shiftAmount(days = 0, hours = 0): string {
  const parts: string[] = []
  if (days) parts.push(`${sign(days)}${m.duration_d({ count: Math.abs(days) })}`)
  if (hours) parts.push(`${days && sign(days) === sign(hours) ? '' : sign(hours)}${fmtHours(Math.abs(hours))}`)
  return parts.join(' ')
}

/** One line that says what a step of the history did. */
export function describeStep(step: HistoryStep): string {
  const { change, subject } = step
  switch (change.type) {
    case 'event.add':
      return change.moves || change.splits
        ? m.history_added_rebalanced({ name: subject })
        : change.slide
          ? m.history_added_slid({ name: subject })
          : m.history_added({ name: subject })
    case 'event.remove':
    case 'calendar.remove':
      return m.trashed({ name: subject })
    case 'calendar.clear':
      return m.calendar_cleared({ name: subject })
    case 'calendar.save':
      return change.id ? m.history_calendar_changed({ name: subject }) : m.history_added({ name: subject })
    case 'calendars.order':
      return m.history_calendars_ordered()
    case 'queue.order':
      return m.history_queue_ordered()
    case 'calendar.hide':
      return change.hidden ? m.history_calendar_hidden({ name: subject }) : m.history_calendar_shown({ name: subject })
    case 'calendar.labels':
      return m.history_labels_set({ name: subject })
    case 'calendar.aside':
      return change.aside ? m.history_aside({ name: subject }) : m.history_picked_up({ name: subject })
    case 'calendar.pause':
      return m.history_pause({ name: subject })
    case 'calendar.finish':
      return change.day === null ? m.history_finish_cleared({ name: subject }) : m.history_finish_set({ name: subject })
    case 'calendar.exam':
      return change.exam === null ? m.history_exam_cleared({ name: subject }) : m.history_exam_set({ name: subject })
    case 'label.rename':
      return change.to === null
        ? m.history_label_removed({ name: change.from })
        : m.history_label_renamed({ from: change.from, to: change.to })
    case 'label.hide':
      return change.hidden
        ? m.history_label_hidden({ name: change.label })
        : m.history_label_shown({ name: change.label })
    case 'trash.restore':
      return m.history_restored()
    case 'trash.empty':
      return change.events || change.calendars
        ? m.history_trash_deleted({ count: (change.events?.length ?? 0) + (change.calendars?.length ?? 0) })
        : m.history_trash_emptied()
    case 'events.shift':
      return m.history_shifted({ amount: shiftAmount(change.days, change.hours), name: subject || m.shift_all() })
    case 'events.slide':
      return m.history_slid({ name: subject || m.shift_all() })
    case 'event.detach':
      if (change.fields?.done !== undefined) return m.history_done({ name: subject })
      return m.history_moved({ name: subject })
    case 'event.following':
      return change.patch ? m.history_following({ name: subject }) : m.history_following_stopped({ name: subject })
    case 'event.split':
      return m.history_split({ name: subject, count: change.parts.length })
    case 'events.move':
      if (change.reason === 'rebalance') return m.history_rebalanced({ name: subject })
      return change.paced
        ? m.history_replanned({ count: change.moves.length })
        : m.history_moved_many({ count: change.moves.length })
    case 'events.done':
      if (subject && change.uids.length === 1) {
        return change.done ? m.history_done({ name: subject }) : m.history_not_done({ name: subject })
      }
      return m.history_done_many({ count: change.uids.length })
    case 'session.finish':
      return m.history_done({ name: subject })
    case 'session.pull':
      return m.history_pulled({ name: subject })
    case 'session.continue': {
      const start = parseLocal(change.start)
      return m.history_continued({
        name: subject,
        time: `${fmtShort(start)} ${hm(start)}–${hm(parseLocal(change.end))}`,
      })
    }
    case 'plan.rename':
      return m.history_renamed({ name: subject })
    case 'plan.budget':
      return m.history_budget({ hours: fmtHours(change.hours) })
    case 'plan.dayLimit':
      return change.hours === null ? m.history_day_limit_off() : m.history_day_limit({ hours: fmtHours(change.hours) })
    case 'plan.quiet':
      return change.on ? m.history_quiet_on() : m.history_quiet_off()
    case 'plan.goodHours':
      return change.on ? m.history_good_hours_on() : m.history_good_hours_off()
    case 'plan.streak':
      return change.shown ? m.history_streak_shown() : m.history_streak_hidden()
    case 'streak.pause': {
      const week = fmtShort(parseLocal(`${change.week}T00:00`))
      return change.paused ? m.history_streak_paused({ week }) : m.history_streak_resumed({ week })
    }
    case 'week.capacity': {
      const week = fmtShort(parseLocal(`${change.week}T00:00`))
      if (!change.capacity) return m.history_week_usual({ week })
      return 'share' in change.capacity
        ? m.history_week_share({ week, percent: Math.round(change.capacity.share * 100) })
        : m.history_week_hours({ week, hours: fmtHours(change.capacity.hours) })
    }
    case 'plan.studyTime':
      return change.windows === null
        ? m.history_study_time_off()
        : m.history_study_time({ text: studyTimeText(change.windows) })
    case 'plan.away': {
      const kind = awayKindName(change.kind)
      return change.switches === null ? m.history_away_usual({ kind }) : m.history_away({ kind })
    }
    case 'day.save': {
      const { from, to = from, name, kind } = change.entry
      const days =
        from === to
          ? fmtShort(parseLocal(`${from}T00:00`))
          : `${fmtShort(parseLocal(`${from}T00:00`))} – ${fmtShort(parseLocal(`${to}T00:00`))}`
      return change.slide
        ? m.history_day_saved_slid({ name: name ?? dayKindName(kind), days })
        : change.moves || change.splits
          ? m.history_day_saved_rebalanced({ name: name ?? dayKindName(kind), days })
          : m.history_day_saved({ name: name ?? dayKindName(kind), days })
    }
    case 'day.remove':
      return m.history_day_removed({ name: subject })
    case 'plan.countdown':
      return subject ? m.history_countdown({ name: subject }) : m.history_countdown_nearest()
    case 'reviews.plan':
      return m.history_reviews({ name: subject })
    case 'week.review':
      return m.history_week_reviewed({ week: fmtShort(parseLocal(`${change.week}T00:00`)) })
    case 'course.add':
      return m.history_course({ name: subject, count: change.sessions.length })
    case 'events.add':
      return subject ? m.history_added({ name: subject }) : m.history_added_many({ count: change.events.length })
    case 'goal.draft':
      return subject
        ? m.history_goal_drafted({ name: subject })
        : m.history_goals_drafted({ count: change.goals.length })
    case 'goal.decide':
      return m.history_goals_decided({ kept: change.keep.length, dropped: change.drop.length })
    case 'event.patch':
      break
  }
  const { patch } = change
  if (!patch) return m.history_reset({ name: subject })
  if (patch.skipped) return m.history_session_skipped({ name: subject })
  if (patch.done !== undefined) {
    return patch.done ? m.history_done({ name: subject }) : m.history_not_done({ name: subject })
  }
  if (patch.unfinished) return m.history_unfinished({ name: subject })
  if (patch.actual !== undefined) return m.history_spent({ name: subject })
  if (patch.skip) return m.history_skipped({ name: subject })
  const onlyTime = Object.keys(patch).every((key) => key === 'start' || key === 'end' || key === 'rrule')
  if (!onlyTime) return m.changed_event({ title: subject })
  return stepKind(step) === 'resized' ? m.history_resized({ name: subject }) : m.history_moved({ name: subject })
}

/** `describeStep`, and how many earlier changes the step holds: undoing it takes them back too. */
export function describeWhole(step: HistoryStep): string {
  const label = describeStep(step)
  return step.folded ? m.history_with_earlier({ label, count: step.folded }) : label
}
