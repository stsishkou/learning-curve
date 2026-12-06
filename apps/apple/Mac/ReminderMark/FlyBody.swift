import FocusKit
import SwiftUI

/// The fly: drawn from above as a fly is seen on a screen, with its shadow under it. It wears the reminder's
/// colour as a bottle fly wears its green: as the sheen of its back.
struct FlyBody: View {
    var pulse: MarkPulse
    var tint: Color
    var pose: FlyPose
    /// Seconds on a clock that never wraps, for the legs and the wings
    var time: Double
    var squash: Double
    /// The way it flies, in radians as `FlyPose.heading`, while a hop carries it; nil while it sits
    var flight: Double?

    private static let dark = Color(white: 0.12)

    var body: some View {
        let length = pulse.size * squash * 1.15
        let reach = Self.reach(pulse)
        Canvas { context, canvas in
            var context = context
            context.translateBy(x: canvas.width / 2, y: canvas.height / 2)
            if flight == nil { context.translateBy(x: pose.offset.width * reach, y: pose.offset.height * reach) }
            context.opacity = min(1, pulse.density + 0.4)
            // The fly is drawn head up; it faces right at a heading of nothing.
            context.rotate(by: .radians((flight ?? pose.heading) + .pi / 2))
            context.scaleBy(x: length, y: length)
            shadow(context)
            for side in [-1.0, 1.0] {
                for row in 0..<3 { leg(&context, side: side, row: row) }
            }
            wings(&context, under: true)
            torso(&context)
            wings(&context, under: false)
        }
        .frame(width: (reach + length) * 2, height: (reach + length) * 2)
    }

    /// How far from its place the fly runs
    static func reach(_ pulse: MarkPulse) -> Double {
        pulse.size * 0.45 + 4
    }

    private var buzz: Double { flight == nil ? pose.buzz : 1 }

    private func oval(_ x: Double, _ y: Double, _ wide: Double, _ tall: Double) -> Path {
        Path(ellipseIn: CGRect(x: x - wide, y: y - tall, width: 2 * wide, height: 2 * tall))
    }

    private func shadow(_ context: GraphicsContext) {
        var soft = context
        // In the air the shadow falls farther off and fainter.
        let lift = flight == nil ? 1.0 : 3.5
        soft.translateBy(x: 0.05 * lift, y: 0.07 * lift)
        soft.addFilter(.blur(radius: 0.05 * lift))
        soft.opacity = flight == nil ? 0.32 : 0.14
        soft.fill(oval(0, 0.2, 0.18, 0.27), with: .color(.black))
        soft.fill(oval(0, -0.14, 0.17, 0.19), with: .color(.black))
        soft.fill(oval(0, -0.36, 0.13, 0.1), with: .color(.black))
    }

    private func leg(_ context: inout GraphicsContext, side: Double, row: Int) {
        // The legs go in two threes: the front and hind of one side with the middle of the other.
        let tripod = (row == 1) == (side > 0) ? 1.0 : -1.0
        let swing = flight == nil ? 0.42 * sin(pose.run * 4 * .pi) * tripod * (pose.run > 0 ? 1 : 0) : 0
        let rub = row == 0 && flight == nil ? pose.rub : 0
        let rubbing = 0.1 * sin(time * 2 * .pi * 8) * rub
        let thigh = [-0.87 - 0.5 * rub, 0.14, 0.9][row] + swing
        let shin = [-1.3 - 0.65 * rub + rubbing, 0.5, 1.45][row] + swing
        // In the air the legs are drawn in under the body.
        let long = flight == nil ? 1.0 : 0.55
        let root = CGPoint(x: side * 0.12, y: [-0.24, -0.14, -0.04][row])
        let knee = CGPoint(x: root.x + side * 0.2 * long * cos(thigh), y: root.y + 0.2 * long * sin(thigh))
        let foot = CGPoint(x: knee.x + side * 0.24 * long * cos(shin), y: knee.y + 0.24 * long * sin(shin))
        var path = Path()
        path.move(to: root)
        path.addLine(to: knee)
        path.addLine(to: foot)
        context.stroke(path, with: .color(Self.dark), style: StrokeStyle(lineWidth: 0.028, lineCap: .round, lineJoin: .round))
    }

    /// At rest the wings lie back over the abdomen. Beating, they are too fast to see: a fan of faint copies.
    private func wings(_ context: inout GraphicsContext, under: Bool) {
        let beating = buzz > 0.05
        guard under == beating else { return }
        for side in [-1.0, 1.0] {
            let copies = beating ? [-0.3, 0, 0.3] : [0]
            for copy in copies {
                let flutter = beating ? 0.22 * sin(time * 190 + side) : 0
                let out = 0.36 + 0.95 * buzz + flutter + copy
                var wing = context
                wing.translateBy(x: side * 0.07, y: -0.12)
                wing.rotate(by: .radians(-side * out))
                let blade = oval(0, 0.33, 0.105, 0.33)
                wing.fill(blade, with: .color(.white.opacity(beating ? 0.1 : 0.3)))
                wing.stroke(blade, with: .color(.white.opacity(beating ? 0.12 : 0.55)), lineWidth: 0.012)
                guard !beating else { continue }
                for vein in [-0.04, 0.03] {
                    var line = Path()
                    line.move(to: CGPoint(x: 0, y: 0.02))
                    line.addQuadCurve(to: CGPoint(x: vein * 1.4, y: 0.6), control: CGPoint(x: vein * 2.4, y: 0.3))
                    wing.stroke(line, with: .color(.white.opacity(0.4)), lineWidth: 0.008)
                }
            }
        }
    }

    private func torso(_ context: inout GraphicsContext) {
        let sheen = { (middle: CGPoint, reach: Double) in
            GraphicsContext.Shading.radialGradient(
                Gradient(colors: [tint.mix(with: .white, by: 0.35).opacity(0.85), tint.opacity(0.45), tint.opacity(0)]),
                center: middle, startRadius: 0, endRadius: reach
            )
        }
        let abdomen = oval(0, 0.2, 0.18, 0.27)
        context.fill(abdomen, with: .color(Self.dark))
        context.fill(abdomen, with: sheen(CGPoint(x: -0.05, y: 0.12), 0.26))
        var banded = context
        banded.clip(to: abdomen)
        for band in [0.12, 0.24, 0.35] {
            var line = Path()
            line.move(to: CGPoint(x: -0.2, y: band))
            line.addQuadCurve(to: CGPoint(x: 0.2, y: band), control: CGPoint(x: 0, y: band + 0.05))
            banded.stroke(line, with: .color(.black.opacity(0.55)), lineWidth: 0.02)
        }
        let thorax = oval(0, -0.14, 0.17, 0.19)
        context.fill(thorax, with: .color(Color(white: 0.2)))
        context.fill(thorax, with: sheen(CGPoint(x: -0.05, y: -0.2), 0.2))
        var striped = context
        striped.clip(to: thorax)
        for stripe in [-0.09, -0.03, 0.03, 0.09] {
            striped.fill(Path(CGRect(x: stripe - 0.011, y: -0.34, width: 0.022, height: 0.4)), with: .color(.black.opacity(0.5)))
        }
        context.fill(oval(0, -0.36, 0.12, 0.09), with: .color(Self.dark))
        for side in [-1.0, 1.0] {
            let eye = oval(side * 0.08, -0.37, 0.062, 0.085)
            context.fill(eye, with: .color(Color(red: 0.5, green: 0.11, blue: 0.08)))
            context.fill(oval(side * 0.095, -0.4, 0.018, 0.026), with: .color(.white.opacity(0.55)))
        }
    }
}
