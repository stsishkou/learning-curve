import AppKit

/// Opens the Settings window from AppKit's side of the app.
@MainActor
enum SettingsOpener {
    static func open() {
        // Left open on another desktop, the window would pull the person over there when the app comes forward:
        // it comes to them instead, on the desktop or over the full-screen app they opened it from.
        follow()
        // An app without a Dock icon is not in front: its window would open behind the others.
        NSApp.activate()
        // SwiftUI opens its Settings scene only from a view inside a scene, and the menu-bar item is in none: the
        // item SwiftUI put in the app's menu is the way in from here.
        let item = NSApp.mainMenu?.items.first?.submenu?.items.first { $0.keyEquivalent == "," }
        guard let item, let action = item.action else { return }
        NSApp.sendAction(action, to: item.target, from: item)
        // A window opened for the first time only now exists.
        follow()
    }

    /// The Settings window is the app's only titled one: the floating timer is a panel on every desktop, and the
    /// popover and the menu-bar item have no title bar.
    private static func follow() {
        for window in NSApp.windows where window.styleMask.contains(.titled) && !(window is NSPanel) {
            window.collectionBehavior.insert([.moveToActiveSpace, .fullScreenAuxiliary])
        }
    }
}
