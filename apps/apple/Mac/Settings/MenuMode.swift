import SwiftUI

/// What the menu shows: the one day to get through, or the plan's list
enum MenuMode: String, CaseIterable, Identifiable {
    case today, plan

    var id: String { rawValue }

    var name: LocalizedStringKey {
        switch self {
        case .today: "Today"
        case .plan: "Plan"
        }
    }
}
