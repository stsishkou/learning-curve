import FocusKit
import SwiftUI

/// The digits face: a pill whose rim is the chart. Under the pointer it stretches, and the buttons slide out of
/// the time.
struct DigitsPill: View {
    var scene: TimerScene

    /// The room kept for the pill at its widest, so the window does not jump as it stretches
    static let room = CGSize(width: 264, height: 56)

    var body: some View {
        HStack(spacing: 10) {
            if scene.offline { OfflineMark() }
            TimerReadout(scene: scene, size: 26)
            if scene.busy {
                TimerControls(scene: scene)
                    .transition(.opacity.combined(with: .offset(x: -24)))
            }
        }
        .padding(.leading, 20)
        .padding(.trailing, scene.busy ? 11 : 20)
        .frame(height: Self.room.height)
        .background(Color(white: 0.05).opacity(scene.open ? 0.86 : 0.5), in: .capsule)
        .overlay {
            PillRim()
                .stroke(scene.tint.opacity(0.28), lineWidth: 3)
                .padding(1.5)
            PillRim()
                .trim(from: 0, to: scene.timed ? scene.reading.fraction : 0)
                .stroke(
                    scene.tint.opacity(scene.paused ? 0.5 : 1),
                    style: StrokeStyle(lineWidth: 3, lineCap: .round)
                )
                .padding(1.5)
        }
        .contentShape(.capsule)
    }
}
