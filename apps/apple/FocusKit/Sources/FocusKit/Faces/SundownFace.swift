import SwiftUI

/// A day in one block: the sun comes up on the left as it starts, stands highest at its half and goes down on the
/// right as it ends. Where the sun is on its arc is how much of the block has run. It has rays while the
/// stopwatch runs and none while it stands.
struct SundownFace: View {
    var reading: Reading
    var still: Bool
    var compact: Bool
    var tint: Color
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        let run = FaceMath.shown(fraction: reading.fraction, length: reading.length, still: still)
        let shines = reading.running && run < 1
        let calm = still || compact || reduceMotion || !shines
        TimelineView(.animation(minimumInterval: 1.0 / 20, paused: calm)) { moment in
            sky(run: run, shines: shines, at: calm ? nil : moment.date.timeIntervalSinceReferenceDate)
        }
    }

    /// `time` is nil for rays that stand still
    private func sky(run: Double, shines: Bool, at time: Double?) -> some View {
        let style = FaceStyle(reading, compact: compact, tint: tint)
        return Canvas { context, size in
            let disc = min(size.width, size.height) * (compact ? 0.16 : 0.13)
            let ground = size.height - (compact ? 1.5 : disc * 1.6)
            let reach = CGSize(width: size.width / 2 - disc - 1, height: ground - disc * 2.2 - 1)
            let sun = FaceMath.sun(fraction: run)
            let at = CGPoint(x: size.width / 2 + (2 * sun.across - 1) * reach.width, y: ground - sun.height * reach.height)
            let low = 1 - sun.height

            var above = context
            above.clip(to: Path(CGRect(x: 0, y: 0, width: size.width, height: ground)))
            if !compact {
                // The lower the sun, the more of the sky along the ground it colours.
                let glow = size.width * 0.6
                above.fill(
                    Path(ellipseIn: CGRect(x: at.x - glow, y: ground - glow * 0.5, width: 2 * glow, height: glow)),
                    with: .radialGradient(
                        Gradient(colors: [style.ink.opacity(0.1 + 0.4 * low), style.ink.opacity(0)]),
                        center: CGPoint(x: at.x, y: ground), startRadius: 0, endRadius: glow
                    )
                )
            }
            above.stroke(
                arc(from: 0, to: 1, ground: ground, reach: reach, width: size.width), with: .color(style.track),
                style: StrokeStyle(lineWidth: compact ? 1 : 1.5, lineCap: .round, dash: compact ? [] : [1.5, 4])
            )
            if !compact {
                above.stroke(
                    arc(from: 0, to: run, ground: ground, reach: reach, width: size.width),
                    with: .color(style.ink.opacity(0.55)), style: StrokeStyle(lineWidth: 1.5, lineCap: .round)
                )
            }
            if run < 1 {
                if shines, !compact { rays(&above, at: at, disc: disc, ink: style.ink, time: time) }
                let body = Path(ellipseIn: CGRect(x: at.x - disc, y: at.y - disc, width: 2 * disc, height: 2 * disc))
                if !compact {
                    var lit = above
                    lit.addFilter(.shadow(color: style.ink.opacity(shines ? 0.9 : 0.3), radius: disc * 0.9))
                    lit.fill(body, with: .color(style.ink))
                    above.fill(
                        body,
                        with: .radialGradient(
                            Gradient(colors: [.white.opacity(0.85), .white.opacity(0)]),
                            center: CGPoint(x: at.x - disc * 0.25, y: at.y - disc * 0.3), startRadius: 0, endRadius: disc
                        )
                    )
                } else {
                    above.fill(body, with: .color(style.ink))
                }
            }

            var line = Path()
            line.move(to: CGPoint(x: 1, y: ground))
            line.addLine(to: CGPoint(x: size.width - 1, y: ground))
            context.stroke(
                line, with: .color(style.ink.opacity(compact ? 1 : 0.75)),
                style: StrokeStyle(lineWidth: compact ? 1.5 : 2, lineCap: .round)
            )
            guard !compact, run < 1 else { return }
            // The sun's light on the water under it: shorter lines the farther down.
            for row in 0..<3 {
                let wide = disc * (1.5 - 0.42 * Double(row)) * (0.6 + 0.4 * low)
                let y = ground + disc * (0.45 + 0.42 * Double(row))
                var glint = Path()
                glint.move(to: CGPoint(x: at.x - wide, y: y))
                glint.addLine(to: CGPoint(x: at.x + wide, y: y))
                context.stroke(
                    glint, with: .color(style.ink.opacity(0.5 - 0.13 * Double(row))),
                    style: StrokeStyle(lineWidth: 1.2, lineCap: .round)
                )
            }
        }
    }

    /// The sun's way from one share of the block to another
    private func arc(from start: Double, to end: Double, ground: Double, reach: CGSize, width: Double) -> Path {
        var path = Path()
        for step in 0...40 {
            let sun = FaceMath.sun(fraction: start + (end - start) * Double(step) / 40)
            let point = CGPoint(x: width / 2 + (2 * sun.across - 1) * reach.width, y: ground - sun.height * reach.height)
            if step == 0 { path.move(to: point) } else { path.addLine(to: point) }
        }
        return path
    }

    private func rays(_ context: inout GraphicsContext, at: CGPoint, disc: Double, ink: Color, time: Double?) {
        let turn = (time ?? 0) * 0.35
        for ray in 0..<8 {
            let angle = turn + Double(ray) * .pi / 4
            // Every other ray is longer, and they trade lengths as they breathe.
            let breath = time.map { 0.5 + 0.5 * sin($0 * 2.2 + Double(ray % 2) * .pi) } ?? 0.5
            let far = disc * (1.75 + 0.5 * breath)
            var path = Path()
            path.move(to: CGPoint(x: at.x + cos(angle) * disc * 1.45, y: at.y + sin(angle) * disc * 1.45))
            path.addLine(to: CGPoint(x: at.x + cos(angle) * far, y: at.y + sin(angle) * far))
            context.stroke(path, with: .color(ink.opacity(0.85)), style: StrokeStyle(lineWidth: max(1, disc * 0.24), lineCap: .round))
        }
    }
}
