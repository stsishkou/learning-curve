import AppKit

/// A small window that floats over other apps without taking the keyboard from them. SwiftUI has no scene for
/// this: a panel that does not activate its app, joins every Space and may sit above a full-screen app.
final class FloatingPanel: NSPanel {
    init(content: NSViewController) {
        super.init(
            contentRect: NSRect(x: 0, y: 0, width: 190, height: 190),
            styleMask: [.borderless, .nonactivatingPanel],
            backing: .buffered,
            defer: true
        )
        contentViewController = content
        isFloatingPanel = true
        // A click on Pause must not take the keyboard from the app being worked in; a text field still may.
        becomesKeyOnlyIfNeeded = true
        hidesOnDeactivate = false
        isMovableByWindowBackground = true
        isOpaque = false
        backgroundColor = .clear
        hasShadow = true
        collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary]
        animationBehavior = .utilityWindow
    }

    // The minutes of a long run are typed here.
    override var canBecomeKey: Bool { true }
}
