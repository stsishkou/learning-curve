import FocusKit
import SwiftUI

/// The screen's glass, cracked at the mark's place. The crack is a chip at first and runs farther the less time is
/// left, and that is all it does: broken glass does not breathe, glint or glow, and a crack that did would be a
/// drawing of one. It is drawn as broken glass is seen: hairlines, bright where an edge catches the light and
/// dark beside it, a few slivers flaked off their edges, and frost where the glass is crushed. The passes are
/// those of Ben Olson's open cracked-glass demo, less the one that shifts the picture behind, which a window over
/// other apps cannot do.
struct CrackBody: View {
    var pulse: MarkPulse
    var tint: Color
    var squash: Double
    var blurs = true

    var body: some View {
        let reach = Self.reach(pulse) * squash
        let growth = 0.2 + 0.58 * pulse.urgency + 0.22 * pulse.overdue
        ZStack {
            if blurs {
                BackdropBlur(mask: .bell)
                    .frame(width: 10, height: 10)
            }
            Canvas { context, canvas in
                var context = context
                context.translateBy(x: canvas.width / 2, y: canvas.height / 2)
                shards(&context, reach: reach, growth: growth)
                bands(&context, reach: reach, growth: growth)
                crush(&context)
                lines(&context, reach: reach, growth: growth)
                flakes(&context, reach: reach, growth: growth)
            }
            .frame(width: reach * 2 + 8, height: reach * 2 + 8)
        }
    }

    /// How far from its middle the crack can run: a crack is long, and at its longest crosses a good part of the
    /// screen.
    static func reach(_ pulse: MarkPulse) -> Double {
        pulse.size * 2.9 + 10
    }

    /// A piece between cracks sits a hair out of the pane, so it is a little lighter or darker than its
    /// neighbours. The reminder's colour is in the pieces by the hit, faintly, and more once the time is over.
    private func shards(_ context: inout GraphicsContext, reach: Double, growth: Double) {
        for shard in CrackWeb.glass.shards where shard.birth < growth {
            var piece = Path()
            piece.addLines(shard.corners.map { CGPoint(x: $0.x * reach, y: $0.y * reach) })
            piece.closeSubpath()
            let tilt = shard.shade - 0.5
            context.fill(piece, with: .color((tilt > 0 ? Color.white : .black).opacity(abs(tilt) * 0.1)))
            context.fill(piece, with: .color(tint.opacity((0.05 + 0.15 * pulse.overdue) * shard.shade)))
        }
    }

    /// Light scattered inside the glass along a crack: a soft band across it, widest where the crack is.
    private func bands(_ context: inout GraphicsContext, reach: Double, growth: Double) {
        for line in CrackWeb.glass.lines where line.kind == .ray && line.weight > 0.4 {
            guard let end = line.end(at: growth) else { continue }
            let from = CGPoint(x: line.from.x * reach, y: line.from.y * reach)
            let to = CGPoint(x: end.x * reach, y: end.y * reach)
            let long = hypot(to.x - from.x, to.y - from.y)
            guard long > 0.5 else { continue }
            let half = 1 + 2.5 * line.weight
            let across = CGSize(width: -(to.y - from.y) / long * half, height: (to.x - from.x) / long * half)
            var band = Path()
            band.addLines([
                CGPoint(x: from.x + across.width, y: from.y + across.height),
                CGPoint(x: to.x + across.width, y: to.y + across.height),
                CGPoint(x: to.x - across.width, y: to.y - across.height),
                CGPoint(x: from.x - across.width, y: from.y - across.height),
            ])
            band.closeSubpath()
            let light = Color.white.opacity(0.1 * line.weight * (0.3 + 0.7 * line.shine))
            context.fill(
                band,
                with: .linearGradient(
                    Gradient(colors: [.white.opacity(0), light, .white.opacity(0)]),
                    startPoint: CGPoint(x: from.x + across.width, y: from.y + across.height),
                    endPoint: CGPoint(x: from.x - across.width, y: from.y - across.height)
                )
            )
        }
    }

    /// Crushed glass is white and lets nothing through: a chip a few points across, whatever the crack's length.
    private func crush(_ context: inout GraphicsContext) {
        let powder = 2.2 + 1.8 * pulse.urgency
        context.fill(
            Path(ellipseIn: CGRect(x: -powder * 2.2, y: -powder * 2.2, width: powder * 4.4, height: powder * 4.4)),
            with: .radialGradient(
                Gradient(colors: [tint.opacity(0.35), tint.opacity(0)]), center: .zero, startRadius: 0, endRadius: powder * 2.2
            )
        )
        var chip = Path()
        for corner in 0..<7 {
            let angle = Double(corner) * 2 * .pi / 7 + 0.4
            let far = powder * [1, 0.62, 0.9, 0.55, 1.05, 0.7, 0.8][corner]
            let point = CGPoint(x: cos(angle) * far, y: sin(angle) * far)
            if corner == 0 { chip.move(to: point) } else { chip.addLine(to: point) }
        }
        chip.closeSubpath()
        context.fill(chip, with: .color(.white.opacity(0.78)))
        var shade = context
        shade.translateBy(x: 0.5, y: 0.6)
        shade.stroke(chip, with: .color(.black.opacity(0.35)), lineWidth: 0.5)
    }

    private func lines(_ context: inout GraphicsContext, reach: Double, growth: Double) {
        for line in CrackWeb.glass.lines {
            guard let end = line.end(at: growth) else { continue }
            let from = CGPoint(x: line.from.x * reach, y: line.from.y * reach)
            let to = CGPoint(x: end.x * reach, y: end.y * reach)
            var crack = Path()
            crack.move(to: from)
            crack.addLine(to: to)
            if line.kind == .hair {
                context.stroke(crack, with: .color(.white.opacity(0.1 + 0.25 * line.shine)), style: StrokeStyle(lineWidth: 0.35))
                continue
            }
            // Hairlines: the widest crack is under a point across.
            let wide = 0.3 + 0.55 * line.weight
            let style = StrokeStyle(lineWidth: wide, lineCap: .round)
            // An edge of glass is seen twice: dark where it turns from the light, bright where it catches it.
            var shade = context
            shade.translateBy(x: 0.45, y: 0.55)
            shade.stroke(crack, with: .color(.black.opacity(0.22 + 0.3 * line.weight)), style: style)
            context.stroke(crack, with: .color(.white.opacity(0.25 + 0.7 * line.shine * (0.35 + 0.65 * line.weight))), style: style)
        }
    }

    private func flakes(_ context: inout GraphicsContext, reach: Double, growth: Double) {
        for flake in CrackWeb.glass.flakes where flake.birth < growth {
            var sliver = Path()
            sliver.addLines(flake.corners.map { CGPoint(x: $0.x * reach, y: $0.y * reach) })
            sliver.closeSubpath()
            context.fill(sliver, with: .color(.white.opacity(0.2 + 0.5 * flake.shade)))
        }
    }
}
