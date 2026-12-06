import FocusKit
import SwiftUI

/// The tide face: a glass of water with the time afloat in it. Under the pointer the glass tilts, as if picked
/// up, and the water runs to one side.
struct TideOrb: View {
    var scene: TimerScene

    static let size: CGFloat = 132

    var body: some View {
        ZStack {
            Circle()
                .fill(Color(white: 0.05).opacity(scene.open ? 0.86 : 0.5))
                .padding(4)
            if scene.timed {
                FaceView(kind: .tide, reading: scene.reading, still: scene.still, tint: scene.tint)
                    .padding(4)
                    .rotationEffect(.degrees(scene.hovered && !scene.calm ? -10 : 0))
                    // The buttons wear the water's colour: it sinks back to let them be seen.
                    .opacity(scene.busy ? 0.4 : 1)
            } else {
                Circle()
                    .strokeBorder(scene.tint.opacity(0.6), lineWidth: 4)
                    .padding(4)
            }
            VStack(spacing: 6) {
                TimerReadout(scene: scene)
                    .scaleEffect(scene.busy ? 0.66 : 1)
                    // The time is read over water of any colour.
                    .shadow(color: .black.opacity(0.7), radius: 3)
                if scene.busy {
                    TimerControls(scene: scene)
                        .transition(.opacity.combined(with: .offset(y: 10)))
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
