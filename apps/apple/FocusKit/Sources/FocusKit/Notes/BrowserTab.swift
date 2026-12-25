import Foundation

/// The page a browser's front tab shows: a web address with a host, and its title when it has one.
public struct BrowserTab: Equatable, Sendable {
    public let url: URL
    public let title: String?

    /// Nil for what is no web page: a new tab, `about:`, `file:`, a browser's own pages.
    public init?(url text: String?, title: String?) {
        guard let text, let url = ClipboardLink.parse(text) else { return nil }
        self.url = url
        self.title = LinkTitle.cut(title)
    }

    /// `youtube.com` for `www.youtube.com`
    public var host: String {
        let host = url.host() ?? ""
        return host.hasPrefix("www.") ? String(host.dropFirst(4)) : host
    }

}
