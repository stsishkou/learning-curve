import AppKit

/// The app the person was in before this one came forward. The menu's popover brings this app to the front, so the
/// browser whose tab the note panel offers is the last other app that was active.
@MainActor
final class FrontApp {
    static let shared = FrontApp()

    private var last: pid_t?
    private var watching: Task<Void, Never>?

    func follow() {
        guard watching == nil else { return }
        let own = ProcessInfo.processInfo.processIdentifier
        watching = Task { [weak self] in
            let activated = NSWorkspace.shared.notificationCenter
                .notifications(named: NSWorkspace.didActivateApplicationNotification)
                .compactMap { note in
                    (note.userInfo?[NSWorkspace.applicationUserInfoKey] as? NSRunningApplication)?.processIdentifier
                }
            for await pid in activated where pid != own { self?.last = pid }
        }
    }

    /// The front app when it is another, else the last other app that was active and still runs
    var before: NSRunningApplication? {
        let own = ProcessInfo.processInfo.processIdentifier
        if let front = NSWorkspace.shared.frontmostApplication, front.processIdentifier != own { return front }
        return last.flatMap(NSRunningApplication.init(processIdentifier:))
    }
}
