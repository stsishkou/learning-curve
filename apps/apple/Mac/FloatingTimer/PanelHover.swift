import AppKit
import Observation

/// Whether the pointer is over the floating timer. SwiftUI's own hover wants the window to be the active one, and
/// this panel never is: an AppKit tracking area that is always active tells it instead. The window is larger than
/// what is drawn in it, so the pointer counts only inside `zone`, the drawn body.
@Observable @MainActor
final class PanelHover: NSResponder {
    private(set) var inside: Bool
    /// Set for a picture of the hovered timer: nothing then moves it
    @ObservationIgnored let fixed: Bool
    @ObservationIgnored private weak var view: NSView?
    @ObservationIgnored private var point: CGPoint?
    /// Where the timer is drawn, in the window's top-left coordinates
    @ObservationIgnored private(set) var zone: CGRect?
    @ObservationIgnored private var round = false
    /// The body as it was when the pointer came onto it
    @ObservationIgnored private var entry: CGRect?

    init(fixed inside: Bool? = nil) {
        self.inside = inside ?? false
        fixed = inside != nil
        super.init()
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) {
        fatalError("not decoded")
    }

    func watch(_ view: NSView) {
        self.view = view
        view.addTrackingArea(
            NSTrackingArea(
                rect: .zero,
                options: [.mouseEnteredAndExited, .mouseMoved, .activeAlways, .inVisibleRect],
                owner: self
            )
        )
    }

    /// Where the body is drawn, in the window's top-left coordinates
    func place(_ zone: CGRect, round: Bool) {
        self.zone = zone
        self.round = round
        settle()
    }

    override func mouseEntered(with event: NSEvent) { moved(event) }
    override func mouseMoved(with event: NSEvent) { moved(event) }

    override func mouseExited(with event: NSEvent) {
        point = nil
        settle()
    }

    private func moved(_ event: NSEvent) {
        guard let view else { return }
        var place = view.convert(event.locationInWindow, from: nil)
        if !view.isFlipped { place.y = view.bounds.height - place.y }
        point = place
        settle()
    }

    private func settle() {
        guard !fixed else { return }
        let now = point.map(contains) ?? false
        guard now != inside else { return }
        entry = now ? zone : nil
        inside = now
    }

    private func contains(_ point: CGPoint) -> Bool {
        guard let zone else { return true }
        // The body changes under the pointer: a tab opens into a whole timer of another shape. Where the pointer
        // came on stays part of it, or the timer would close under a pointer that never moved, and open again.
        if inside, let entry, entry.contains(point) { return true }
        // A little slack once inside, so the body's own swelling does not shake the pointer off its edge, and the
        // small buttons standing out of its corners stay under it.
        let area = zone.insetBy(dx: inside ? -9 : 0, dy: inside ? -9 : 0)
        guard round, area.width > 0, area.height > 0 else { return area.contains(point) }
        let x = (point.x - area.midX) / (area.width / 2)
        let y = (point.y - area.midY) / (area.height / 2)
        return x * x + y * y <= 1
    }
}
