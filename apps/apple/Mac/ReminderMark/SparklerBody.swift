import FocusKit
import SwiftUI

/// The excited look: everything about it moves at once. A core that stretches and squashes with the breath, a halo
/// and a rim turning against each other, satellites dragging their tails, and a burst of sparks on every beat.
struct SparklerBody: View {
    var pulse: MarkPulse
    var tint: Color
    /// 0…1 of the breath's period. Every motion here is a whole number of turns of it, so nothing jumps where the
    /// phase wraps, and a held breath holds all of it.
    var phase: Double
    var breath: Double
    var squash: Double
    var blurs = true

    private static let turn = 2 * Double.pi

    var body: some View {
        let size = pulse.size * squash
        let core = size * 0.55 * (1 + pulse.swell * breath)
        let room = Self.room(pulse) * squash
        ZStack {
            if blurs {
                BackdropBlur(mask: .disc)
                    .frame(width: core, height: core)
                    .offset(shake)
            }
            Canvas { context, canvas in
                var context = context
                context.translateBy(x: canvas.width / 2 + shake.width, y: canvas.height / 2 + shake.height)
                context.opacity = min(1, pulse.density + 0.3)
                halo(&context, size: size)
                rim(&context, size: size)
                pop(&context, size: size, core: core)
                sparks(&context, size: size, core: core, from: 0, strength: 1)
                // Past its zero the breath beats twice, and so does the burst.
                if pulse.overdue > 0 { sparks(&context, size: size, core: core, from: 0.5, strength: pulse.overdue) }
                satellites(&context, size: size)
                heart(&context, core: core)
            }
            .frame(width: room * 2, height: room * 2)
        }
    }

    /// How far from its middle the look draws
    static func room(_ pulse: MarkPulse) -> Double {
        pulse.size * 2 + 20
    }

    /// The whole mark trembles, more the less time is left
    private var shake: CGSize {
        let reach = 0.4 + 1.6 * pulse.urgency + 2 * pulse.overdue
        return CGSize(width: reach * sin(Self.turn * 7 * phase), height: reach * cos(Self.turn * 5 * phase))
    }

    private func halo(_ context: inout GraphicsContext, size: Double) {
        let reach = size * (0.95 + 0.25 * breath)
        let ring = Path(ellipseIn: CGRect(x: -reach, y: -reach, width: 2 * reach, height: 2 * reach))
        var soft = context
        soft.addFilter(.blur(radius: size * 0.16))
        soft.fill(
            ring,
            with: .conicGradient(
                Gradient(colors: [tint.opacity(0.55), tint.opacity(0.05), .white.opacity(0.35), tint.opacity(0.05), tint.opacity(0.55)]),
                center: .zero, angle: .radians(Self.turn * phase)
            )
        )
    }

    private func rim(_ context: inout GraphicsContext, size: Double) {
        let reach = size * 0.62
        var turned = context
        turned.rotate(by: .radians(-Self.turn * phase))
        turned.stroke(
            Path(ellipseIn: CGRect(x: -reach, y: -reach, width: 2 * reach, height: 2 * reach)),
            with: .color(tint.opacity(0.7)),
            style: StrokeStyle(lineWidth: 1.2, lineCap: .round, dash: [1.5, 4])
        )
    }

    /// A ring thrown out by each beat: it overshoots its place and comes back as it fades
    private func pop(_ context: inout GraphicsContext, size: Double, core: Double) {
        let part = min(1, phase / 0.6)
        let back = 1.56
        let out = 1 + (back + 1) * pow(part - 1, 3) + back * pow(part - 1, 2)
        let reach = core / 2 + (size * 1.3 - core / 2) * out
        context.stroke(
            Path(ellipseIn: CGRect(x: -reach, y: -reach, width: 2 * reach, height: 2 * reach)),
            with: .color(tint.opacity(0.9 * pow(1 - part, 2))), lineWidth: 0.6 + 2 * (1 - part)
        )
    }

    /// Sparks leave in threes, a moment apart, fast at first; each is a streak as long as it is fast, on a path
    /// that curls.
    private func sparks(_ context: inout GraphicsContext, size: Double, core: Double, from start: Double, strength: Double) {
        let count = 6 + Int((6 * pulse.urgency).rounded())
        for spark in 0..<count {
            let wait = Double(spark % 3) * 0.05
            let local = (phase - start - wait).truncatingRemainder(dividingBy: 1)
            let part = (local < 0 ? local + 1 : local) / 0.55
            guard part < 1 else { continue }
            let far = { (at: Double) in core / 2 + size * (1.3 + 0.5 * Self.chance(spark)) * (1 - pow(1 - at, 3)) }
            let angle = { (at: Double) in
                Self.turn * (Double(spark) + Self.chance(spark + 40) * 0.6) / Double(count) + start * 2 + 0.6 * at
            }
            let point = { (at: Double) in CGPoint(x: cos(angle(at)) * far(at), y: sin(angle(at)) * far(at)) }
            var streak = Path()
            streak.move(to: point(max(0, part - 0.12)))
            streak.addLine(to: point(part))
            let ink = spark.isMultiple(of: 2) ? tint : Color.white
            context.stroke(
                streak, with: .color(ink.opacity(strength * pow(1 - part, 1.5))),
                style: StrokeStyle(lineWidth: 1 + 0.8 * pulse.urgency, lineCap: .round)
            )
        }
    }

    /// Small bodies on tilted orbits, each at its own pace and every other one the wrong way round; a tail of
    /// fainter, smaller copies follows each a little late.
    private func satellites(_ context: inout GraphicsContext, size: Double) {
        let count = 3 + Int((3 * pulse.urgency + pulse.overdue).rounded())
        let dot = 1.2 + 1.2 * pulse.urgency
        for body in 0..<count {
            let pace = Double(1 + body % 3) * (body.isMultiple(of: 2) ? 1 : -1)
            let reach = size * (0.72 + 0.16 * Double(body)) * (1 + 0.12 * breath)
            let tilt = Double(body) * Self.turn / 6
            for ghost in (0..<6).reversed() {
                let late = Double(ghost)
                let lag: Double = (pace < 0 ? -0.16 : 0.16) * late
                let angle: Double = Self.turn * (pace * phase + Self.chance(body + 7)) - lag
                let along: Double = cos(angle) * reach
                let across: Double = sin(angle) * reach * 0.45
                let x: Double = along * cos(tilt) - across * sin(tilt)
                let y: Double = along * sin(tilt) + across * cos(tilt)
                let wide: Double = dot * 2 * (1 - late * 0.13)
                let ink: Color = ghost == 0 ? .white.opacity(0.95) : tint.opacity(0.6 * (1 - late / 6))
                let spot = CGRect(x: x - wide / 2, y: y - wide / 2, width: wide, height: wide)
                context.fill(Path(ellipseIn: spot), with: .color(ink))
            }
        }
    }

    /// The core keeps its volume: taller as the breath comes in, wider as it goes out, and it rocks as it does.
    private func heart(_ context: inout GraphicsContext, core: Double) {
        let tall = 1 + (0.12 + 0.1 * pulse.urgency) * (2 * breath - 1)
        let size = CGSize(width: core / tall, height: core * tall)
        var rocked = context
        rocked.rotate(by: .degrees(9 * sin(Self.turn * 2 * phase)))
        let shape = Path(ellipseIn: CGRect(x: -size.width / 2, y: -size.height / 2, width: size.width, height: size.height))
        var glow = rocked
        glow.addFilter(.shadow(color: tint.opacity(0.9), radius: 3 + 5 * breath))
        glow.fill(shape, with: .color(tint.opacity(0.35 + 0.4 * pulse.urgency + 0.2 * pulse.overdue)))
        rocked.fill(
            shape,
            with: .radialGradient(
                Gradient(colors: [.white.opacity(0.95), tint.opacity(0.85), tint.opacity(0.25)]),
                center: CGPoint(x: -size.width * 0.12, y: -size.height * 0.16), startRadius: 0, endRadius: core * 0.62
            )
        )
    }

    /// A number in 0…1 that is always the same for the same `seed`
    private static func chance(_ seed: Int) -> Double {
        let wave = sin(Double(seed) * 12.9898) * 43758.5453
        return wave - wave.rounded(.down)
    }
}
