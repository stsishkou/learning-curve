/// The week from Monday, in minutes
public struct WeekCount: Codable, Equatable, Sendable {
    public var planned: Double
    public var done: Double
    /// What a week may hold
    public var budget: Double

    public init(planned: Double, done: Double, budget: Double) {
        self.planned = planned
        self.done = done
        self.budget = budget
    }
}
