import FocusKit
import Foundation

/// Where the panel's link line looks: the browser's tab and the clipboard. A picture of the panel poses them.
@MainActor
struct LinkSources {
    var tab: @MainActor (Browser, _ ask: Bool) async -> TabReading
    var clipboardHasLink: @MainActor () async -> Bool
    var clipboard: () -> URL?

    static var live: LinkSources {
        LinkSources(tab: TabReader.read, clipboardHasLink: ClipboardProbe.hasLink, clipboard: ClipboardProbe.link)
    }
}
