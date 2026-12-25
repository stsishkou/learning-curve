import SwiftUI

/// A candle that burns down as the block runs. Its flame is lit and alive while the stopwatch runs and out while
/// it stands, so the face says which without a word.
struct CandleFace: View {
    var reading: Reading
    var still: Bool
    var compact: Bool
    var tint: Color
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        let left = 1 - FaceMath.shown(fraction: reading.fraction, length: reading.length, still: still)
        let lit = reading.running && left > 0
        let calm = still || compact || reduceMotion || !lit
        TimelineView(.animation(minimumInterval: 1.0 / 30, paused: calm)) { moment in
            candle(left: left, lit: lit, at: calm ? nil : moment.date.timeIntervalSinceReferenceDate)
        }
    }

    /// `time` is nil for a flame that stands still
    private func candle(left: Double, lit: Bool, at time: Double?) -> some View {
        let style = FaceStyle(reading, compact: compact, tint: tint)
        return Canvas { context, size in
            let wide = min(size.width * 0.34, size.height * 0.3)
            let floor = size.height - (compact ? 1 : 3)
            // The flame needs the top quarter of the picture whatever is left of the candle.
            let tall = (size.height * 0.7 - 2) * left
            let wax = CGRect(x: (size.width - wide) / 2, y: floor - max(tall, wide * 0.18), width: wide, height: max(tall, wide * 0.18))
            let dish = Path(roundedRect: CGRect(x: wax.minX - wide * 0.45, y: floor - 1.5, width: wide * 1.9, height: compact ? 2 : 3), cornerRadius: 1.5)
            context.fill(dish, with: .color(style.ink.opacity(compact ? 1 : 0.6)))
            let body = Path(roundedRect: wax, cornerRadius: wide * 0.16)
            context.fill(body, with: .color(style.ink.opacity(compact ? 1 : 0.85)))
            if !compact {
                // Light from the flame on one side of the wax, and wax that ran down the other.
                context.fill(
                    Path(roundedRect: wax.insetBy(dx: wide * 0.12, dy: 0).offsetBy(dx: -wide * 0.2, dy: 0), cornerRadius: wide * 0.1),
                    with: .color(.white.opacity(0.18))
                )
                if tall > wide {
                    let drip = CGRect(x: wax.maxX - wide * 0.3, y: wax.minY, width: wide * 0.22, height: min(tall * 0.4, wide * 0.9))
                    context.fill(Path(roundedRect: drip, cornerRadius: wide * 0.11), with: .color(.white.opacity(0.16)))
                }
            }
            guard left > 0 else { return }
            let wick = CGPoint(x: wax.midX, y: wax.minY)
            var thread = Path()
            thread.move(to: wick)
            thread.addLine(to: CGPoint(x: wick.x, y: wick.y - wide * 0.22))
            context.stroke(thread, with: .color(compact ? style.ink : Color(white: 0.75)), lineWidth: max(1, wide * 0.07))
            guard lit else { return }
            let moment = time ?? 0
            let sway = time == nil ? 0 : wide * 0.1 * (sin(moment * 7) + 0.5 * sin(moment * 13.3))
            let high = wide * 1.25 * (time == nil ? 1 : 1 + 0.09 * sin(moment * 9.1) + 0.05 * sin(moment * 23))
            let foot = CGPoint(x: wick.x, y: wick.y - wide * 0.12)
            if !compact {
                let glow = wide * 1.9
                context.fill(
                    Path(ellipseIn: CGRect(x: foot.x - glow, y: foot.y - high * 0.5 - glow, width: 2 * glow, height: 2 * glow)),
                    with: .radialGradient(
                        Gradient(colors: [style.ink.opacity(0.4), style.ink.opacity(0)]),
                        center: CGPoint(x: foot.x, y: foot.y - high * 0.5), startRadius: 0, endRadius: glow
                    )
                )
            }
            context.fill(flame(foot: foot, wide: wide * 0.62, high: high, sway: sway), with: .color(style.ink))
            if !compact {
                context.fill(
                    flame(foot: foot, wide: wide * 0.3, high: high * 0.55, sway: sway * 0.5), with: .color(.white.opacity(0.9))
                )
            }
        }
    }

    /// A drop standing on its round end, its tip leaning by `sway`
    private func flame(foot: CGPoint, wide: Double, high: Double, sway: Double) -> Path {
        let tip = CGPoint(x: foot.x + sway, y: foot.y - high)
        var path = Path()
        path.move(to: tip)
        path.addCurve(
            to: CGPoint(x: foot.x, y: foot.y),
            control1: CGPoint(x: tip.x + wide * 0.2, y: foot.y - high * 0.55), control2: CGPoint(x: foot.x + wide, y: foot.y)
        )
        path.addCurve(
            to: tip,
            control1: CGPoint(x: foot.x - wide, y: foot.y), control2: CGPoint(x: tip.x - wide * 0.2, y: foot.y - high * 0.55)
        )
        return path
    }
}
