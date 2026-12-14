import AppKit
import FocusKit

/// The app the person was in before this one came forward: the front app, or the last other one that was active.
/// It starts from the app in front at launch, so a tab is offered before any other app comes forward.
@MainActor
final class FrontApp {
    static let shared = FrontApp()

    private var prior = PriorApp(
        own: ProcessInfo.processInfo.processIdentifier,
        front: NSWorkspace.shared.frontmostApplication?.processIdentifier
    )
    private var watching: Task<Void, Never>?

    func follow() {
        guard watching == nil else { return }
        prior.activated(NSWorkspace.shared.frontmostApplication?.processIdentifier)
        watching = Task { [weak self] in
            let activated = NSWorkspace.shared.notificationCenter
                .notifications(named: NSWorkspace.didActivateApplicationNotification)
                .compactMap { note in
                    (note.userInfo?[NSWorkspace.applicationUserInfoKey] as? NSRunningApplication)?.processIdentifier
                }
            for await pid in activated { self?.prior.activated(pid) }
        }
    }

    var before: NSRunningApplication? {
        prior.before(front: NSWorkspace.shared.frontmostApplication?.processIdentifier)
            .flatMap(NSRunningApplication.init(processIdentifier:))
    }
}
