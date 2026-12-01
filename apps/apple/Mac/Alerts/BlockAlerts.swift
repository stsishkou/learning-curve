import AppKit
import FocusKit
import UserNotifications

/// Tells the person a block ended while they look elsewhere: a notification with the buttons the floating timer
/// would offer and, unless silenced, a chime.
@MainActor
final class BlockAlerts: NSObject, UNUserNotificationCenterDelegate {
    private var asked = false
    /// A button of a notification was pressed
    var answer: (@MainActor (BlockAnswer) -> Void)?

    private static let workOver = "workOver"
    private static let restOver = "restOver"

    /// Takes the answers to notifications from now on, those of a notification sent before the app was quit too.
    func listen() {
        let center = UNUserNotificationCenter.current()
        center.delegate = self
        center.setNotificationCategories([
            category(Self.workOver, [.takeBreak, .later, .finish]),
            category(Self.restOver, [.work]),
        ])
    }

    func announce(_ announcement: Announcement, sound: Bool) {
        if sound { NSSound(named: "Glass")?.play() }
        let content = UNMutableNotificationContent()
        switch announcement {
        case .workOver:
            content.title = String(localized: "Time for a break")
            content.body = String(localized: "The work block is over.")
            content.categoryIdentifier = Self.workOver
        case .restOver:
            content.title = String(localized: "Back to work")
            content.body = String(localized: "The break is over.")
            content.categoryIdentifier = Self.restOver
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

    private func category(_ name: String, _ answers: [BlockAnswer]) -> UNNotificationCategory {
        UNNotificationCategory(
            identifier: name,
            // No option: a press on a button is sent without bringing the app forward.
            actions: answers.map { UNNotificationAction(identifier: $0.rawValue, title: $0.title, options: []) },
            intentIdentifiers: []
        )
    }

    nonisolated func userNotificationCenter(
        _ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse
    ) async {
        let pressed = response.actionIdentifier
        await MainActor.run {
            if let answer = BlockAnswer(rawValue: pressed) { self.answer?(answer) }
        }
    }

    // With a delegate, a notification that comes while the app is in front is shown only if the delegate says so.
    nonisolated func userNotificationCenter(
        _ center: UNUserNotificationCenter, willPresent notification: UNNotification
    ) async -> UNNotificationPresentationOptions {
        [.banner, .list]
    }
}
