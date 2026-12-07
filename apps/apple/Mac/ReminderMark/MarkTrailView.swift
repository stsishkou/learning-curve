import FocusKit
import SwiftUI

/// The path of a hop: a dotted line of the whole way that fades as the mark flies, and a comet tail behind it.
struct MarkTrailView: View {
    let state: TrailState

    var body: some View {
        Canvas { context, _ in
            guard let path = state.path, state.head > 0 else { return }
            context.stroke(
                line(path, from: 0, to: 1), with: .color(state.tint.opacity(0.5 * (1 - state.head))),
                style: StrokeStyle(lineWidth: 1, lineCap: .round, dash: [1, 5])
            )
            guard state.head > state.tail else { return }
            context.stroke(
                line(path, from: state.tail, to: state.head), with: .color(state.tint.opacity(0.85)),
                style: StrokeStyle(lineWidth: 2.2, lineCap: .round)
            )
        }
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }

    private func line(_ path: HopPath, from: Double, to: Double) -> Path {
        var line = Path()
        let steps = 32
        for step in 0...steps {
            let point = path.point(at: from + (to - from) * Double(step) / Double(steps))
            if step == 0 { line.move(to: point) } else { line.addLine(to: point) }
        }
        return line
    }
}
