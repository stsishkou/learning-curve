import SwiftUI

/// One way the card offers to answer a reminder besides a click on it: its name and sign, as the short card shows
/// it, and what it does in full, as the full card does
struct MarkCardControl: Identifiable {
    let id: String
    let title: LocalizedStringKey
    let symbol: String
    let effect: Text
    let action: () -> Void
}
