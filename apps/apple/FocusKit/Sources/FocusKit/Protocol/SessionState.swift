/// What a row is: a session to time, one finished or given up, or something on the day that is no session
public enum SessionState: String, Codable, Sendable {
    case open, done, skipped, event
}
