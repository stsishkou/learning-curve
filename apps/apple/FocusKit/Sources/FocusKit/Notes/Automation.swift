/// What macOS answers when asked whether this app may send a browser Apple Events
public enum Automation: Equatable, Sendable {
    case allowed
    /// The person was never asked: asking brings up the system's question, once per browser.
    case notAsked
    /// The person said no; only System Settings, Privacy & Security, Automation changes it.
    case refused
    /// The browser is not running, or macOS could not tell.
    case unavailable

    /// From the status of `AEDeterminePermissionToAutomateTarget`
    public init(status: Int32) {
        switch status {
        case 0: self = .allowed
        case -1744: self = .notAsked  // errAEEventWouldRequireUserConsent
        case -1743: self = .refused  // errAEEventNotPermitted
        default: self = .unavailable
        }
    }
}
