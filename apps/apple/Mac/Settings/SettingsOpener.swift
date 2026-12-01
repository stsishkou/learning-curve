import AppKit

/// Opens the Settings window from AppKit's side of the app.
@MainActor
enum SettingsOpener {
    static func open() {
        // An app without a Dock icon is not in front: its window would open behind the others.
        NSApp.activate()
        // SwiftUI opens its Settings scene only from a view inside a scene, and the menu-bar item is in none: the
        // item SwiftUI put in the app's menu is the way in from here.
        let item = NSApp.mainMenu?.items.first?.submenu?.items.first { $0.keyEquivalent == "," }
        guard let item, let action = item.action else { return }
        NSApp.sendAction(action, to: item.target, from: item)
    }
}
