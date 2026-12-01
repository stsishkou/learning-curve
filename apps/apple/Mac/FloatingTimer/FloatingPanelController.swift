import AppKit
import Observation
import SwiftUI

/// Shows the floating timer while something is timed and the person wants it, and remembers where it was put.
@MainActor
final class FloatingPanelController {
    private unowned let model: AppModel
    private var panel: FloatingPanel?
    private let placeKey = "FloatingTimer"
    private let hover = PanelHover()

    init(model: AppModel) {
        self.model = model
    }

    private var wanted: Bool {
        // What was just logged is said where Finish was pressed, so the panel outlives the stopwatch by that long.
        let something = model.focus.snapshot?.state.watch != nil || model.focus.confirm != nil
        return model.settings.floating && (something || model.focus.finished != nil || model.summoned)
    }

    /// Keeps the panel in step with the stopwatch and the settings from now on.
    func follow() {
        let (wanted, above) = withObservationTracking {
            (self.wanted, model.settings.aboveFullScreen)
        } onChange: { [weak self] in
            Task { @MainActor in self?.follow() }
        }
        if wanted { show(above: above) } else { panel?.orderOut(nil) }
    }

    private func show(above: Bool) {
        let panel = panel ?? make()
        self.panel = panel
        // Above a full-screen app only the levels of the menu bar and up are drawn.
        panel.level = above ? .statusBar : .floating
        panel.orderFrontRegardless()
    }

    private func make() -> FloatingPanel {
        let hosting = NSHostingController(rootView: FloatingTimerView(model: model, hover: hover))
        hosting.sizingOptions = [.preferredContentSize]
        hosting.view.wantsLayer = true
        hosting.view.layer?.backgroundColor = .clear
        hover.watch(hosting.view)
        let panel = FloatingPanel(content: hosting)
        if !panel.setFrameUsingName(placeKey), let screen = NSScreen.main {
            let area = screen.visibleFrame
            panel.setFrameTopLeftPoint(NSPoint(x: area.maxX - 190, y: area.maxY - 20))
        }
        panel.setFrameAutosaveName(placeKey)
        return panel
    }
}
