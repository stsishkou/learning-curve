import Foundation

/// The address that shows the planner, in the browser or in the desktop window (`docs/specs/planner-window.md`).
public enum PlannerURL {
    public static let scheme = "learningcurve-planner"
    public static let desktopBundleID = "com.learningcurve.planner"

    /// The desktop window is used only while it runs: this app never starts it.
    public static func place(desktopRunning: Bool) -> PlannerPlace {
        desktopRunning ? .desktop : .browser
    }

    /// The planner, or the dialog of the event `uid`, in `place`. The desktop window knows its own server, so
    /// its link carries no address.
    public static func url(base: URL, event uid: String?, in place: PlannerPlace) -> URL {
        let event = uid.flatMap { $0.isEmpty ? nil : [URLQueryItem(name: "event", value: $0)] } ?? []
        switch place {
        case .browser:
            return event.isEmpty ? base : base.appending(queryItems: event)
        case .desktop:
            var parts = URLComponents()
            parts.scheme = scheme
            parts.host = "open"
            parts.queryItems = event.isEmpty ? nil : event
            return parts.url ?? base
        }
    }
}
