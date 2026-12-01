import Foundation

public enum ServerAddress {
    public static let fallbackText = "http://localhost:3000"
    public static var fallback: URL { URL(string: fallbackText) ?? URL(filePath: "/") }

    /// The address as typed, when it is one a request can be made to: `http` or `https` with a host.
    public static func parse(_ text: String) -> URL? {
        var trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        while trimmed.hasSuffix("/") { trimmed.removeLast() }
        guard let url = URL(string: trimmed), let scheme = url.scheme?.lowercased(),
            scheme == "http" || scheme == "https", let host = url.host(), !host.isEmpty
        else { return nil }
        return url
    }
}
