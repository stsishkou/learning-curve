import FocusKit
import SwiftUI

/// One button of the floating timer
struct TimerAction: Identifiable {
    var title: LocalizedStringKey
    var symbol: String
    /// The one the moment asks for: it takes the session's colour
    var primary = false
    var disabled = false
    /// It cannot be taken back, so it asks for a second press
    var twice = false
    var press: FocusPress

    var id: String { symbol }
}
