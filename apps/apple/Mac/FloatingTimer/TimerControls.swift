import SwiftUI

/// The buttons of the moment. They come out one after another, so the eye is led across them.
struct TimerControls: View {
    var scene: TimerScene
    @State private var shown: Bool

    init(scene: TimerScene) {
        self.scene = scene
        _shown = State(initialValue: scene.settled || scene.calm)
    }

    var body: some View {
        HStack(spacing: 6) {
            ForEach(Array(scene.actions.enumerated()), id: \.element.id) { index, action in
                let size: CGFloat = scene.actions.count > 2 ? 28 : 34
                Group {
                    if action.twice {
                        FinishButton(size: size, calm: scene.calm) { scene.press(action.press) }
                    } else {
                        Button(action.title, systemImage: action.symbol) { scene.press(action.press) }
                            .buttonStyle(
                                RoundButtonStyle(
                                    fill: action.primary ? scene.tint : .white.opacity(0.18),
                                    ink: action.primary ? scene.tint.ink : .white,
                                    size: size
                                )
                            )
                            .help(Text(action.title))
                    }
                }
                .disabled(action.disabled)
                .scaleEffect(shown ? 1 : 0.2)
                .opacity(shown ? 1 : 0)
                .animation(.spring(response: 0.36, dampingFraction: 0.58).delay(Double(index) * 0.06), value: shown)
            }
        }
        .disabled(scene.locked)
        .onAppear { shown = true }
    }
}
