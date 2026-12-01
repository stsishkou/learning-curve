/// Says when a block ends, once. Only an end seen happening counts: an app opened on a block that already ran out
/// stays quiet, as the page does after a reload.
public struct BlockAnnouncer: Sendable {
    private var key: String?
    private var over = false

    public init() {}

    public mutating func due(_ reading: Reading, key: String?) -> Announcement? {
        let seen = self.key == key && key != nil
        let ended = seen && !over && reading.over
        self.key = key
        over = reading.over
        guard ended else { return nil }
        return reading.kind == .rest ? .restOver : .workOver
    }
}
