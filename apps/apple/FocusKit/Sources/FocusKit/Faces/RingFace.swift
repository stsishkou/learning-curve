import SwiftUI

/// A ring that empties as the block runs, like the page's.
struct RingFace: View {
    var reading: Reading
    var still: Bool
    var compact: Bool
    var tint: Color

    var body: some View {
        let style = FaceStyle(reading, compact: compact, tint: tint)
        let left = 1 - FaceMath.shown(fraction: reading.fraction, length: reading.length, still: still)
        Canvas { context, size in
            let width = min(size.width, size.height)
            let line = compact ? width * 0.19 : width * 0.085
            let radius = (width - line) / 2
            let center = CGPoint(x: size.width / 2, y: size.height / 2)
            let circle = Path { path in
                path.addArc(center: center, radius: radius, startAngle: .zero, endAngle: .degrees(360), clockwise: false)
            }
            context.stroke(circle, with: .color(style.track), lineWidth: line)
            guard left > 0 else { return }
            let arc = Path { path in
                path.addArc(
                    center: center,
                    radius: radius,
                    startAngle: .degrees(-90),
                    endAngle: .radians(FaceMath.sweep(left) - .pi / 2),
                    clockwise: false
                )
            }
            context.stroke(arc, with: .color(style.ink), style: StrokeStyle(lineWidth: line, lineCap: .round))
        }
    }
}
