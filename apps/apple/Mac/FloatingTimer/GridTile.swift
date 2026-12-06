import FocusKit
import SwiftUI

/// The grid face, the candle's, the sundown's and the fuse's: a tile with the picture and the time under it. Under the pointer the picture
/// spreads over the whole tile and sinks back, and the time and the buttons stand in front of it.
struct GridTile: View {
    var scene: TimerScene
    var face = FaceKind.grid

    static let size: CGFloat = 132
    static let shape = RoundedRectangle(cornerRadius: 34, style: .continuous)

    var body: some View {
        ZStack {
            Self.shape.fill(Color(white: 0.05).opacity(scene.open ? 0.86 : 0.5))
            if scene.timed {
                FaceView(kind: face, reading: scene.reading, still: scene.still, tint: scene.tint)
                    .padding(.horizontal, 16)
                    .padding(.top, 16)
                    .padding(.bottom, scene.busy ? 16 : 42)
                    .opacity(scene.busy ? 0.22 : 1)
                    .blur(radius: scene.busy ? 2 : 0)
            }
            VStack(spacing: 8) {
                TimerReadout(scene: scene)
                    .scaleEffect(scene.busy || !scene.timed ? 0.8 : 0.6, anchor: scene.busy ? .center : .bottom)
                if scene.busy {
                    TimerControls(scene: scene)
                        .transition(.opacity.combined(with: .offset(y: 16)))
                }
            }
            .frame(maxHeight: .infinity, alignment: scene.busy || !scene.timed ? .center : .bottom)
            .padding(.bottom, scene.busy || !scene.timed ? 0 : 10)
            Self.shape.strokeBorder(scene.tint.opacity(scene.hovered ? 0.95 : 0.5), lineWidth: scene.hovered ? 2 : 1.5)
            if scene.offline {
                OfflineMark()
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                    .padding(14)
            }
        }
        .frame(width: Self.size, height: Self.size)
        .contentShape(Self.shape)
    }
}
