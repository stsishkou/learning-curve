import FocusKit
import SwiftUI

/// The words in the middle of the floating timer: the time, what was just logged, or that nothing runs
struct TimerReadout: View {
    var scene: TimerScene
    var size: CGFloat = 30

    var body: some View {
        Group {
            if scene.timed {
                Text(verbatim: scene.time)
                    .font(.system(size: size, weight: .semibold, design: .rounded))
                    .monospacedDigit()
                    .contentTransition(
                        .numericText(countsDown: scene.reading.kind == .rest || scene.counts == .ring || scene.counts == .hourglass)
                    )
                    .animation(scene.still ? nil : .snappy(duration: 0.3), value: scene.time)
                    .accessibilityLabel(
                        scene.reading.kind == .rest ? Text("Break, \(scene.time) left") : Text("Timer, \(scene.time)")
                    )
            } else if let logged = scene.logged {
                Label("Logged \(logged) min", systemImage: "checkmark.circle.fill")
                    .font(.system(size: 13, weight: .semibold, design: .rounded))
                    .labelStyle(.titleAndIcon)
            } else {
                Image(systemName: "timer")
                    .font(.system(size: size * 0.8, weight: .semibold))
                    .accessibilityLabel(Text("Nothing is being timed."))
            }
        }
        .lineLimit(1)
        .fixedSize()
        .foregroundStyle(.white.opacity(scene.paused ? 0.6 : 1))
    }
}
