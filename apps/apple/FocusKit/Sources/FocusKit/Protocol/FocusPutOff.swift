/// What the next put-off of an event may be, as the planner works it out: it grows with each one of the day, and goes
/// to another day once the evening's study hours are over
public struct FocusPutOff: Codable, Equatable, Sendable {
    /// Put off today already: the minutes the next one takes; nil, the first step this Mac keeps
    public var minutes: Int?
    /// When the last study window of its day ends, Minsk wall-clock
    public var until: String?
    /// The start of the next free slot on a later day
    public var next: String?

    public init(minutes: Int? = nil, until: String? = nil, next: String? = nil) {
        self.minutes = minutes
        self.until = until
        self.next = next
    }
}
