import SwiftUI

/// One square a minute of the block, lit as the minutes pass. The minute being run fills from the bottom, so the
/// face is never quite at rest.
struct GridFace: View {
    var reading: Reading
    var still: Bool
    var compact: Bool
    var tint: Color

    var body: some View {
        let style = FaceStyle(reading, compact: compact, tint: tint)
        // The menu bar has room for a few squares only: each then stands for a share of the block.
        let count = compact ? 9 : max(1, Int((reading.length / 60_000).rounded()))
        let grid = FaceMath.cells(minutes: count)
        let lit = FaceMath.lit(fraction: reading.fraction, of: count)
        let part = compact || still ? 0 : reading.fraction * Double(count) - Double(lit)
        Canvas { context, size in
            let gap = compact ? 1 : Metrics.gridGap
            let side = min(
                (size.width - gap * CGFloat(grid.columns - 1)) / CGFloat(grid.columns),
                (size.height - gap * CGFloat(grid.rows - 1)) / CGFloat(grid.rows)
            )
            guard side > 0 else { return }
            let width = side * CGFloat(grid.columns) + gap * CGFloat(grid.columns - 1)
            let height = side * CGFloat(grid.rows) + gap * CGFloat(grid.rows - 1)
            let origin = CGPoint(x: (size.width - width) / 2, y: (size.height - height) / 2)
            for index in 0..<count {
                let cell = CGRect(
                    x: origin.x + CGFloat(index % grid.columns) * (side + gap),
                    y: origin.y + CGFloat(index / grid.columns) * (side + gap),
                    width: side,
                    height: side
                )
                let shape = Path(roundedRect: cell, cornerRadius: side * 0.2)
                context.fill(shape, with: .color(index < lit ? style.ink : style.track))
                guard index == lit, part > 0 else { continue }
                var minute = context
                minute.clip(to: shape)
                let level = cell.height * part
                minute.fill(
                    Path(CGRect(x: cell.minX, y: cell.maxY - level, width: cell.width, height: level)),
                    with: .color(style.ink)
                )
            }
        }
    }
}
