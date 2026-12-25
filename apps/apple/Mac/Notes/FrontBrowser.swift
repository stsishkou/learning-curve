import AppKit
import FocusKit

/// The browser that was in front as the panel opened or the intent ran, with the name and icon the panel shows
struct FrontBrowser {
    let browser: Browser
    let name: String
    let icon: NSImage?

    init?(_ app: NSRunningApplication?) {
        guard let app, let id = app.bundleIdentifier, let browser = Browser(bundleID: id) else { return nil }
        self.browser = browser
        name = app.localizedName ?? id
        icon = app.icon
    }

    init(posing browser: Browser, name: String, icon: NSImage?) {
        self.browser = browser
        self.name = name
        self.icon = icon
    }
}
