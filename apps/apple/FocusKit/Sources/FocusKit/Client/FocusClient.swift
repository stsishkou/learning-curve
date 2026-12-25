import Foundation

/// The server over plain HTTP and server-sent events
public struct FocusClient: FocusTransport {
    private let base: URL
    private let session: URLSession
    private let token: @Sendable () -> String?

    public init(base: URL, session: URLSession = .shared, token: @escaping @Sendable () -> String? = { nil }) {
        self.base = base
        self.session = session
        self.token = token
    }

    private struct Refusal: Decodable {
        struct Problem: Decodable { var message: String }
        var problem: Problem?
        var snapshot: FocusSnapshot?
    }

    private func request(_ path: String, timeout: TimeInterval) -> URLRequest {
        var request = URLRequest(url: base.appending(path: path), timeoutInterval: timeout)
        request.cachePolicy = .reloadIgnoringLocalCacheData
        if let token = token() { request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization") }
        return request
    }

    private func read<T: Decodable>(_ type: T.Type, from data: Data) throws -> T {
        do {
            return try JSONDecoder().decode(type, from: data)
        } catch {
            throw FocusClientError.unreadable
        }
    }

    private func status(_ response: URLResponse) -> Int {
        (response as? HTTPURLResponse)?.statusCode ?? 0
    }

    public func snapshot() async throws -> FocusSnapshot {
        let (data, response) = try await session.data(for: request("api/focus", timeout: 10))
        guard status(response) == 200 else { throw FocusClientError.status(status(response)) }
        return try read(FocusSnapshot.self, from: data)
    }

    public func send(_ command: FocusCommand) async throws -> SendOutcome {
        var request = request("api/focus", timeout: 10)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONEncoder().encode(command)
        let (data, response) = try await session.data(for: request)
        let code = status(response)
        if code == 200 { return .reply(try read(FocusReply.self, from: data)) }
        let refusal = try? JSONDecoder().decode(Refusal.self, from: data)
        if code == 409, let snapshot = refusal?.snapshot { return .conflict(snapshot) }
        return .refused(status: code, message: refusal?.problem?.message ?? "")
    }

    public func events() -> AsyncThrowingStream<FocusSnapshot, any Error> {
        // The server's heartbeat comes every 25 s: a minute of silence is a dead connection.
        var request = request("api/focus/events", timeout: 60)
        // The server starts the stopwatch when the planner is opened only while a timer listens.
        request.url?.append(queryItems: [URLQueryItem(name: "as", value: "timer")])
        request.setValue("text/event-stream", forHTTPHeaderField: "Accept")
        let (session, ready) = (session, request)
        return AsyncThrowingStream { continuation in
            let task = Task {
                do {
                    let (bytes, response) = try await session.bytes(for: ready)
                    guard status(response) == 200 else { throw FocusClientError.status(status(response)) }
                    var lines = EventLines()
                    for try await byte in bytes {
                        guard let event = lines.feed(byte), event.name == "focus" else { continue }
                        continuation.yield(try read(FocusSnapshot.self, from: Data(event.data.utf8)))
                    }
                    continuation.finish()
                } catch {
                    continuation.finish(throwing: error)
                }
            }
            continuation.onTermination = { _ in task.cancel() }
        }
    }
}
