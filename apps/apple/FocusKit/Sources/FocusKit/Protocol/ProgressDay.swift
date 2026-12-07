/// One day of study, in minutes
public struct ProgressDay: Codable, Equatable, Identifiable, Sendable {
    /// `YYYY-MM-DD`
    public var day: String
    /// The sessions the day holds, the ones taken ahead from a later day among them
    public var planned: Double
    /// Of those, the ones done, at their planned length
    public var done: Double
    /// Of the done ones, those taken ahead: work the day's own plan did not ask for
    public var pulled: Double

    public var id: String { day }

    public init(day: String, planned: Double, done: Double, pulled: Double) {
        self.day = day
        self.planned = planned
        self.done = done
        self.pulled = pulled
    }
}
