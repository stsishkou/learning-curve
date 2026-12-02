import Foundation
import Observation

/// The shared stopwatch as one app holds it between the server's answers. It keeps no count: it draws the last
/// snapshot against the server's clock, so it stays readable while the server cannot be reached.
@Observable @MainActor
public final class FocusModel {
    public enum Notice: Equatable, Sendable {
        /// The last press lost to one made on another screen
        case changedElsewhere
        /// The server refused the last press, in its words
        case refused(String)
        /// A finish did not reach the server and is not sent again: it has to be pressed again
        case unsent
        /// The server's answer to the last press could not be read
        case unreadable
    }

    public private(set) var snapshot: FocusSnapshot?
    /// The last request or the stream failed
    public private(set) var offline = false
    /// The server answers, but not in the protocol this app knows
    public private(set) var unreadable = false
    public private(set) var notice: Notice?
    /// A long run asks how to log it
    public private(set) var confirm: FocusConfirm?
    public private(set) var finished: FocusFinished?
    /// How the talk with the server has gone, for a screen that shows it
    public private(set) var health = ConnectionHealth()
    /// A press is unanswered: no other is taken
    public var waiting: Bool { pending != nil }
    public var canCommand: Bool { snapshot?.canCommand == true }

    private let transport: any FocusTransport
    private let retry: Duration
    private let clock: @Sendable () -> Double
    /// What to add to this device's clock to read the server's
    private var offset = 0.0
    private var pending: FocusCommand?
    /// The last snapshot the server gave; `snapshot` may run a press ahead of it
    private var server: FocusSnapshot?
    /// The pending press never reached the server and is to be sent again
    private var kept = false
    private var resending: Task<Void, Never>?
    /// A session a link asked for before the first snapshot came
    private var asked: String?
    /// When the notice or the logged time was last set, on this device's clock
    private var saidAt = 0.0
    /// How long a notice and the logged time stay up
    private static let said = 10_000.0

    public init(
        transport: any FocusTransport,
        retry: Duration = .seconds(3),
        clock: @escaping @Sendable () -> Double = { Date().timeIntervalSince1970 * 1000 }
    ) {
        self.transport = transport
        self.retry = retry
        self.clock = clock
    }

    public var serverNow: Double { clock() + offset }

    public func reading() -> Reading? {
        snapshot.map { FocusKit.reading($0, serverNow: serverNow) }
    }

    /// Follows the server until cancelled, opening the stream again whenever it drops.
    public func run() async {
        while !Task.isCancelled {
            // A server that started over counts its revisions anew: what a new connection says first is how it is.
            var fresh = true
            var failure: (any Error)?
            do {
                for try await snapshot in transport.events() {
                    offline = kept
                    unreadable = false
                    if fresh {
                        health.live = true
                        health.connectedAt = clock()
                        health.record(Self.stream, "open", at: clock())
                    }
                    health.updates += 1
                    health.heardAt = clock()
                    hear(snapshot, fresh: fresh)
                    fresh = false
                    await resend()
                }
            } catch {
                failure = error
            }
            if Task.isCancelled { break }
            if health.live { health.drops += 1 }
            health.live = false
            health.record(Self.stream, failure.map(Self.told) ?? "closed", at: clock(), failed: true)
            if failure as? FocusClientError == .unreadable { unreadable = true } else { offline = true }
            try? await Task.sleep(for: retry)
        }
    }

    public func refresh() async {
        let asked = clock()
        do {
            hear(try await transport.snapshot())
            offline = kept
            unreadable = false
            health.updates += 1
            health.heardAt = clock()
            health.record(Self.state, "200", at: asked, took: clock() - asked)
        } catch {
            if error as? FocusClientError == .unreadable { unreadable = true } else { offline = true }
            health.record(Self.state, Self.told(error), at: asked, failed: true)
        }
    }

    private static let state = "GET /api/focus"
    private static let stream = "SSE /api/focus/events"

    /// An error as a log says it: the status the server gave, or the system's words for what kept it from answering
    private static func told(_ error: any Error) -> String {
        switch error as? FocusClientError {
        case .status(let code): "\(code)"
        case .unreadable: "unreadable"
        case nil: error.localizedDescription
        }
    }

    /// A link asked for the session `uid`: it is started when it is in today's list and nothing runs. A link that
    /// comes before the first snapshot, as one that launches the app does, waits for it.
    public func open(session uid: String?) async {
        guard snapshot != nil else {
            asked = uid
            return
        }
        asked = nil
        if let press = FocusLink.press(for: uid, in: snapshot) { await self.press(press) }
    }

    /// Takes back what was said a while ago: called on the app's beat.
    public func tidy() {
        guard notice != nil || finished != nil, clock() - saidAt > Self.said else { return }
        notice = nil
        finished = nil
    }

    public func dismissNotice() { notice = nil }
    public func dismissConfirm() { confirm = nil }
    public func dismissFinished() { finished = nil }

    /// Takes a press. A start or a pause shows at once; anything else shows with the answer.
    public func press(_ press: FocusPress) async {
        guard pending == nil, let snapshot, snapshot.canCommand else { return }
        notice = nil
        finished = nil
        // The protocol's moments are whole milliseconds.
        let command = FocusCommand(revision: snapshot.state.revision, at: serverNow.rounded(), press: press)
        pending = command
        if let guess = reduce(snapshot.state, command) { self.snapshot?.state = guess }
        await deliver(command)
    }

    private func take(_ snapshot: FocusSnapshot) {
        offset = snapshot.now - clock()
        health.clockOffset = offset
        server = snapshot
        self.snapshot = snapshot
    }

    /// A snapshot nobody asked for. While a press waits, one no newer than the state it was made for is the past.
    private func hear(_ snapshot: FocusSnapshot, fresh: Bool = false) {
        if let pending, snapshot.state.revision <= pending.revision { return }
        if !fresh, let server, snapshot.state.revision < server.state.revision { return }
        take(snapshot)
        if let uid = asked {
            asked = nil
            Task { await open(session: uid) }
        }
    }

    private func say(_ notice: Notice) {
        self.notice = notice
        saidAt = clock()
    }

    private func deliver(_ command: FocusCommand) async {
        let outcome: SendOutcome
        let asked = clock()
        let request = "POST \(command.press.word)"
        do {
            outcome = try await transport.send(command)
        } catch FocusClientError.unreadable {
            health.record(request, "unreadable", at: asked, failed: true)
            // The server may have taken the press: sending it again could not tell.
            pending = nil
            kept = false
            snapshot = server
            say(.unreadable)
            await refresh()
            return
        } catch {
            health.record(request, Self.told(error), at: asked, failed: true)
            if case .finish = command.press {
                // Its answer carries what was logged: sent later by itself, nobody would be there to read it.
                pending = nil
                say(.unsent)
            } else {
                offline = true
                kept = true
                resending?.cancel()
                resending = Task { [weak self, retry] in
                    try? await Task.sleep(for: retry)
                    if !Task.isCancelled { await self?.resend() }
                }
            }
            return
        }
        switch outcome {
        case .reply: health.record(request, "200", at: asked, took: clock() - asked)
        case .conflict: health.record(request, "409", at: asked, took: clock() - asked)
        case .refused(let status, _):
            health.record(request, "\(status)", at: asked, took: clock() - asked, failed: true)
        }
        guard pending == command else { return }
        pending = nil
        kept = false
        offline = false
        switch outcome {
        case .reply(let reply):
            take(reply.snapshot)
            confirm = reply.confirm
            if let done = reply.finished {
                finished = done
                saidAt = clock()
            }
        case .conflict(let current):
            take(current)
            say(.changedElsewhere)
        case .refused(_, let message):
            say(.refused(message))
            snapshot = server
            await refresh()
        }
    }

    /// Sends the kept press again as it was: the server answers a conflict if the stopwatch moved meanwhile.
    private func resend() async {
        guard kept, let pending else { return }
        kept = false
        await deliver(pending)
    }
}
