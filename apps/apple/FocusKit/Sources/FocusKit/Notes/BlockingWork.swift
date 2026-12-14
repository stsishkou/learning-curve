import Foundation

/// Work that holds its thread, such as an AppleScript waiting on a browser: it runs on a thread of its own, never on
/// the main actor or Swift's pool, and is given up on at a deadline while it finishes unheard.
public enum BlockingWork {
    public static func run<T: Sendable>(
        within limit: Duration, otherwise fallback: T, _ work: @escaping @Sendable () -> T
    ) async -> T {
        await withCheckedContinuation { continuation in
            let answer = OneAnswer(continuation)
            Thread.detachNewThread { answer.give(work()) }
            Task {
                try? await Task.sleep(for: limit)
                answer.give(fallback)
            }
        }
    }
}
