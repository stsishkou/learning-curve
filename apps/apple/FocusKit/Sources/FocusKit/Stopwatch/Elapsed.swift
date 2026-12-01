/// The stopwatch's time at the moment `at`. It keeps the moment it was started, not a count.
public func elapsedAt(_ watch: FocusWatch?, at: Double) -> Double {
    guard let watch else { return 0 }
    guard let startedAt = watch.startedAt else { return watch.banked }
    return watch.banked + max(0, at - startedAt)
}

/// The state after a start or a pause, so those two show before the server answers; nil for every other press,
/// which waits. It follows `reduceFocus` in `packages/plan-domain/src/focus/commands.ts`, and the transition
/// fixtures hold the two together.
public func reduce(_ state: FocusState, _ command: FocusCommand) -> FocusState? {
    var next = state
    switch command.press {
    case .start(let uid):
        let same = state.watch?.uid == uid ? state.watch : nil
        next.watch = FocusWatch(
            uid: uid,
            startedAt: command.at,
            banked: elapsedAt(same, at: command.at),
            began: same?.began ?? command.at
        )
        if next.sitting?.uid == uid { next.sitting?.restUntil = nil }
    case .pause:
        if let watch = state.watch {
            next.watch = FocusWatch(
                uid: watch.uid,
                startedAt: nil,
                banked: elapsedAt(watch, at: command.at),
                began: watch.began
            )
        }
    default:
        return nil
    }
    next.revision += 1
    return next
}
