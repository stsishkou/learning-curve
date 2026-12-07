import SwiftUI

/// A round glass of water: the tide of the block goes out as it runs. The water moves while the stopwatch runs and
/// lies flat while it stands, so the face says which without a word.
struct TideFace: View {
    var reading: Reading
    var still: Bool
    var compact: Bool
    var tint: Color
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        let calm = still || compact || reduceMotion || !reading.running
        TimelineView(.animation(minimumInterval: 1.0 / 30, paused: calm)) { moment in
            glass(at: calm ? nil : moment.date.timeIntervalSinceReferenceDate)
        }
    }

    /// `time` is nil for water that lies flat
    private func glass(at time: Double?) -> some View {
        let style = FaceStyle(reading, compact: compact, tint: tint)
        let left = 1 - FaceMath.shown(fraction: reading.fraction, length: reading.length, still: still)
        let level = FaceMath.tide(left: left)
        return Canvas { context, size in
            let width = min(size.width, size.height)
            let line = compact ? 1.4 : max(2, width * 0.03)
            let rect = CGRect(x: (size.width - width) / 2, y: (size.height - width) / 2, width: width, height: width)
                .insetBy(dx: line / 2, dy: line / 2)
            let rim = Path(ellipseIn: rect)
            var inside = context
            inside.clip(to: rim)
            if left > 0 {
                let surface = rect.maxY - rect.height * level
                // A swell needs room: next to full and next to empty the water is nearly flat.
                let swell = time == nil ? 0 : rect.width * 0.045 * min(1, 0.25 + 3 * left * (1 - left))
                let moment = time ?? 0
                inside.fill(
                    water(in: rect, surface: surface, swell: swell * 0.8, waves: 1.3, shift: -moment * 0.22 + 0.4),
                    with: .color(style.ink.opacity(compact ? 0.45 : 0.3))
                )
                inside.fill(
                    water(in: rect, surface: surface, swell: swell, waves: 0.9, shift: moment * 0.3),
                    with: .color(style.ink.opacity(compact ? 1 : 0.55))
                )
                if !compact, time != nil { bubbles(&inside, in: rect, surface: surface, at: moment) }
            }
            context.stroke(rim, with: .color(left > 0 ? style.ink : style.ink.opacity(0.6)), lineWidth: line)
        }
    }

    private func water(in rect: CGRect, surface: Double, swell: Double, waves: Double, shift: Double) -> Path {
        var path = Path()
        path.move(to: CGPoint(x: rect.minX, y: rect.maxY))
        let steps = 28
        for step in 0...steps {
            let across = Double(step) / Double(steps)
            let wave = sin(2 * .pi * (across * waves + shift)) + 0.4 * sin(2 * .pi * (across * waves * 2.1 - shift * 1.7))
            path.addLine(to: CGPoint(x: rect.minX + rect.width * across, y: surface + swell * wave))
        }
        path.addLine(to: CGPoint(x: rect.maxX, y: rect.maxY))
        path.closeSubpath()
        return path
    }

    /// A few bubbles on their way up, each from its own place and at its own pace
    private func bubbles(_ context: inout GraphicsContext, in rect: CGRect, surface: Double, at time: Double) {
        let depth = rect.maxY - surface
        guard depth > rect.height * 0.12 else { return }
        for bubble in 0..<4 {
            let pace = 0.16 + 0.05 * Double(bubble)
            let risen = (time * pace + Double(bubble) * 0.37).truncatingRemainder(dividingBy: 1)
            let sway = sin(2 * .pi * (risen * 2 + Double(bubble) * 0.3)) * rect.width * 0.02
            let x = rect.minX + rect.width * (0.3 + 0.13 * Double(bubble)) + sway
            let across = rect.width * (0.022 + 0.008 * Double(bubble % 2)) * (0.6 + 0.4 * risen)
            let spot = CGRect(x: x - across / 2, y: rect.maxY - depth * risen - across / 2, width: across, height: across)
            // It fades in off the floor and out under the surface.
            let seen = min(1, risen * 5) * min(1, (1 - risen) * 6)
            context.stroke(Path(ellipseIn: spot), with: .color(.white.opacity(0.55 * seen)), lineWidth: 0.8)
        }
    }
}
