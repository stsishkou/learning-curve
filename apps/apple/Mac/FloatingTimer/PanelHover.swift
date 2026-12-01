import AppKit
import Observation

/// Whether the pointer is over the floating timer. SwiftUI's own hover wants the window to be the active one, and
/// this panel never is: an AppKit tracking area that is always active tells it instead.
@Observable @MainActor
final class PanelHover: NSResponder {
    private(set) var inside = false

    init(inside: Bool = false) {
        self.inside = inside
        super.init()
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) {
        fatalError("not decoded")
    }

    func watch(_ view: NSView) {
        view.addTrackingArea(
            NSTrackingArea(rect: .zero, options: [.mouseEnteredAndExited, .activeAlways, .inVisibleRect], owner: self)
        )
    }

    override func mouseEntered(with event: NSEvent) { inside = true }
    override func mouseExited(with event: NSEvent) { inside = false }
}
