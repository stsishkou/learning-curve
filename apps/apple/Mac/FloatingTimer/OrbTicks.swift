import SwiftUI

/// Sixty marks around the ring, a longer one every five: they come up as the pointer does, like a watch face lit.
struct OrbTicks: View {
    var color: Color

    var body: some View {
        Canvas { context, size in
            let center = CGPoint(x: size.width / 2, y: size.height / 2)
            let radius = min(size.width, size.height) / 2
            for mark in 0..<60 {
                let long = mark % 5 == 0
                let angle = Double(mark) / 60 * 2 * .pi
                let from = radius - (long ? 7 : 4)
                var path = Path()
                path.move(to: CGPoint(x: center.x + cos(angle) * from, y: center.y + sin(angle) * from))
                path.addLine(to: CGPoint(x: center.x + cos(angle) * radius, y: center.y + sin(angle) * radius))
                context.stroke(path, with: .color(color.opacity(long ? 0.9 : 0.45)), lineWidth: long ? 1.5 : 1)
            }
        }
        .accessibilityHidden(true)
    }
}
