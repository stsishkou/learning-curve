import FocusKit
import SwiftUI

/// The hourglass face: a glass with the time on a belt round its neck. Under the pointer the glass tips, as if
/// picked up, and the belt widens to let the buttons out.
struct HourglassBody: View {
    var scene: TimerScene

    static let glass = CGSize(width: 100, height: 148)
    /// The room kept for the belt at its widest, so the window does not jump as it widens
    static let room: CGFloat = 212

    var body: some View {
        ZStack {
            ZStack {
                HourglassShape()
                    .fill(Color(white: 0.05).opacity(scene.open ? 0.86 : 0.5))
                FaceView(kind: .hourglass, reading: scene.reading, still: scene.still, tint: scene.tint)
            }
            .frame(width: Self.glass.width, height: Self.glass.height)
            // Against a side there is no room to tip: the glass would leave the screen.
            .rotationEffect(.degrees(scene.hovered && !scene.calm && !scene.clung ? -9 : 0))
            belt
        }
        .frame(width: scene.busy ? Self.room : Self.glass.width, height: Self.glass.height)
        .contentShape(.rect)
    }

    private var belt: some View {
        HStack(spacing: 8) {
            if scene.offline { OfflineMark() }
            TimerReadout(scene: scene, size: 17)
            if scene.busy {
                TimerControls(scene: scene)
                    .transition(.opacity.combined(with: .scale(scale: 0.6)))
            }
        }
        .padding(.leading, 12)
        .padding(.trailing, scene.busy ? 5 : 12)
        .frame(height: scene.busy ? 44 : 30)
        .background(Color(white: 0.07).opacity(0.94), in: .capsule)
        .overlay {
            PillRim()
                .stroke(scene.tint.opacity(scene.hovered ? 0.95 : 0.6), lineWidth: 1.5)
                .padding(0.75)
        }
    }
}
