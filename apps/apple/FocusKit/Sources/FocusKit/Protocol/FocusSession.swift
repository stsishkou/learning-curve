/// A session as a row of the queue shows it
public struct FocusSession: Codable, Equatable, Identifiable, Sendable {
    public var uid: String
    public var title: String
    /// The calendar's id
    public var calendar: String
    public var calendarName: String
    /// The calendar's labels, such as a provider or a program
    public var labels: [String]
    public var color: String
    /// Minsk wall-clock, `YYYY-MM-DDTHH:mm`
    public var start: String
    public var end: String
    /// Planned minutes
    public var planned: Double
    /// Only an open row can be timed
    public var state: SessionState = .open
    public var allDay = false
    /// The event's own reminder; nil when it takes the lead this Mac keeps
    public var reminder: SessionReminder?
    /// What the next put-off may be; nil for the first step this Mac keeps, and from an older planner
    public var putOff: FocusPutOff?

    public var id: String { uid }

    /// The clock, written as the plan writes it, is inside the row's hours
    public func runs(at local: String) -> Bool {
        !allDay && start <= local && local < end
    }

    /// The title without the course it opens with: a plan's titles are `<Course> — <Topic>`, and in a list of one
    /// course's sessions the course is the part that never changes.
    public var topic: String {
        guard let dash = title.range(of: " — ") else { return title }
        let rest = title[dash.upperBound...]
        return rest.isEmpty ? title : String(rest)
    }
}

extension FocusSession {
    // A planner older than the app does not say what a row is: its rows were all open sessions.
    public init(from decoder: any Decoder) throws {
        let fields = try decoder.container(keyedBy: CodingKeys.self)
        uid = try fields.decode(String.self, forKey: .uid)
        title = try fields.decode(String.self, forKey: .title)
        calendar = try fields.decode(String.self, forKey: .calendar)
        calendarName = try fields.decode(String.self, forKey: .calendarName)
        labels = try fields.decode([String].self, forKey: .labels)
        color = try fields.decode(String.self, forKey: .color)
        start = try fields.decode(String.self, forKey: .start)
        end = try fields.decode(String.self, forKey: .end)
        planned = try fields.decode(Double.self, forKey: .planned)
        state = try fields.decodeIfPresent(SessionState.self, forKey: .state) ?? .open
        allDay = try fields.decodeIfPresent(Bool.self, forKey: .allDay) ?? false
        reminder = try fields.decodeIfPresent(SessionReminder.self, forKey: .reminder)
        putOff = try fields.decodeIfPresent(FocusPutOff.self, forKey: .putOff)
    }
}
