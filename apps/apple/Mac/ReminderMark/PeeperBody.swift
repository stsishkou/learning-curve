import FocusKit
import SwiftUI

/// The eye: a bead of frosted glass with an iris in the reminder's colour. It looks where `pose` says, its pupil
/// widens with the breath, and its lids say how the wait is going.
struct PeeperBody: View {
    var pulse: MarkPulse
    var tint: Color
    var pose: PeeperPose
    var breath: Double
    var squash: Double
    var blurs = true

    var body: some View {
        let across = pulse.size * squash * (1 + pulse.swell * breath)
        ZStack {
            if blurs {
                BackdropBlur(mask: .disc)
                    .frame(width: across, height: across)
            }
            Canvas { context, canvas in
                var context = context
                context.translateBy(x: canvas.width / 2, y: canvas.height / 2)
                context.opacity = min(1, pulse.density + 0.35)
                draw(&context, radius: across / 2)
            }
            .frame(width: across * 2.2, height: across * 2.2)
        }
    }

    private func draw(_ context: inout GraphicsContext, radius: Double) {
        let glow = radius * (1.3 + 0.7 * breath)
        context.fill(
            disc(glow),
            with: .radialGradient(
                Gradient(colors: [tint.opacity(pulse.density * 0.6 * breath), tint.opacity(0)]),
                center: .zero, startRadius: radius * 0.8, endRadius: glow
            )
        )
        var eye = context
        // A blink presses the whole eye a little flat.
        eye.scaleBy(x: 1 + 0.03 * pose.blink, y: 1 - 0.06 * pose.blink)
        let ball = disc(radius)
        var inside = eye
        inside.clip(to: ball)
        inside.fill(ball, with: .color(.white.opacity(0.3 + 0.45 * pulse.urgency)))
        inside.fill(ball, with: .color(tint.opacity(0.28 * pulse.overdue)))
        veins(&inside, radius: radius)
        iris(&inside, radius: radius)
        lids(&inside, radius: radius)
        eye.stroke(
            ball,
            with: .linearGradient(
                Gradient(colors: [.white.opacity(0.35 + 0.25 * pulse.urgency), .white.opacity(0.12 + 0.2 * pulse.urgency)]),
                startPoint: CGPoint(x: 0, y: -radius), endPoint: CGPoint(x: 0, y: radius)
            ),
            lineWidth: 1
        )
    }

    private func disc(_ radius: Double) -> Path {
        Path(ellipseIn: CGRect(x: -radius, y: -radius, width: 2 * radius, height: 2 * radius))
    }

    /// Past its zero the eye has waited long enough to go red.
    private func veins(_ context: inout GraphicsContext, radius: Double) {
        guard pulse.overdue > 0 else { return }
        for vein in 0..<6 {
            let angle = Double(vein) * 1.05 + 0.4
            var line = Path()
            line.move(to: CGPoint(x: cos(angle) * radius, y: sin(angle) * radius))
            line.addQuadCurve(
                to: CGPoint(x: cos(angle + 0.25) * radius * 0.55, y: sin(angle + 0.25) * radius * 0.55),
                control: CGPoint(x: cos(angle - 0.2) * radius * 0.8, y: sin(angle - 0.2) * radius * 0.8)
            )
            context.stroke(line, with: .color(tint.opacity(0.7 * pulse.overdue)), lineWidth: max(0.4, radius * 0.035))
        }
    }

    private func iris(_ context: inout GraphicsContext, radius: Double) {
        let far = hypot(pose.gaze.width, pose.gaze.height)
        let look = CGPoint(x: pose.gaze.width * radius * 0.42, y: pose.gaze.height * radius * 0.42)
        let rim = radius * 0.56
        var iris = context
        iris.translateBy(x: look.x, y: look.y)
        // Turned away, the iris is seen from the side: narrower along the way it looks.
        iris.rotate(by: .radians(atan2(pose.gaze.height, pose.gaze.width)))
        iris.scaleBy(x: 1 - 0.18 * far, y: 1)
        iris.fill(
            disc(rim),
            with: .radialGradient(
                Gradient(colors: [tint.mix(with: .white, by: 0.4), tint, tint.mix(with: .black, by: 0.45)]),
                center: .zero, startRadius: rim * 0.3, endRadius: rim
            )
        )
        iris.stroke(disc(rim), with: .color(.black.opacity(0.35)), lineWidth: max(0.5, radius * 0.05))
        // Wide with the breath in; a pinpoint when it glares.
        iris.fill(disc(rim * (0.5 + 0.14 * breath - 0.2 * pulse.overdue)), with: .color(.black.opacity(0.92)))
        let shine = radius * 0.11
        context.fill(
            Path(
                ellipseIn: CGRect(
                    x: look.x * 0.6 - radius * 0.2 - shine, y: look.y * 0.6 - radius * 0.24 - shine,
                    width: 2 * shine, height: 2 * shine
                )
            ),
            with: .color(.white.opacity(0.9))
        )
    }

    private func lids(_ context: inout GraphicsContext, radius: Double) {
        let skin = Color(white: 0.1).mix(with: tint, by: 0.35)
        // An open lid arches over the eye; a glare draws it flat.
        let top = -radius * 1.05 + radius * 2.15 * pose.upper
        let topEnds = top * (0.35 + 0.65 * pulse.overdue)
        let bottom = radius * 1.05 - radius * 2.1 * pose.lower
        for (middle, ends, wall) in [(top, topEnds, -radius * 1.2), (bottom, bottom * 0.35, radius * 1.2)] {
            var edge = Path()
            edge.move(to: CGPoint(x: -radius, y: ends))
            edge.addQuadCurve(to: CGPoint(x: radius, y: ends), control: CGPoint(x: 0, y: 2 * middle - ends))
            var lid = edge
            lid.addLine(to: CGPoint(x: radius, y: wall))
            lid.addLine(to: CGPoint(x: -radius, y: wall))
            lid.closeSubpath()
            context.fill(lid, with: .color(skin))
            context.stroke(edge, with: .color(.black.opacity(0.5)), lineWidth: max(0.6, radius * 0.07))
        }
    }
}
