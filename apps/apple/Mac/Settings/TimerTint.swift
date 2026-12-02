import SwiftUI

/// The colour the floating timer wears at work. Green and orange are not offered: they are the timer's own words
/// for a break and for a block that ran out.
enum TimerTint: String, CaseIterable, Identifiable {
    case calendar, blue, indigo, purple, pink, red, teal, yellow

    var id: String { rawValue }

    /// nil for the calendar's own colour, which only a session can give
    var color: Color? {
        switch self {
        case .calendar: nil
        case .blue: .blue
        case .indigo: .indigo
        case .purple: .purple
        case .pink: .pink
        case .red: .red
        case .teal: .teal
        case .yellow: .yellow
        }
    }

    var name: LocalizedStringKey {
        switch self {
        case .calendar: "The calendar's colour"
        case .blue: "Blue"
        case .indigo: "Indigo"
        case .purple: "Purple"
        case .pink: "Pink"
        case .red: "Red"
        case .teal: "Teal"
        case .yellow: "Yellow"
        }
    }
}
