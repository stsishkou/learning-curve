import Foundation
import Synchronization

@testable import FocusKit

/// A server the test scripts: what it answers, when, and what it was sent.
final class FakeTransport: FocusTransport {
    private struct State {
        var sent: [FocusCommand] = []
        var answers: [Result<SendOutcome, any Error>] = []
        var snapshots: [Result<FocusSnapshot, any Error>] = []
        var holding = false
        var gate: CheckedContinuation<Void, Never>?
        var streams: [AsyncThrowingStream<FocusSnapshot, any Error>.Continuation] = []
    }

    private let state = Mutex(State())

    var sent: [FocusCommand] { state.withLock { $0.sent } }
    var opened: Int { state.withLock { $0.streams.count } }

    func answer(_ outcome: SendOutcome) { state.withLock { $0.answers.append(.success(outcome)) } }
    func failSend() { state.withLock { $0.answers.append(.failure(URLError(.cannotConnectToHost))) } }
    func failSend(with error: any Error) { state.withLock { $0.answers.append(.failure(error)) } }
    func failSnapshot(with error: any Error) { state.withLock { $0.snapshots.append(.failure(error)) } }
    func serve(_ snapshot: FocusSnapshot) { state.withLock { $0.snapshots.append(.success(snapshot)) } }
    func hold() { state.withLock { $0.holding = true } }

    func release() {
        let gate = state.withLock { state in
            state.holding = false
            defer { state.gate = nil }
            return state.gate
        }
        gate?.resume()
    }

    func push(_ snapshot: FocusSnapshot, stream index: Int = 0) {
        state.withLock { $0.streams[index] }.yield(snapshot)
    }

    func drop(stream index: Int = 0) {
        state.withLock { $0.streams[index] }.finish(throwing: URLError(.networkConnectionLost))
    }

    func snapshot() async throws -> FocusSnapshot {
        let next = state.withLock { $0.snapshots.isEmpty ? nil : $0.snapshots.removeFirst() }
        guard let next else { throw URLError(.cannotConnectToHost) }
        return try next.get()
    }

    func send(_ command: FocusCommand) async throws -> SendOutcome {
        let held = state.withLock { state in
            state.sent.append(command)
            return state.holding
        }
        if held {
            await withCheckedContinuation { gate in
                let late = state.withLock { state in
                    if state.holding { state.gate = gate }
                    return !state.holding
                }
                if late { gate.resume() }
            }
        }
        let next = state.withLock { $0.answers.isEmpty ? nil : $0.answers.removeFirst() }
        guard let next else { throw URLError(.cannotConnectToHost) }
        return try next.get()
    }

    func events() -> AsyncThrowingStream<FocusSnapshot, any Error> {
        let (stream, continuation) = AsyncThrowingStream<FocusSnapshot, any Error>.makeStream()
        state.withLock { $0.streams.append(continuation) }
        return stream
    }
}

/// A clock the test moves
final class TestClock: Sendable {
    private let value: Mutex<Double>
    init(_ start: Double) { value = Mutex(start) }
    var now: Double { value.withLock { $0 } }
    func advance(_ ms: Double) { value.withLock { $0 += ms } }
}

/// Waits for something another task does, a few milliseconds at most.
@MainActor func until(_ what: String = "", _ condition: @MainActor () -> Bool) async throws {
    for _ in 0..<2000 {
        if condition() { return }
        try await Task.sleep(for: .milliseconds(1))
    }
    throw TimedOut(what: what)
}

struct TimedOut: Error { var what: String }
