import SwiftUI

/// A bomb with a long fuse coiled round it. The fuse burns from its free end toward the bomb at one pace, so the
/// cord left is the time left. The spark spits while the stopwatch runs and is an ember while it stands; at the
/// end of the block the bomb goes off.
struct FuseFace: View {
    var reading: Reading
    var still: Bool
    var compact: Bool
    var tint: Color
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        let left = 1 - FaceMath.shown(fraction: reading.fraction, length: reading.length, still: still)
        let burns = reading.running && left > 0
        let calm = still || compact || reduceMotion || !reading.running
        TimelineView(.animation(minimumInterval: 1.0 / 30, paused: calm)) { moment in
            fuse(left: left, burns: burns, at: calm ? nil : moment.date.timeIntervalSinceReferenceDate)
        }
    }

    /// `time` is nil for a spark that stands still
    private func fuse(left: Double, burns: Bool, at time: Double?) -> some View {
        let style = FaceStyle(reading, compact: compact, tint: tint)
        return Canvas { context, size in
            var context = context
            context.translateBy(x: size.width / 2, y: size.height / 2)
            let room = CGSize(width: size.width / 2 - 2, height: size.height / 2 - 2)
            let small = min(room.width, room.height)
            guard left > 0 else { return blast(&context, small: small, style: style, time: time) }
            let cord = FaceMath.coil.map { CGPoint(x: $0.x * room.width, y: $0.y * room.height) }
            let whole = max(1.5, small * 0.07)
            if !compact {
                context.stroke(line(cord), with: .color(style.track), style: StrokeStyle(lineWidth: 1, lineCap: .round, dash: [1, 3]))
            }
            let unburnt = FaceMath.cut(cord, to: left)
            context.stroke(
                line(unburnt), with: .color(style.ink.opacity(compact ? 1 : 0.9)),
                style: StrokeStyle(lineWidth: compact ? 1.2 : whole, lineCap: .round, lineJoin: .round)
            )
            bomb(&context, small: small, top: Double(cord.first?.y ?? 0), style: style)
            guard let end = unburnt.last else { return }
            spark(&context, at: end, small: small, burns: burns, style: style, time: time)
        }
    }

    private func line(_ points: [CGPoint]) -> Path {
        var path = Path()
        path.addLines(points)
        return path
    }

    private func bomb(_ context: inout GraphicsContext, small: Double, top: Double, style: FaceStyle) {
        let round = small * 0.34
        let ball = Path(ellipseIn: CGRect(x: -round, y: -round, width: 2 * round, height: 2 * round))
        // The cap the fuse goes into reaches from the ball up to where the coil begins.
        let cap = CGRect(x: -round * 0.28, y: min(top, -round) - 1, width: round * 0.56, height: max(2, -round * 0.8 - top + 1))
        context.fill(Path(roundedRect: cap, cornerRadius: 1), with: .color(style.ink))
        guard !compact else { return context.fill(ball, with: .color(style.ink)) }
        context.fill(ball, with: .color(Color(white: 0.13)))
        context.fill(ball, with: .color(style.ink.opacity(0.28)))
        context.stroke(ball, with: .color(style.ink.opacity(0.9)), lineWidth: 1.5)
        let shine = CGRect(x: -round * 0.62, y: -round * 0.62, width: round * 0.5, height: round * 0.34)
        var lit = context
        lit.rotate(by: .degrees(-35))
        lit.fill(Path(ellipseIn: shine.offsetBy(dx: round * 0.18, dy: -round * 0.05)), with: .color(.white.opacity(0.55)))
    }

    private func spark(_ context: inout GraphicsContext, at end: CGPoint, small: Double, burns: Bool, style: FaceStyle, time: Double?) {
        let core = small * (compact ? 0.11 : 0.075)
        let dot = Path(ellipseIn: CGRect(x: end.x - core, y: end.y - core, width: 2 * core, height: 2 * core))
        guard burns, !compact else {
            return context.fill(dot, with: .color(style.ink.opacity(compact || burns ? 1 : 0.7)))
        }
        let glow = small * 0.34
        context.fill(
            Path(ellipseIn: CGRect(x: end.x - glow, y: end.y - glow, width: 2 * glow, height: 2 * glow)),
            with: .radialGradient(
                Gradient(colors: [style.ink.opacity(0.75), style.ink.opacity(0)]), center: end, startRadius: 0, endRadius: glow
            )
        )
        let moment = time ?? 0.4
        for ray in 0..<7 {
            // Each spit of the spark flies out, dies and is thrown again, at its own moment.
            let throwAt = moment * 2.6 + Double(ray) * 0.37
            let part = throwAt - throwAt.rounded(.down)
            let angle = Double(ray) * 0.9 + (throwAt.rounded(.down)) * 2.4
            let near = core + small * 0.26 * part
            let far = near + small * 0.1 * (1 - part)
            var path = Path()
            path.move(to: CGPoint(x: end.x + cos(angle) * near, y: end.y + sin(angle) * near))
            path.addLine(to: CGPoint(x: end.x + cos(angle) * far, y: end.y + sin(angle) * far))
            let ink = ray.isMultiple(of: 2) ? Color.white : style.ink
            context.stroke(path, with: .color(ink.opacity(1 - part)), style: StrokeStyle(lineWidth: 1.2, lineCap: .round))
        }
        context.fill(dot, with: .color(.white))
    }

    /// The block is over: no bomb is left, only what it did.
    private func blast(_ context: inout GraphicsContext, small: Double, style: FaceStyle, time: Double?) {
        let beat = time.map { 1 + 0.07 * sin($0 * 6) } ?? 1
        let star = { (reach: Double, turn: Double) in
            var path = Path()
            for point in 0..<24 {
                let angle = Double(point) * .pi / 12 + turn
                let far = reach * (point.isMultiple(of: 2) ? 1 : 0.58 + 0.12 * sin(Double(point) * 2.1))
                let corner = CGPoint(x: cos(angle) * far, y: sin(angle) * far)
                if point == 0 { path.move(to: corner) } else { path.addLine(to: corner) }
            }
            path.closeSubpath()
            return path
        }
        context.fill(star(small * 0.98 * beat, 0), with: .color(style.ink.opacity(compact ? 1 : 0.9)))
        guard !compact else { return }
        context.fill(star(small * 0.6 * (2 - beat), 0.13), with: .color(.white.opacity(0.9)))
    }
}
