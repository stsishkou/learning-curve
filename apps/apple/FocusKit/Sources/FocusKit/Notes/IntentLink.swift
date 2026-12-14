import Foundation

/// Which link "Add a link to the session's note" adds when it runs
public enum IntentLink {
    /// The link given; else the front tab, with its title; else the clipboard's. Each source is asked only when the
    /// one before gave nothing: asking a browser may bring up macOS's question, and reading the clipboard its alert.
    /// It runs on its caller's actor, so the sources may be the main actor's.
    nonisolated(nonsending) public static func pick(
        given: URL?,
        title: String?,
        tab: () async -> BrowserTab?,
        clipboard: () -> URL?
    ) async -> PickedLink? {
        let title = LinkTitle.cut(title)
        if let given { return PickedLink(url: given, title: title) }
        if let tab = await tab() { return PickedLink(url: tab.url, title: title ?? tab.title) }
        return clipboard().map { PickedLink(url: $0, title: title) }
    }
}
