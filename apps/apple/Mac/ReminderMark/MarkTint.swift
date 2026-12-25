import FocusKit
import SwiftUI

/// The colour says the reason in the timer's own words: for a session the colour the timer will wear at it (the
/// one chosen in Settings, else its calendar's), orange for a work block, green for a break. Past its zero
/// everything turns orange, as a block that ran out does there.
enum MarkTint {
    static func color(for reminder: Reminder, overdue: Double, chosen: Color?) -> Color {
        let base: Color
        switch reminder.reason {
        case .session(let session): base = chosen ?? Color(hex: session.color)?.lifted ?? .accentColor
        case .work: base = .orange
        case .rest: base = .green
        }
        return base.mix(with: .orange, by: overdue)
    }
}
