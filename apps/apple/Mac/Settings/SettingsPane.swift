import SwiftUI

/// The parts Settings is split into, one tab each
enum SettingsPane: String, CaseIterable, Identifiable {
    case general, menu, timer, mark, connection

    var id: String { rawValue }

    var name: LocalizedStringKey {
        switch self {
        case .general: "General"
        case .menu: "Menu"
        case .timer: "Timer"
        case .mark: "Reminder mark"
        case .connection: "Connection"
        }
    }

    var symbol: String {
        switch self {
        case .general: "gearshape"
        case .menu: "menubar.rectangle"
        case .timer: "timer"
        case .mark: "circle.dotted.circle"
        case .connection: "network"
        }
    }
}
