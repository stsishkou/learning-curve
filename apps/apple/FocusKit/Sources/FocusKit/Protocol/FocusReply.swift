/// What a command comes to
public struct FocusReply: Decodable, Equatable, Sendable {
    public var snapshot: FocusSnapshot
    public var finished: FocusFinished?
    public var confirm: FocusConfirm?

    public init(snapshot: FocusSnapshot, finished: FocusFinished? = nil, confirm: FocusConfirm? = nil) {
        self.snapshot = snapshot
        self.finished = finished
        self.confirm = confirm
    }
}
