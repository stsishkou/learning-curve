import FocusKit
import SwiftUI

/// The floating timer: the face, the time, and the two or three buttons the moment calls for.
struct FloatingTimerView: View {
    let model: AppModel

    var body: some View {
        let _ = model.tick
        let focus = model.focus
        let reading = focus.reading() ?? .idle
        let face = model.settings.face
        let time = TimeText.clock(reading.shownTime(for: face))
        VStack(spacing: 8) {
            HStack(alignment: .firstTextBaseline) {
                Text(verbatim: title)
                    .font(.caption)
                    .lineLimit(1)
                    .foregroundStyle(.secondary)
                Spacer(minLength: 4)
                Button("Hide the timer", systemImage: "xmark") {
                    model.settings.floating = false
                    model.summoned = false
                }
                    .labelStyle(.iconOnly)
                    .buttonStyle(.borderless)
                    .controlSize(.small)
            }
            if focus.snapshot?.state.watch != nil { dial(reading, face: face, time: time) }
            if focus.snapshot?.state.watch == nil, focus.confirm == nil {
                IdleTimerView(model: model)
            } else if let confirm = focus.confirm {
                FinishConfirmView(model: model, confirm: confirm)
            } else if reading.kind == .rest {
                RestView(model: model, over: reading.over)
            } else if reading.over {
                BreakOfferView(model: model)
            } else {
                controls(reading)
            }
            StatusLines(model: model)
        }
        .padding(12)
        .frame(width: 190)
        .background(.regularMaterial, in: .rect(cornerRadius: 16))
    }

    private var title: String {
        guard let uid = model.focus.snapshot?.state.watch?.uid else { return "" }
        return model.focus.snapshot?.queue.first { $0.uid == uid }?.title ?? ""
    }

    @ViewBuilder
    private func dial(_ reading: Reading, face: FaceKind, time: String) -> some View {
        let label = Text(verbatim: time)
            .monospacedDigit()
            .accessibilityLabel(reading.kind == .rest ? Text("Break, \(time) left") : Text("Timer, \(time)"))
        switch face {
        case .ring:
            FaceView(kind: face, reading: reading, still: model.settings.still)
                .frame(width: Metrics.face, height: Metrics.face)
                .overlay { label.font(.title3.weight(.semibold)) }
        case .grid:
            FaceView(kind: face, reading: reading, still: model.settings.still)
                .frame(width: Metrics.face, height: Metrics.face)
            label.font(.title3.weight(.semibold))
        case .digits:
            label.font(.largeTitle.weight(.semibold))
        }
    }

    private func controls(_ reading: Reading) -> some View {
        let held = model.focus.waiting || !model.focus.canCommand
        return HStack(spacing: 10) {
            if reading.running {
                Button("Pause", systemImage: "pause.fill") { model.press(.pause) }
            } else if let uid = model.focus.snapshot?.state.watch?.uid {
                Button("Resume", systemImage: "play.fill") { model.press(.start(uid: uid)) }
            }
            Button("Finish", systemImage: "checkmark") { model.press(.finish(nil)) }
                .disabled(held || reading.elapsed < 1000)
        }
        .labelStyle(.iconOnly)
        .controlSize(.large)
        .disabled(held)
    }
}
