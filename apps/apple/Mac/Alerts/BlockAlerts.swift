import AppKit
import FocusKit
import UserNotifications

/// Tells the person a block ended while they look elsewhere: a notification and, unless silenced, a chime.
@MainActor
final class BlockAlerts {
    private var asked = false

    func announce(_ announcement: Announcement, sound: Bool) {
        if sound { NSSound(named: "Glass")?.play() }
        let content = UNMutableNotificationContent()
        switch announcement {
        case .workOver:
            content.title = String(localized: "Time for a break")
            content.body = String(localized: "The work block is over.")
        case .restOver:
            content.title = String(localized: "Back to work")
            content.body = String(localized: "The break is over.")
        }
        let request = UNNotificationRequest(identifier: UUID().uuidString, content: content, trigger: nil)
        let center = UNUserNotificationCenter.current()
        let first = !asked
        asked = true
        Task {
            if first { _ = try? await center.requestAuthorization(options: [.alert]) }
            try? await center.add(request)
        }
    }
}
