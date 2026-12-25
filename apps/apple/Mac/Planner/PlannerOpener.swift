import AppKit
import FocusKit

/// Opens the planner where the owner already works (MAC-open-planner): in the desktop window while that app
/// runs, in the browser otherwise.
@MainActor
enum PlannerOpener {
    static func open(event uid: String? = nil, settings: AppSettings) {
        let running = !NSRunningApplication.runningApplications(withBundleIdentifier: PlannerURL.desktopBundleID).isEmpty
        let place = PlannerURL.place(desktopRunning: running)
        let opened = NSWorkspace.shared.open(PlannerURL.url(base: settings.base, event: uid, in: place))
        // The desktop app can quit between the check and the open.
        if !opened, place != .browser {
            NSWorkspace.shared.open(PlannerURL.url(base: settings.base, event: uid, in: .browser))
        }
    }
}
