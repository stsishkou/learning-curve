/// Everything a screen needs to draw the stopwatch and the queue, so it holds no rule of its own.
public struct FocusSnapshot: Codable, Equatable, Sendable {
    public var state: FocusState
    /// The server's clock when this was made: a screen measures against it, not against its own
    public var now: Double
    public var queue: [FocusSession]
    /// The open sessions after the queue, by start
    public var more: [FocusSession]
    /// Everything on today's page of the plan, by start; empty from a planner older than the app
    public var today: [FocusSession] = []
    /// The uid the page would time now
    public var current: String?
    public var block: FocusBlock?
    /// false for a reader and on a read-only host
    public var canCommand: Bool
    /// How the day and the last two weeks stand against the plan; nil from a planner older than the app
    public var progress: StudyProgress?
    /// The days away from today through the next six, by day; empty when there are none or from an older planner
    public var away: [AwayDay] = []
}

extension FocusSnapshot {
    public init(from decoder: any Decoder) throws {
        let fields = try decoder.container(keyedBy: CodingKeys.self)
        state = try fields.decode(FocusState.self, forKey: .state)
        now = try fields.decode(Double.self, forKey: .now)
        queue = try fields.decode([FocusSession].self, forKey: .queue)
        more = try fields.decode([FocusSession].self, forKey: .more)
        today = try fields.decodeIfPresent([FocusSession].self, forKey: .today) ?? []
        current = try fields.decodeIfPresent(String.self, forKey: .current)
        block = try fields.decodeIfPresent(FocusBlock.self, forKey: .block)
        canCommand = try fields.decode(Bool.self, forKey: .canCommand)
        progress = try fields.decodeIfPresent(StudyProgress.self, forKey: .progress)
        away = try fields.decodeIfPresent([AwayDay].self, forKey: .away) ?? []
    }
}
