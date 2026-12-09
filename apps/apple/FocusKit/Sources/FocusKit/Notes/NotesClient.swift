import Foundation

/// A session's note on the server: what it holds, and one line added to it. Writing the note itself is the planner's.
public struct NotesClient: Sendable {
    private let base: URL
    private let session: URLSession
    private let token: @Sendable () -> String?

    public init(base: URL, session: URLSession = .shared, token: @escaping @Sendable () -> String? = { nil }) {
        self.base = base
        self.session = session
        self.token = token
    }

    private struct Appended: Decodable { var note: SessionNote }

    private func request(_ path: String, query: [URLQueryItem] = []) -> URLRequest {
        var url = base.appending(path: path)
        if !query.isEmpty { url.append(queryItems: query) }
        var request = URLRequest(url: url, timeoutInterval: 10)
        request.cachePolicy = .reloadIgnoringLocalCacheData
        if let token = token() { request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization") }
        return request
    }

    private func answer<T: Decodable>(_ type: T.Type, for request: URLRequest) async throws -> T {
        let (data, response) = try await session.data(for: request)
        let code = (response as? HTTPURLResponse)?.statusCode ?? 0
        guard code == 200 else { throw FocusClientError.status(code) }
        do {
            return try JSONDecoder().decode(type, from: data)
        } catch {
            throw FocusClientError.unreadable
        }
    }

    /// The note of the session `uid` belongs to; `status(404)` when it is no session
    public func note(of uid: String) async throws -> SessionNoteView {
        try await answer(SessionNoteView.self, for: request("api/notes/session", query: [.init(name: "uid", value: uid)]))
    }

    /// Adds one line and answers the note as stored; `status(403)` where the caller may not write
    public func append(_ line: NoteAppend) async throws -> SessionNote {
        var request = request("api/notes/append")
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONEncoder().encode(line)
        return try await answer(Appended.self, for: request).note
    }
}
