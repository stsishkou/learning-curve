import FocusKit
import SwiftUI

/// The screen's glass, cracked at the mark's place. The crack is a chip at first and runs farther the less time is
/// left; each breath sends a glint out along it, and past its zero the pieces between the cracks catch the light.
/// It is drawn as broken glass is seen: hairlines, bright where an edge catches the light and dark beside it,
/// slivers flaked off their edges, a band of light along the wide ones, a cone ringed round the hit, and frost
/// where the glass is crushed. The passes are those of Ben Olson's open cracked-glass demo, less the one that
/// shifts the picture behind, which a window over other apps cannot do.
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
                    .frame(width: reach * 0.3, height: reach * 0.3)
            }
            Canvas { context, canvas in
                var context = context
                context.translateBy(x: canvas.width / 2, y: canvas.height / 2)
                context.opacity = min(1, pulse.density + 0.45)
                shards(&context, reach: reach, growth: growth)
                bands(&context, reach: reach, growth: growth)
                crush(&context, reach: reach)
                lines(&context, reach: reach, growth: growth)
                flakes(&context, reach: reach, growth: growth)
                cone(&context, reach: reach)
            }
            .frame(width: reach * 2 + 8, height: reach * 2 + 8)
        }
    }

    /// How far from its middle the crack can run
    static func reach(_ pulse: MarkPulse) -> Double {
        pulse.size * 2 + 12
    }

    /// A piece between cracks sits a hair out of the pane, so it is a little lighter or darker than its neighbours.
    private func shards(_ context: inout GraphicsContext, reach: Double, growth: Double) {
        for shard in CrackWeb.glass.shards where shard.birth < growth {
            var piece = Path()
            piece.addLines(shard.corners.map { CGPoint(x: $0.x * reach, y: $0.y * reach) })
            piece.closeSubpath()
            let tilt = shard.shade - 0.5
            context.fill(piece, with: .color((tilt > 0 ? Color.white : .black).opacity(abs(tilt) * 0.14)))
            context.fill(piece, with: .color(tint.opacity(0.28 * pulse.overdue * shard.shade * breath)))
        }
    }

    /// Crushed glass is white and lets nothing through; the reminder's colour shows in it and beats with the breath.
    private func crush(_ context: inout GraphicsContext, reach: Double) {
        let glow = reach * (0.16 + 0.1 * breath)
        context.fill(
            Path(ellipseIn: CGRect(x: -glow, y: -glow, width: 2 * glow, height: 2 * glow)),
            with: .radialGradient(
                Gradient(colors: [tint.opacity(0.3 + 0.35 * breath), tint.opacity(0)]), center: .zero, startRadius: 0, endRadius: glow
            )
        )
        let powder = max(2.5, reach * 0.07)
        context.fill(
            Path(ellipseIn: CGRect(x: -powder, y: -powder, width: 2 * powder, height: 2 * powder)),
            with: .radialGradient(
                Gradient(colors: [.white.opacity(0.8), .white.opacity(0.25), .white.opacity(0)]),
                center: .zero, startRadius: 0, endRadius: powder
            )
        )
    }

    /// Light scattered inside the glass along a crack: a soft band across it, widest where the crack is.
    private func bands(_ context: inout GraphicsContext, reach: Double, growth: Double) {
        for line in CrackWeb.glass.lines where line.kind != .hair && line.kind != .crush && line.weight > 0.3 {
            guard let end = line.end(at: growth) else { continue }
            let from = CGPoint(x: line.from.x * reach, y: line.from.y * reach)
            let to = CGPoint(x: end.x * reach, y: end.y * reach)
            let long = hypot(to.x - from.x, to.y - from.y)
            guard long > 0.5 else { continue }
            let half = 1.5 + 4 * line.weight
            let across = CGSize(width: -(to.y - from.y) / long * half, height: (to.x - from.x) / long * half)
            var band = Path()
            band.addLines([
                CGPoint(x: from.x + across.width, y: from.y + across.height),
                CGPoint(x: to.x + across.width, y: to.y + across.height),
                CGPoint(x: to.x - across.width, y: to.y - across.height),
                CGPoint(x: from.x - across.width, y: from.y - across.height),
            ])
            band.closeSubpath()
            let light = Color.white.opacity(0.16 * line.weight * (0.3 + 0.7 * line.shine))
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

    private func flakes(_ context: inout GraphicsContext, reach: Double, growth: Double) {
        for flake in CrackWeb.glass.flakes where flake.birth < growth {
            var sliver = Path()
            sliver.addLines(flake.corners.map { CGPoint(x: $0.x * reach, y: $0.y * reach) })
            sliver.closeSubpath()
            context.fill(sliver, with: .color(.white.opacity(0.2 + 0.55 * flake.shade)))
            context.stroke(sliver, with: .color(.black.opacity(0.25)), lineWidth: 0.3)
        }
    }

    /// A hard hit punches a cone out of the far side of the pane; from the front it is a ring round the point,
    /// lit on one side and dark on the other.
    private func cone(_ context: inout GraphicsContext, reach: Double) {
        let round = max(2.5, reach * 0.085)
        var lit = Path()
        lit.addArc(center: .zero, radius: round, startAngle: .degrees(150), endAngle: .degrees(330), clockwise: false)
        var dim = Path()
        dim.addArc(center: .zero, radius: round, startAngle: .degrees(-30), endAngle: .degrees(150), clockwise: false)
        context.stroke(dim, with: .color(.black.opacity(0.4)), style: StrokeStyle(lineWidth: 0.9, lineCap: .round))
        context.stroke(lit, with: .color(.white.opacity(0.75)), style: StrokeStyle(lineWidth: 0.9, lineCap: .round))
    }

    private func lines(_ context: inout GraphicsContext, reach: Double, growth: Double) {
        let wave = breath * growth
        for line in CrackWeb.glass.lines {
            guard let end = line.end(at: growth) else { continue }
            let from = CGPoint(x: line.from.x * reach, y: line.from.y * reach)
            let to = CGPoint(x: end.x * reach, y: end.y * reach)
            // Hairlines: the widest crack is little more than a point across.
            let wide = 0.3 + (0.85 + 0.35 * pulse.urgency) * line.weight
            var crack = Path()
            crack.move(to: from)
            crack.addLine(to: to)
            let style = StrokeStyle(lineWidth: wide, lineCap: .round)
            // An edge of glass is seen twice: dark where it turns from the light, bright where it catches it.
            var shade = context
            shade.translateBy(x: 0.5, y: 0.6)
            shade.stroke(crack, with: .color(.black.opacity(0.3 + 0.3 * line.weight)), style: style)
            if line.kind == .hair {
                context.stroke(crack, with: .color(.white.opacity(0.12 + 0.33 * line.shine)), style: StrokeStyle(lineWidth: 0.4))
                continue
            }
            if line.weight > 0.55 {
                // Thick glass shows the far edge of a wide crack too.
                var back = context
                back.translateBy(x: -0.45, y: -0.4)
                back.stroke(crack, with: .color(.white.opacity(0.22 * line.shine)), style: StrokeStyle(lineWidth: 0.4))
            }
            context.stroke(crack, with: .color(.white.opacity(0.22 + 0.73 * line.shine * (0.35 + 0.65 * line.weight))), style: style)
            let middle = hypot((line.from.x + end.x) / 2, (line.from.y + end.y) / 2)
            let glint = max(0, 1 - abs(middle - wave) / 0.14)
            guard glint > 0 else { continue }
            context.stroke(
                crack, with: .color(tint.mix(with: .white, by: 0.55).opacity(glint * (0.5 + 0.5 * line.shine))),
                style: StrokeStyle(lineWidth: wide + 0.4, lineCap: .round)
            )
        }
    }
}
