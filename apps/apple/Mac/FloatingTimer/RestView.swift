import SwiftUI

/// A break under way or just over: the way back to work.
struct RestView: View {
    let model: AppModel
    let over: Bool

    var body: some View {
        VStack(spacing: 6) {
            Label(over ? "The break is over" : "Break", systemImage: "cup.and.saucer.fill")
                .font(.callout)
            if let uid = model.focus.snapshot?.state.watch?.uid {
                Button(over ? "Back to work" : "End the break") { model.press(.start(uid: uid)) }
                    .buttonStyle(.borderedProminent)
                    .controlSize(.small)
                    .disabled(model.focus.waiting || !model.focus.canCommand)
            }
        }
    }
}
