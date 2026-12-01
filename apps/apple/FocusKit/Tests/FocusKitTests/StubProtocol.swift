import Foundation

/// Answers every request of a session from a closure, and keeps what was asked.
final class StubProtocol: URLProtocol, @unchecked Sendable {
    struct Answer {
        var status = 200
        var body = Data()
        var error: URLError?
    }

    private static let lock = NSLock()
    nonisolated(unsafe) private static var answer: @Sendable (URLRequest) -> Answer = { _ in Answer() }
    nonisolated(unsafe) private static var seen: [URLRequest] = []
    nonisolated(unsafe) private static var bodies: [Data] = []

    static func answering(_ answer: @escaping @Sendable (URLRequest) -> Answer) -> URLSession {
        lock.withLock {
            self.answer = answer
            seen = []
            bodies = []
        }
        let configuration = URLSessionConfiguration.ephemeral
        configuration.protocolClasses = [StubProtocol.self]
        return URLSession(configuration: configuration)
    }

    static var requests: [URLRequest] { lock.withLock { seen } }
    static var sentBodies: [Data] { lock.withLock { bodies } }

    override class func canInit(with request: URLRequest) -> Bool { true }
    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }

    override func startLoading() {
        var body = request.httpBody ?? Data()
        if let stream = request.httpBodyStream {
            stream.open()
            var buffer = [UInt8](repeating: 0, count: 4096)
            while stream.hasBytesAvailable {
                let read = stream.read(&buffer, maxLength: buffer.count)
                if read <= 0 { break }
                body.append(buffer, count: read)
            }
            stream.close()
        }
        let answer = Self.lock.withLock {
            Self.seen.append(request)
            Self.bodies.append(body)
            return Self.answer
        }(request)
        if let error = answer.error {
            client?.urlProtocol(self, didFailWithError: error)
            return
        }
        guard let url = request.url,
            let response = HTTPURLResponse(url: url, statusCode: answer.status, httpVersion: nil, headerFields: nil)
        else { return }
        client?.urlProtocol(self, didReceive: response, cacheStoragePolicy: .notAllowed)
        client?.urlProtocol(self, didLoad: answer.body)
        client?.urlProtocolDidFinishLoading(self)
    }

    override func stopLoading() {}
}
