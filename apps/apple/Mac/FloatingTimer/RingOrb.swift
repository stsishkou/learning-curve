import FocusKit
import SwiftUI

/// The ring face: a disc. Under the pointer it becomes a watch: the minute marks turn into place.
struct RingOrb: View {
    var scene: TimerScene

    static let size: CGFloat = 132

    var body: some View {
        ZStack {
            Circle()
                .fill(Color(white: 0.05).opacity(scene.open ? 0.86 : 0.5))
                .padding(4)
            FaceView(kind: .ring, reading: scene.reading, still: scene.still, tint: scene.tint)
            OrbTicks(color: scene.tint)
                .padding(15)
                .opacity(scene.hovered ? 1 : 0)
                .rotationEffect(.degrees(scene.hovered ? 0 : -30))
            VStack(spacing: 6) {
                TimerReadout(scene: scene)
                    .scaleEffect(scene.busy ? 0.66 : 1)
                if scene.busy {
                    TimerControls(scene: scene)
                        .transition(.opacity.combined(with: .offset(y: -10)))
                }
            }
            if scene.offline {
                OfflineMark().offset(y: Self.size / 2 - 22)
            }
        }
        .frame(width: Self.size, height: Self.size)
        .contentShape(.circle)
    }
}
