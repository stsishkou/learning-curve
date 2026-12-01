import SwiftUI

/// An hourglass: the sand of the block runs from the upper bulb into the lower one.
struct HourglassFace: View {
    var reading: Reading
    var still: Bool
    var compact: Bool
    var tint: Color

    var body: some View {
        let style = FaceStyle(reading, compact: compact, tint: tint)
        let run = FaceMath.shown(fraction: reading.fraction, length: reading.length, still: still)
        let sand = FaceMath.sand(fraction: run)
        Canvas { context, size in
            let line = compact ? 1.4 : max(2, size.width * 0.03)
            // A glass is taller than wide; the menu bar gives it a square.
            let width = min(size.width, size.height * 0.72)
            let rect = CGRect(x: (size.width - width) / 2, y: 0, width: width, height: size.height)
                .insetBy(dx: line / 2, dy: line / 2)
            let glass = HourglassShape().path(in: rect)
            let bulb = rect.height / 2
            var inside = context
            inside.clip(to: glass)
            let grain = GraphicsContext.Shading.color(style.ink)
            let upper = bulb * sand.top
            inside.fill(Path(CGRect(x: rect.minX, y: rect.midY - upper, width: rect.width, height: upper)), with: grain)
            let lower = bulb * sand.bottom
            inside.fill(Path(CGRect(x: rect.minX, y: rect.maxY - lower, width: rect.width, height: lower)), with: grain)
            if !compact, run > 0, run < 1 {
                // The pile is a mound, not a level.
                let mound = rect.height * 0.07
                inside.fill(
                    Path(ellipseIn: CGRect(x: rect.minX, y: rect.maxY - lower - mound / 2, width: rect.width, height: mound)),
                    with: grain
                )
                if reading.running {
                    let stream = max(1, rect.width * 0.025)
                    inside.fill(
                        Path(CGRect(x: rect.midX - stream / 2, y: rect.midY, width: stream, height: bulb)), with: grain
                    )
                }
            }
            context.stroke(glass, with: .color(style.ink), style: StrokeStyle(lineWidth: line, lineJoin: .round))
        }
    }
}
