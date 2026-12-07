/// Today's sessions, in minutes
public struct DayCount: Codable, Equatable, Sendable {
    public var planned: Double
    /// The done ones, at their planned length
    public var done: Double
    /// What the done ones really took
    public var spent: Double
    /// The done ones that were taken ahead from a later day
    public var pulled: Double

    public init(planned: Double, done: Double, spent: Double, pulled: Double) {
        self.planned = planned
        self.done = done
        self.spent = spent
        self.pulled = pulled
    }
}
