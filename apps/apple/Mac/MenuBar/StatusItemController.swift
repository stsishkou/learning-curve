import AppKit
import Observation
import SwiftUI

/// The menu-bar item. SwiftUI's own scene for one takes a single kind of click and has no tooltip: here a click
/// opens the plan, a right click a short menu, and the pointer resting on the item is told what is timed.
@MainActor
final class StatusItemController: NSObject, NSPopoverDelegate {
    private unowned let model: AppModel
    private let item = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
    private let popover = NSPopover()

    init(model: AppModel) {
        self.model = model
        super.init()
        popover.behavior = .transient
        popover.delegate = self
        guard let button = item.button else { return }
        button.target = self
        button.action = #selector(clicked)
        button.sendAction(on: [.leftMouseUp, .rightMouseUp])
        button.imagePosition = .imageLeading
        button.font = .monospacedDigitSystemFont(ofSize: NSFont.systemFontSize, weight: .regular)
    }

    /// Keeps the item in step with the stopwatch and the settings from now on.
    func follow() {
        let label = withObservationTracking {
            StatusLabel(model: model)
        } onChange: { [weak self] in
            Task { @MainActor in self?.follow() }
        }
        guard let button = item.button else { return }
        button.image = label.image
        button.title = label.time ?? ""
        button.toolTip = label.tooltip
        button.setAccessibilityLabel(label.spoken)
    }

    @objc private func clicked() {
        let event = NSApp.currentEvent
        if event?.type == .rightMouseUp || event?.modifierFlags.contains(.control) == true {
            showMenu()
        } else {
            togglePlan()
        }
    }

    private func togglePlan() {
        guard !popover.isShown, let button = item.button else {
            popover.performClose(nil)
            return
        }
        // Made anew at every opening: the list stands at the session of the moment, not where it was left.
        let hosting = NSHostingController(rootView: MenuBarContent(model: model))
        hosting.sizingOptions = [.preferredContentSize]
        popover.contentViewController = hosting
        // An app without a Dock icon is not in front: its popover would not take the keyboard.
        NSApp.activate()
        popover.show(relativeTo: button.bounds, of: button, preferredEdge: .minY)
        hosting.view.window?.makeKey()
    }

    private func showMenu() {
        popover.performClose(nil)
        // A status item with a menu shows it at every click: it has one only for the length of this click.
        item.menu = StatusMenu.make(model)
        item.button?.performClick(nil)
        item.menu = nil
    }

    func popoverDidClose(_ notification: Notification) {
        popover.contentViewController = nil
    }
}
