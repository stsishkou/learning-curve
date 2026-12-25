import FocusKit
import SwiftUI

/// A fly, drawn from above as a fly is seen on a screen, with its shadow under it. A house fly wears the
/// reminder's colour as a bottle fly wears its green, as the sheen of its back; a fruit fly, on the tip of its tail.
struct FlyBody: View {
    var kind: FlyKind
    var pulse: MarkPulse
    var tint: Color
    var pose: FlyPose
    /// Seconds on a clock that never wraps, for what is too fast to script: a rub, a wingbeat
    var time: Double
    /// The way it flies, in radians as `FlyPose.heading`, while a hop carries it; nil while it sits
    var flight: Double?
    var crawl: MarkCrawl?

    private static let amber = Color(red: 0.74, green: 0.52, blue: 0.24)

    var body: some View {
        let length = kind.length(size: pulse.size)
        let reach = kind.reach(size: pulse.size)
        Canvas { context, canvas in
            var context = context
            context.translateBy(x: canvas.width / 2, y: canvas.height / 2)
            // A fly does not fly a clean line: it weaves about the way it is going.
            let weave = time * 2 * .pi * 5.5
            if let flight {
                let aside = 0.2 * length * sin(weave)
                context.translateBy(x: -sin(flight) * aside, y: cos(flight) * aside)
            } else if crawl == nil {
                context.translateBy(x: pose.offset.width * reach, y: pose.offset.height * reach)
            }
            context.opacity = min(1, pulse.density + 0.4)
            let heading = flight.map { $0 + 0.28 * cos(weave) } ?? crawl?.heading ?? pose.heading
            // The fly is drawn head up; it faces right at a heading of nothing.
            context.rotate(by: .radians(heading + .pi / 2))
            context.scaleBy(x: length, y: length)
            shadow(context)
            let step = step(heading: heading, length: length, reach: reach)
            let line = max(kind == .house ? 0.028 : 0.024, 0.42 / length)
            for side in [-1.0, 1.0] {
                for row in 0..<3 { leg(&context, side: side, row: row, step: step, line: line) }
            }
            wings(&context, under: true)
            torso(&context)
            wings(&context, under: false)
        }
        .frame(width: (reach + length) * 2, height: (reach + length) * 2)
    }

    private var buzz: Double { flight == nil ? (crawl == nil ? pose.buzz : 0) : 1 }
    private var dark: Color { kind == .house ? Color(white: 0.12) : Color(red: 0.3, green: 0.2, blue: 0.1) }

    /// How far forward of its rest a leg is swung. The legs keep step with the ground covered, and shuffle as
    /// the fly turns.
    private func step(heading: Double, length: Double, reach: Double) -> Double {
        guard flight == nil else { return 0 }
        let pace = length * 0.55
        let shuffle = 0.16 * sin(heading * 7)
        if let crawl { return 0.42 * sin(crawl.walked / pace * 2 * .pi) + shuffle }
        return (pose.run > 0 ? 0.42 * sin(pose.walked * reach / pace * 2 * .pi) : 0) + shuffle
    }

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

    private func leg(_ context: inout GraphicsContext, side: Double, row: Int, step: Double, line: Double) {
        // The legs go in two threes: the front and hind of one side with the middle of the other.
        let tripod = (row == 1) == (side > 0) ? 1.0 : -1.0
        let swing = step * tripod
        let grooming = flight == nil && crawl == nil
        let rub = row == 0 && grooming ? pose.rub : 0
        let preen = row == 2 && grooming ? pose.preen : 0
        let rubbing = 0.1 * sin(time * 2 * .pi * 8 + side) * (rub + preen)
        // Rubbed, a pair of legs is brought together on the fly's middle line: ahead of its head or behind its tail.
        let thigh = [-0.87 - 0.5 * rub, 0.14, 0.9 + 0.38 * preen][row] + swing
        let shin = [-1.3 - 0.65 * rub + rubbing, 0.5, 1.45 + 0.5 * preen + rubbing][row] + swing
        // In the air the legs are drawn in under the body.
        let long = flight == nil ? 1.0 : 0.55
        let root = CGPoint(x: side * 0.12, y: [-0.24, -0.14, -0.04][row])
        let knee = CGPoint(x: root.x + side * 0.2 * long * cos(thigh), y: root.y + 0.2 * long * sin(thigh))
        let foot = CGPoint(x: knee.x + side * 0.24 * long * cos(shin), y: knee.y + 0.24 * long * sin(shin))
        var path = Path()
        path.move(to: root)
        path.addLine(to: knee)
        path.addLine(to: foot)
        context.stroke(path, with: .color(dark), style: StrokeStyle(lineWidth: line, lineCap: .round, lineJoin: .round))
    }

    /// At rest the wings lie back over the abdomen. Beating, they are too fast to see: a fan of faint copies.
    private func wings(_ context: inout GraphicsContext, under: Bool) {
        let beating = buzz > 0.05
        guard under == beating else { return }
        // A fruit fly's wings are longer than it is.
        let blade = kind == .house ? oval(0, 0.33, 0.105, 0.33) : oval(0, 0.4, 0.13, 0.4)
        let folded = kind == .house ? 0.36 : 0.2
        for side in [-1.0, 1.0] {
            let copies = beating ? [-0.3, 0, 0.3] : [0]
            for copy in copies {
                let flutter = beating ? 0.22 * sin(time * 190 + side) : 0
                let out = folded + 0.95 * buzz + flutter + copy
                var wing = context
                wing.translateBy(x: side * 0.07, y: -0.12)
                wing.rotate(by: .radians(-side * out))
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
        switch kind {
        case .house: house(&context)
        case .fruit: fruit(&context)
        }
    }

    private func sheen(_ middle: CGPoint, _ reach: Double) -> GraphicsContext.Shading {
        .radialGradient(
            Gradient(colors: [tint.mix(with: .white, by: 0.35).opacity(0.85), tint.opacity(0.45), tint.opacity(0)]),
            center: middle, startRadius: 0, endRadius: reach
        )
    }

    private func bands(_ context: GraphicsContext, on abdomen: Path, at rows: [Double], ink: Double) {
        var banded = context
        banded.clip(to: abdomen)
        for band in rows {
            var line = Path()
            line.move(to: CGPoint(x: -0.2, y: band))
            line.addQuadCurve(to: CGPoint(x: 0.2, y: band), control: CGPoint(x: 0, y: band + 0.05))
            banded.stroke(line, with: .color(.black.opacity(ink)), lineWidth: 0.02)
        }
    }

    private func eyes(_ context: inout GraphicsContext, apart: Double, wide: Double, colour: Color) {
        for side in [-1.0, 1.0] {
            context.fill(oval(side * apart, -0.37, wide, 0.085), with: .color(colour))
            context.fill(oval(side * (apart + 0.015), -0.4, 0.018, 0.026), with: .color(.white.opacity(0.55)))
        }
    }

    private func house(_ context: inout GraphicsContext) {
        let abdomen = oval(0, 0.2, 0.18, 0.27)
        context.fill(abdomen, with: .color(dark))
        context.fill(abdomen, with: sheen(CGPoint(x: -0.05, y: 0.12), 0.26))
        bands(context, on: abdomen, at: [0.12, 0.24, 0.35], ink: 0.55)
        let thorax = oval(0, -0.14, 0.17, 0.19)
        context.fill(thorax, with: .color(Color(white: 0.2)))
        context.fill(thorax, with: sheen(CGPoint(x: -0.05, y: -0.2), 0.2))
        var striped = context
        striped.clip(to: thorax)
        for stripe in [-0.09, -0.03, 0.03, 0.09] {
            striped.fill(Path(CGRect(x: stripe - 0.011, y: -0.34, width: 0.022, height: 0.4)), with: .color(.black.opacity(0.5)))
        }
        context.fill(oval(0, -0.36, 0.12, 0.09), with: .color(dark))
        eyes(&context, apart: 0.08, wide: 0.062, colour: Color(red: 0.5, green: 0.11, blue: 0.08))
    }

    /// Amber, with a banded abdomen that darkens to its tip and the bright red eyes it is known by
    private func fruit(_ context: inout GraphicsContext) {
        let abdomen = oval(0, 0.2, 0.17, 0.25)
        context.fill(abdomen, with: .color(Self.amber))
        context.fill(abdomen, with: sheen(CGPoint(x: 0, y: 0.4), 0.24))
        bands(context, on: abdomen, at: [0.1, 0.2, 0.3], ink: 0.45)
        let thorax = oval(0, -0.14, 0.16, 0.18)
        context.fill(thorax, with: .color(Self.amber.mix(with: .white, by: 0.12)))
        context.fill(
            thorax,
            with: .radialGradient(
                Gradient(colors: [.white.opacity(0.35), .white.opacity(0)]),
                center: CGPoint(x: -0.05, y: -0.2), startRadius: 0, endRadius: 0.16
            )
        )
        context.fill(oval(0, -0.35, 0.12, 0.09), with: .color(Self.amber))
        eyes(&context, apart: 0.085, wide: 0.07, colour: Color(red: 0.88, green: 0.13, blue: 0.1))
    }
}
