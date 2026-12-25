import SwiftUI

/// When the tiny countdown under the mark is shown without the pointer
enum MarkDigits: String, CaseIterable, Identifiable {
    case late, never, always

    var id: String { rawValue }

    var name: LocalizedStringKey {
        switch self {
        case .late: "In the last 2 minutes"
        case .never: "Never"
        case .always: "Always"
        }
    }

    /// With `left` ms to the reminder's zero
    func shows(left: Double) -> Bool {
        switch self {
        case .late: left <= 120_000
        case .never: false
        case .always: true
        }
    }
}
