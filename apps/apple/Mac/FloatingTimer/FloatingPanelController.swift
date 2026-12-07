import AppKit
import FocusKit
import Observation
import SwiftUI

/// Shows the floating timer while something is timed and the person wants it, remembers where it was put, and
/// takes it to a side or a corner of the screen when it is let go near one.
@MainActor
final class FloatingPanelController {
    private unowned let model: AppModel
    private var panel: FloatingPanel?
    private let placeKey = "FloatingTimer"
    private let hover = PanelHover()
    private var watching: [NSObjectProtocol] = []
    private var release: Task<Void, Never>?
    /// The window is being moved by this code, not by the person
    private var placing = false

    /// How near a side the timer must be let go to cling to it
    private static let reach: CGFloat = 28

    init(model: AppModel) {
        self.model = model
    }

    private var wanted: Bool {
        // What was just logged is said where Finish was pressed, so the panel outlives the stopwatch by that long.
        let something = model.focus.snapshot?.state.watch != nil || model.focus.confirm != nil
        return model.settings.floating && (something || model.focus.finished != nil || model.summoned)
    }

    private var held: Bool { NSEvent.pressedMouseButtons & 1 == 1 }

    /// Keeps the panel in step with the stopwatch and the settings from now on.
    func follow() {
        let (wanted, above, clings) = withObservationTracking {
            (self.wanted, model.settings.aboveFullScreen, model.settings.magicClinger)
        } onChange: { [weak self] in
            Task { @MainActor in self?.follow() }
        }
        if !clings, model.cling.place != nil { model.cling.place = nil }
        if wanted { show(above: above) } else { panel?.orderOut(nil) }
    }

    private func show(above: Bool) {
        let panel = panel ?? make()
        self.panel = panel
        // Above a full-screen app only the levels of the menu bar and up are drawn.
        panel.level = above ? .statusBar : .floating
        panel.orderFrontRegardless()
        anchor(animated: false)
    }

    private func make() -> FloatingPanel {
        let hosting = NSHostingController(rootView: FloatingTimerView(model: model, hover: hover, cling: model.cling))
        hosting.sizingOptions = [.preferredContentSize]
        hosting.view.wantsLayer = true
        hosting.view.layer?.backgroundColor = .clear
        hover.watch(hosting.view)
        let panel = FloatingPanel(content: hosting)
        if !panel.setFrameUsingName(placeKey), let screen = NSScreen.main {
            let area = screen.visibleFrame
            panel.setFrameTopLeftPoint(NSPoint(x: area.maxX - FloatingTimerView.canvas.width - 8, y: area.maxY - 8))
        }
        panel.setFrameAutosaveName(placeKey)
        let center = NotificationCenter.default
        watching = [
            center.addObserver(forName: NSWindow.didMoveNotification, object: panel, queue: .main) { [weak self] _ in
                MainActor.assumeIsolated { self?.moved() }
            },
            // The window grows when the timer has something to say: it must grow away from its side.
            center.addObserver(forName: NSWindow.didResizeNotification, object: panel, queue: .main) { [weak self] _ in
                MainActor.assumeIsolated { self?.anchor(animated: false) }
            },
            center.addObserver(
                forName: NSApplication.didChangeScreenParametersNotification, object: nil, queue: .main
            ) { [weak self] _ in
                MainActor.assumeIsolated { self?.anchor(animated: false) }
            },
        ]
        return panel
    }

    /// The place that would take the timer where it is drawn now
    private func candidate() -> Cling? {
        guard model.settings.magicClinger, let panel, let body = hover.zone,
            let area = (panel.screen ?? NSScreen.main)?.visibleFrame
        else { return nil }
        let frame = panel.frame
        let drawn = CGRect(x: frame.minX + body.minX, y: frame.maxY - body.maxY, width: body.width, height: body.height)
        return Cling.near(drawn, in: area, reach: Self.reach)
    }

    private func moved() {
        guard !placing, held else { return }
        let near = candidate()
        if model.cling.armed != near { model.cling.armed = near }
        guard release == nil else { return }
        // A window drag is the system's: it does not say when it ends, so the button is watched.
        release = Task { [weak self] in
            while NSEvent.pressedMouseButtons & 1 == 1 {
                try? await Task.sleep(for: .milliseconds(40))
            }
            self?.dropped()
        }
    }

    private func dropped() {
        release = nil
        let place = candidate()
        model.cling.armed = nil
        if model.cling.place != place { model.cling.place = place }
        anchor(animated: true)
    }

    /// Puts the window flush where the timer clings.
    private func anchor(animated: Bool) {
        guard !held, let panel, let place = model.cling.place,
            let area = (panel.screen ?? NSScreen.main)?.visibleFrame
        else { return }
        let target = place.anchored(panel.frame, in: area)
        guard target != panel.frame else { return }
        placing = true
        guard animated else {
            panel.setFrame(target, display: true)
            placing = false
            return
        }
        NSAnimationContext.runAnimationGroup { context in
            context.duration = 0.34
            context.timingFunction = CAMediaTimingFunction(name: .easeOut)
            panel.animator().setFrame(target, display: true)
        } completionHandler: { [weak self] in
            MainActor.assumeIsolated { self?.placing = false }
        }
    }
}
