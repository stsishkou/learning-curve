/// Something the numbers of the last days say about the plan itself: where it could be changed.
public enum DayHint: Hashable, Sendable {
    /// Today holds more than a day may
    case overDayLimit(minutes: Int)
    /// The week's budget is worked off
    case weekDone(minutes: Int)
    /// Work was taken ahead on `days` of the last `of` days: the days could hold more
    case roomInDay(days: Int, of: Int)
    /// Sessions take this share of their planned time, in percent
    case quicker(percent: Int)
    case slower(percent: Int)
    /// At this pace the work runs out so many days before the plan ends, or after it; with the share of its work each
    /// week ahead does, in percent, once it comes from the worked weeks
    case early(days: Int, share: Int? = nil)
    case late(days: Int, share: Int? = nil)
    /// Too little is logged for a pace: the plan at ×1 runs over by the missed sessions carried on
    case lateAsPlanned(days: Int)

    /// The few hints worth a line, the most pressing first
    public static func of(_ progress: StudyProgress) -> [DayHint] {
        var hints: [DayHint] = []
        if let limit = progress.dayLimit, progress.today.planned > limit {
            hints.append(.overDayLimit(minutes: Int(limit)))
        }
        if progress.week.budget > 0, progress.week.done >= progress.week.budget {
            hints.append(.weekDone(minutes: Int(progress.week.budget)))
        }
        let ahead = progress.days.count { $0.pulled > 0 }
        if ahead >= 3 { hints.append(.roomInDay(days: ahead, of: progress.days.count)) }
        if let pace = progress.pace {
            let percent = Int((pace * 100).rounded())
            if percent <= 90 { hints.append(.quicker(percent: percent)) }
            if percent >= 115 { hints.append(.slower(percent: percent)) }
        }
        if let planned = progress.planned.flatMap(MinskDay.number), let finish = progress.finish.flatMap(MinskDay.number) {
            let share = progress.weekShare.map { Int(($0 * 100).rounded()) }
            if finish < planned { hints.append(.early(days: planned - finish, share: share)) }
            if finish > planned {
                hints.append(
                    progress.pace == nil
                        ? .lateAsPlanned(days: finish - planned) : .late(days: finish - planned, share: share)
                )
            }
        }
        return Array(hints.prefix(3))
    }
}
