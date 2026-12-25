/// What a face draws at one moment
public struct Reading: Equatable, Sendable {
    /// Stopwatch ms
    public var elapsed: Double
    public var running: Bool
    /// nil when nothing is timed
    public var kind: BlockKind?
    /// 0…1 of the block run
    public var fraction: Double
    /// ms of the block left
    public var remaining: Double
    /// A work block of a rhythm, or a break, ran out
    public var over: Bool
    /// ms of the whole block; 0 when nothing is timed
    public var length: Double

    public static let idle = Reading(elapsed: 0, running: false, kind: nil, fraction: 0, remaining: 0, over: false)

    public init(
        elapsed: Double, running: Bool, kind: BlockKind?, fraction: Double, remaining: Double, over: Bool,
        length: Double = 0
    ) {
        self.elapsed = elapsed
        self.running = running
        self.kind = kind
        self.fraction = fraction
        self.remaining = remaining
        self.over = over
        self.length = length
    }
}

/// The reading of `snapshot` at `serverNow`, a moment on the server's clock.
public func reading(_ snapshot: FocusSnapshot, serverNow: Double) -> Reading {
    guard let watch = snapshot.state.watch else { return .idle }
    let elapsed = elapsedAt(watch, at: serverNow)
    let running = watch.startedAt != nil
    guard let block = snapshot.block else {
        return Reading(elapsed: elapsed, running: running, kind: nil, fraction: 0, remaining: 0, over: false)
    }
    let run: Double
    let ends: Bool
    switch block.kind {
    case .work:
        run = elapsed - block.from
        ends = snapshot.state.rhythm.mode != .session
    case .rest:
        run = block.length - ((block.until ?? serverNow) - serverNow)
        ends = true
    }
    let spent = min(block.length, max(0, run))
    return Reading(
        elapsed: elapsed,
        running: running,
        kind: block.kind,
        fraction: block.length > 0 ? spent / block.length : 0,
        remaining: block.length - spent,
        over: ends && block.length > 0 && spent >= block.length,
        length: block.length
    )
}

extension Reading {
    /// The time written beside a face. The ring, the hourglass, the tide and the candle empty, the sundown ends and the fuse
    /// burns away, so
    /// they are read as time left, as a break always is; the other faces fill, so they are read as the stopwatch. Past their block they show the
    /// stopwatch too. `counting` sets the way for every face; a break still counts down, and a block that ran out
    /// has nothing left to count down.
    public func shownTime(for face: FaceKind, counting: TimeCounting = .face) -> Double {
        if kind == .rest { return remaining }
        let down = counting == .down || (counting == .face && face.empties)
        return down && remaining > 0 ? remaining : elapsed
    }
}
