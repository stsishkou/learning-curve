import Foundation

/// The link a Shortcut adds, with the title it goes under
public struct PickedLink: Equatable, Sendable {
    public let url: URL
    public let title: String?

    public init(url: URL, title: String?) {
        self.url = url
        self.title = title
    }
}
