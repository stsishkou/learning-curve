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
    /// Weeks in a row that met their bar (`docs/specs/rewards.md`); nil from a server older than the week streak
    public var weeks: Int?
    /// The day of the last planned session; nil when nothing is left
    public var planned: String?
    /// The day the work runs out at this pace
    public var finish: String?
    /// The share of its work each week ahead does in `finish` once it comes from the worked weeks; nil while it is all
    /// of it, or from an older server
    public var weekShare: Double?
    /// The last two weeks, today last
    public var days: [ProgressDay]

    public init(
        today: DayCount, week: WeekCount, dayLimit: Double? = nil, pace: Double? = nil, streak: Int = 0,
        weeks: Int? = nil, planned: String? = nil, finish: String? = nil, weekShare: Double? = nil, days: [ProgressDay] = []
    ) {
        self.today = today
        self.week = week
        self.dayLimit = dayLimit
        self.pace = pace
        self.streak = streak
        self.weeks = weeks
        self.planned = planned
        self.finish = finish
        self.weekShare = weekShare
        self.days = days
    }
}
