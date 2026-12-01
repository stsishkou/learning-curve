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

    public var id: String { uid }

    /// The title without the course it opens with: a plan's titles are `<Course> — <Topic>`, and in a list of one
    /// course's sessions the course is the part that never changes.
    public var topic: String {
        guard let dash = title.range(of: " — ") else { return title }
        let rest = title[dash.upperBound...]
        return rest.isEmpty ? title : String(rest)
    }
}
