import AppKit

/// A clear window over other apps that never takes the keyboard: the mark's own, and the one a hop draws its path
/// in.
final class MarkPanel: NSPanel {
    init(content: NSViewController, frame: NSRect) {
        super.init(contentRect: frame, styleMask: [.borderless, .nonactivatingPanel], backing: .buffered, defer: true)
        contentViewController = content
        setFrame(frame, display: false)
        isFloatingPanel = true
        // A click on the mark must not take the keyboard from the app being worked in.
        becomesKeyOnlyIfNeeded = true
        hidesOnDeactivate = false
        isOpaque = false
        backgroundColor = .clear
        hasShadow = false
        // Until the pointer is on the mark, every click belongs to what lies under the window.
        ignoresMouseEvents = true
        collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .ignoresCycle]
        animationBehavior = .none
    }

    // The mark sits near the sides of the screen, and its window is wider than it.
    override func constrainFrameRect(_ frameRect: NSRect, to screen: NSScreen?) -> NSRect { frameRect }

    // As the floating timer's panel: a borderless one that may not become key does not hand its first click on.
    override var canBecomeKey: Bool { true }
}
