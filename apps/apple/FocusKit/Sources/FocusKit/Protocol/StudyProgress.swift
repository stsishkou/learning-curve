/// How the person stands against the plan today, as the planner reckons it. Minutes, and days as `YYYY-MM-DD`.
public struct StudyProgress: Codable, Equatable, Sendable {
    public var today: DayCount
    public var week: WeekCount
    /// The most a day may hold; nil without a limit
    public var dayLimit: Double?
    /// Real time per planned time of the logged sessions; nil until enough are logged to say
    public var pace: Double?
    /// Study days in a row with something done
    public var streak: Int
    /// The day of the last planned session; nil when nothing is left
    public var planned: String?
    /// The day the work runs out at this pace
    public var finish: String?
    /// The last two weeks, today last
    public var days: [ProgressDay]

    public init(
        today: DayCount, week: WeekCount, dayLimit: Double? = nil, pace: Double? = nil, streak: Int = 0,
        planned: String? = nil, finish: String? = nil, days: [ProgressDay] = []
    ) {
        self.today = today
        self.week = week
        self.dayLimit = dayLimit
        self.pace = pace
        self.streak = streak
        self.planned = planned
        self.finish = finish
        self.days = days
    }
}
