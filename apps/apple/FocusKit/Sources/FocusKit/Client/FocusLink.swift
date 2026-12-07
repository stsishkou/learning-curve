import Foundation

/// `learningcurve://focus?session=<uid>`: the one way anything talks to the app directly.
public enum FocusLink {
    public static let scheme = "learningcurve"

    /// The link is one of ours, with or without a session
    public static func opens(_ url: URL) -> Bool {
        url.scheme?.lowercased() == scheme && url.host()?.lowercased() == "focus"
    }

    public static func session(from url: URL) -> String? {
        guard opens(url), let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems,
            let uid = items.first(where: { $0.name == "session" })?.value, !uid.isEmpty
        else { return nil }
        return uid
    }

    public static func url(session uid: String) -> URL? {
        var parts = URLComponents()
        parts.scheme = scheme
        parts.host = "focus"
        parts.queryItems = [URLQueryItem(name: "session", value: uid)]
        return parts.url
    }

    /// What a link to `uid` asks the stopwatch for: a start of that session when it is in today's list and no
    /// session is being timed right now. A link never takes the stopwatch away from a running session.
    public static func press(for uid: String?, in snapshot: FocusSnapshot?) -> FocusPress? {
        guard let uid, let snapshot, snapshot.canCommand, snapshot.queue.contains(where: { $0.uid == uid }),
            snapshot.state.watch?.startedAt == nil
        else { return nil }
        return .start(uid: uid)
    }
}
