import FocusKit
import SwiftUI

/// A run much longer than planned, or past midnight, looks like a stopwatch left on: the server asks before it
/// logs it, and offers what the page offers.
struct FinishConfirmView: View {
    let model: AppModel
    let confirm: FocusConfirm
    @State private var minutes = 60

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(confirm.overnight ? "This run went past midnight." : "This run is much longer than planned.")
                .font(.caption)
                .fixedSize(horizontal: false, vertical: true)
            Button("Log all \(Int(confirm.minutes)) min") { model.press(.finish(.measured)) }
            HStack(spacing: 4) {
                TextField("Minutes", value: $minutes, format: .number)
                    .frame(width: 52)
                    .multilineTextAlignment(.trailing)
                Button("Log these") { model.press(.finish(.recalled(Double(min(1440, max(5, minutes)))))) }
            }
            Button("Not now") { model.focus.dismissConfirm() }
                .buttonStyle(.borderless)
                .foregroundStyle(.white.opacity(0.7))
        }
        .controlSize(.small)
        .disabled(model.focus.waiting)
    }
}
