import AppKit

/// A small window that floats over other apps without taking the keyboard from them. SwiftUI has no scene for
/// this: a panel that does not activate its app, joins every Space and may sit above a full-screen app.
final class FloatingPanel: NSPanel {
    init(content: NSViewController) {
        super.init(
            contentRect: NSRect(x: 0, y: 0, width: 164, height: 164),
            styleMask: [.borderless, .nonactivatingPanel],
            backing: .buffered,
            defer: true
        )
        contentViewController = content
        isFloatingPanel = true
        // A click on Pause must not take the keyboard from the app being worked in; a text field still may.
        becomesKeyOnlyIfNeeded = true
        hidesOnDeactivate = false
        isOpaque = false
        backgroundColor = .clear
        // The timer draws its own glow: the system shadow frames the whole rectangle like an ordinary window.
        hasShadow = false
        collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary]
        animationBehavior = .utilityWindow
    }

    // The minutes of a long run are typed here.
    override var canBecomeKey: Bool { true }
}
