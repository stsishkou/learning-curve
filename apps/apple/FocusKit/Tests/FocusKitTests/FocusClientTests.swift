import Foundation
import Testing

@testable import FocusKit

@Suite(.serialized) struct FocusClientTests {
    let base = ServerAddress.fallback

    /// On one line, as the server writes it into an event
    private func json(_ name: String) throws -> String {
        let parsed = try JSONSerialization.jsonObject(with: try Fixtures.data(name))
        return String(decoding: try JSONSerialization.data(withJSONObject: parsed), as: UTF8.self)
    }

    @Test func snapshotDecodes() async throws {
        let body = try Fixtures.data("snapshot-running")
        let session = StubProtocol.answering { _ in .init(body: body) }
        let snapshot = try await FocusClient(base: base, session: session).snapshot()
        #expect(snapshot.state.revision == 3)
        let request = try #require(StubProtocol.requests.first)
        #expect(request.url?.absoluteString == "http://localhost:3000/api/focus")
        #expect(request.httpMethod == "GET")
        #expect(request.value(forHTTPHeaderField: "Authorization") == nil)
    }

    @Test func snapshotOfAFailingHostThrows() async throws {
        let session = StubProtocol.answering { _ in .init(status: 500) }
        await #expect(throws: FocusClientError.status(500)) {
            try await FocusClient(base: base, session: session).snapshot()
        }
    }

    @Test func sendPostsFlatJSON() async throws {
        let body = Data("{\"ok\":true,\"snapshot\":\(try json("snapshot-running"))}".utf8)
        let session = StubProtocol.answering { _ in .init(body: body) }
        let command = FocusCommand(revision: 2, at: 1_796_203_800_000, press: .start(uid: "certs-015@learning-curve"))
        let outcome = try await FocusClient(base: base, session: session).send(command)
        guard case .reply(let reply) = outcome else {
            Issue.record("expected a reply, got \(outcome)")
            return
        }
        #expect(reply.snapshot.state.revision == 3)
        let request = try #require(StubProtocol.requests.first)
        #expect(request.httpMethod == "POST")
        #expect(request.url?.path() == "/api/focus")
        #expect(request.value(forHTTPHeaderField: "Content-Type") == "application/json")
        let sent = try JSONSerialization.jsonObject(with: try #require(StubProtocol.sentBodies.first)) as? NSDictionary
        #expect(sent == ["type": "start", "revision": 2, "at": 1_796_203_800_000.0, "uid": "certs-015@learning-curve"])
    }

    @Test func conflictCarriesTheSnapshot() async throws {
        let text = "{\"ok\":false,\"problem\":{\"message\":\"moved\"},\"snapshot\":\(try json("snapshot-resting"))}"
        let session = StubProtocol.answering { _ in .init(status: 409, body: Data(text.utf8)) }
        let outcome = try await FocusClient(base: base, session: session)
            .send(FocusCommand(revision: 1, at: 0, press: .pause))
        guard case .conflict(let snapshot) = outcome else {
            Issue.record("expected a conflict, got \(outcome)")
            return
        }
        #expect(snapshot.block?.kind == .rest)
    }

    @Test func refusalCarriesTheMessage() async throws {
        let text = "{\"ok\":false,\"problem\":{\"message\":\"Read-only\"}}"
        let session = StubProtocol.answering { _ in .init(status: 403, body: Data(text.utf8)) }
        let outcome = try await FocusClient(base: base, session: session)
            .send(FocusCommand(revision: 1, at: 0, press: .pause))
        #expect(outcome == .refused(status: 403, message: "Read-only"))
    }

    @Test func refusalWithoutABodyStillAnswers() async throws {
        let session = StubProtocol.answering { _ in .init(status: 502, body: Data("<html>".utf8)) }
        let outcome = try await FocusClient(base: base, session: session)
            .send(FocusCommand(revision: 1, at: 0, press: .pause))
        #expect(outcome == .refused(status: 502, message: ""))
    }

    @Test func unreachableThrows() async throws {
        let session = StubProtocol.answering { _ in .init(error: URLError(.cannotConnectToHost)) }
        await #expect(throws: (any Error).self) {
            try await FocusClient(base: base, session: session).send(FocusCommand(revision: 1, at: 0, press: .pause))
        }
    }

    @Test func bearerOnlyWithAToken() async throws {
        let body = try Fixtures.data("snapshot-idle")
        let session = StubProtocol.answering { _ in .init(body: body) }
        _ = try await FocusClient(base: base, session: session, token: { "secret" }).snapshot()
        #expect(StubProtocol.requests.first?.value(forHTTPHeaderField: "Authorization") == "Bearer secret")
    }

    @Test func eventsYieldSnapshotsAndEndWithTheStream() async throws {
        let stream = ": ping\n\nevent: focus\ndata: \(try json("snapshot-idle"))\n\nevent: other\ndata: 1\n\n"
            + "event: focus\ndata: \(try json("snapshot-running"))\n\n"
        let session = StubProtocol.answering { _ in .init(body: Data(stream.utf8)) }
        var revisions: [Int] = []
        for try await snapshot in FocusClient(base: base, session: session).events() {
            revisions.append(snapshot.state.revision)
        }
        #expect(revisions == [0, 3])
        let request = try #require(StubProtocol.requests.first)
        #expect(request.url?.path() == "/api/focus/events")
        #expect(request.url?.query() == "as=timer")
        #expect(request.value(forHTTPHeaderField: "Accept") == "text/event-stream")
    }

    @Test func eventsOfARefusingHostThrow() async throws {
        let session = StubProtocol.answering { _ in .init(status: 404) }
        await #expect(throws: FocusClientError.status(404)) {
            for try await _ in FocusClient(base: base, session: session).events() {}
        }
    }

    @Test func anAnswerThatIsNotTheProtocolIsUnreadableNotUnreachable() async throws {
        let session = StubProtocol.answering { _ in .init(body: Data("<html>".utf8)) }
        let client = FocusClient(base: base, session: session)
        await #expect(throws: FocusClientError.unreadable) { try await client.snapshot() }
        await #expect(throws: FocusClientError.unreadable) {
            try await client.send(FocusCommand(revision: 1, at: 0, press: .pause))
        }
        let odd = try json("snapshot-idle").replacingOccurrences(of: "\"session\"", with: "\"newer-mode\"")
        let stream = StubProtocol.answering { _ in .init(body: Data("event: focus\ndata: \(odd)\n\n".utf8)) }
        await #expect(throws: FocusClientError.unreadable) {
            for try await _ in FocusClient(base: base, session: stream).events() {}
        }
    }

    @Test func addressParsing() {
        #expect(ServerAddress.parse("localhost:3000") == nil)
        #expect(ServerAddress.parse("http://mac.local:3000/")?.absoluteString == "http://mac.local:3000")
        #expect(ServerAddress.parse("  https://plan.example.org  ")?.absoluteString == "https://plan.example.org")
        #expect(ServerAddress.parse("ftp://x") == nil)
        #expect(ServerAddress.parse("http://") == nil)
        #expect(ServerAddress.parse("") == nil)
    }
}
