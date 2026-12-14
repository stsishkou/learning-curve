/// The app the person was in before this one came forward, by process id. The menu's popover brings this app to the
/// front, so the app before it is the last other one that was active, or the one in front when this app started.
public struct PriorApp: Sendable {
    public let own: Int32
    public private(set) var last: Int32?

    public init(own: Int32, front: Int32?) {
        self.own = own
        activated(front)
    }

    public mutating func activated(_ app: Int32?) {
        guard let app, app != own else { return }
        last = app
    }

    /// The app in front when it is another, else the last other one
    public func before(front: Int32?) -> Int32? {
        guard let front, front != own else { return last }
        return front
    }
}
