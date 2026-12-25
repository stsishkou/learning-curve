import AppKit
import FocusKit
import SwiftUI

/// A small panel in front of every app for one line of a session's note: ⌃⌥N, or Add to the note in a row's menu.
@MainActor
final class NotePanelController {
    private let model: AppModel
    private var panel: NSPanel?

    init(model: AppModel) {
        self.model = model
    }

    func show(_ session: FocusSession) {
        // Asked before this app comes forward: the browser the person was reading in.
        let entry = NoteEntry(
            session: session,
            browser: FrontBrowser(FrontApp.shared.before),
            read: { [model] in try await model.note(of: session.uid) },
            send: { [model] line in try await model.append(line) }
        )
        let panel = panel ?? Self.makePanel()
        panel.contentViewController = NSHostingController(
            rootView: NoteEntryView(entry: entry, close: { [weak self] in self?.close() })
        )
        panel.title = String(localized: "Add to the note")
        self.panel = panel
        panel.center()
        // A menu-bar app is never in front by itself: the line is typed here, so the app comes forward.
        NSApp.activate()
        panel.makeKeyAndOrderFront(nil)
    }

    func close() {
        panel?.orderOut(nil)
    }

    private static func makePanel() -> NSPanel {
        let panel = NSPanel(contentRect: .zero, styleMask: [.titled, .closable], backing: .buffered, defer: true)
        panel.level = .floating
        panel.isReleasedWhenClosed = false
        panel.hidesOnDeactivate = false
        panel.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary]
        return panel
    }
}
