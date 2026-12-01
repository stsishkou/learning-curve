import FocusKit
import SwiftUI

extension SessionGrouping {
    var name: LocalizedStringKey {
        switch self {
        case .day: "By day"
        case .calendar: "By calendar"
        case .label: "By label"
        }
    }
}
