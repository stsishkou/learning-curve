import Synchronization

/// A continuation resumed by whichever of two answers comes first; the other is dropped.
final class OneAnswer<T: Sendable>: Sendable {
    private let waiting: Mutex<CheckedContinuation<T, Never>?>

    init(_ continuation: CheckedContinuation<T, Never>) {
        waiting = Mutex(continuation)
    }

    func give(_ value: T) {
        waiting.withLock { continuation in
            continuation?.resume(returning: value)
            continuation = nil
        }
    }
}
