import SwiftUI

/// A work block ran out: take the break, or go on for another block.
struct BreakOfferView: View {
    let model: AppModel

    var body: some View {
        VStack(spacing: 6) {
            Button("Take a break", systemImage: "cup.and.saucer.fill") { model.press(.takeBreak) }
                .buttonStyle(.borderedProminent)
            HStack {
                Button("Later") { model.press(.skip) }
                Button("Finish", systemImage: "checkmark") { model.press(.finish(nil)) }
            }
        }
        .controlSize(.small)
        .disabled(model.focus.waiting || !model.focus.canCommand)
    }
}
