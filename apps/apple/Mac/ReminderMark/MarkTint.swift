import FocusKit
import SwiftUI

/// The colour says the reason: the calendar's for a session, orange for a work block, green for a break. Past its
/// zero everything turns orange, the timer's own word for what ran out.
enum MarkTint {
    static func color(for reminder: Reminder, overdue: Double) -> Color {
        let base: Color
        switch reminder.reason {
        case .session(let session): base = Color(hex: session.color) ?? .accentColor
        case .work: base = .orange
        case .rest: base = .green
        }
        return base.mix(with: .orange, by: overdue)
    }
}
