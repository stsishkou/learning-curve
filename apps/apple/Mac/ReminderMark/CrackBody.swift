import FocusKit
import SwiftUI

/// The screen's glass, cracked at the mark's place. The crack is a chip at first and runs farther the less time is
/// left; each breath sends a glint out along it, and past its zero pieces of the glass come loose.
struct CrackBody: View {
    var pulse: MarkPulse
    var tint: Color
    var breath: Double
    var squash: Double
    var blurs = true

    var body: some View {
        let reach = Self.reach(pulse) * squash
        let growth = 0.2 + 0.58 * pulse.urgency + 0.22 * pulse.overdue
        ZStack {
            if blurs {
                BackdropBlur(mask: .bell)
                    .frame(width: reach * growth * 1.1, height: reach * growth * 1.1)
            }
            Canvas { context, canvas in
                var context = context
                context.translateBy(x: canvas.width / 2, y: canvas.height / 2)
                context.opacity = min(1, pulse.density + 0.4)
                shards(&context, reach: reach, growth: growth)
                lines(&context, reach: reach, growth: growth)
                chip(&context, reach: reach)
            }
            .frame(width: reach * 2 + 8, height: reach * 2 + 8)
        }
    }

    /// How far from its middle the crack can run
    static func reach(_ pulse: MarkPulse) -> Double {
        pulse.size * 1.6 + 8
    }

    private func shards(_ context: inout GraphicsContext, reach: Double, growth: Double) {
        for shard in CrackWeb.glass.shards where shard.birth < growth {
            var piece = Path()
            piece.addLines(shard.corners.map { CGPoint(x: $0.x * reach, y: $0.y * reach) })
            piece.closeSubpath()
            // A piece tilted out of the pane throws back light, each its own share of it.
            context.fill(piece, with: .color(.white.opacity(0.03 + 0.1 * shard.shade)))
            context.fill(piece, with: .color(tint.opacity((0.05 + 0.3 * pulse.overdue) * shard.shade * breath)))
        }
    }

    private func lines(_ context: inout GraphicsContext, reach: Double, growth: Double) {
        let wave = breath * growth
        let heavy = 0.8 + 0.5 * pulse.urgency
        for line in CrackWeb.glass.lines {
            guard let end = line.end(at: growth) else { continue }
            let from = CGPoint(x: line.from.x * reach, y: line.from.y * reach)
            let to = CGPoint(x: end.x * reach, y: end.y * reach)
            let wide = (0.4 + 0.7 * line.weight) * heavy
            var crack = Path()
            crack.move(to: from)
            crack.addLine(to: to)
            // A crack is an edge seen twice: dark where the glass turns away, bright where it catches the light.
            var shade = context
            shade.translateBy(x: 0.7, y: 0.8)
            shade.stroke(crack, with: .color(.black.opacity(0.55)), style: StrokeStyle(lineWidth: wide, lineCap: .round))
            context.stroke(
                crack, with: .color(.white.opacity(0.5 + 0.4 * line.weight)), style: StrokeStyle(lineWidth: wide, lineCap: .round)
            )
            let middle = hypot((line.from.x + end.x) / 2, (line.from.y + end.y) / 2)
            let glint = max(0, 1 - abs(middle - wave) / 0.18)
            guard glint > 0 else { continue }
            context.stroke(
                crack, with: .color(tint.mix(with: .white, by: 0.25).opacity(glint)),
                style: StrokeStyle(lineWidth: wide + 0.8, lineCap: .round)
            )
        }
    }

    /// Where the glass was hit: crushed white, and the reminder's colour coming through
    private func chip(_ context: inout GraphicsContext, reach: Double) {
        let glow = reach * (0.22 + 0.16 * breath)
        context.fill(
            Path(ellipseIn: CGRect(x: -glow, y: -glow, width: 2 * glow, height: 2 * glow)),
            with: .radialGradient(
                Gradient(colors: [tint.opacity(0.5 + 0.4 * breath), tint.opacity(0)]), center: .zero, startRadius: 0, endRadius: glow
            )
        )
        let core = 1.4 + 1.6 * pulse.urgency + pulse.overdue
        var star = Path()
        for point in 0..<10 {
            let angle = Double(point) * .pi / 5 + 0.3
            let far = point.isMultiple(of: 2) ? core * 1.7 : core * 0.6
            let corner = CGPoint(x: cos(angle) * far, y: sin(angle) * far)
            if point == 0 { star.move(to: corner) } else { star.addLine(to: corner) }
        }
        star.closeSubpath()
        context.fill(star, with: .color(.white.opacity(0.95)))
    }
}
