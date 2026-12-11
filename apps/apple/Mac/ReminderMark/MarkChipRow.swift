import SwiftUI

/// The short card's controls in one row: each as wide as its words need, and the room left over shared out evenly,
/// so the row fills the card and no control is narrower than its words
struct MarkChipRow: Layout {
    var spacing: CGFloat

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let needs = needs(subviews)
        let height = subviews.map { $0.sizeThatFits(.unspecified).height }.max() ?? 0
        let offered = proposal.width.flatMap { $0.isFinite ? $0 : nil } ?? 0
        return CGSize(width: max(needs.reduce(0, +) + gaps(subviews), offered), height: height)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        let needs = needs(subviews)
        let spare = max(0, bounds.width - needs.reduce(0, +) - gaps(subviews)) / CGFloat(max(1, subviews.count))
        var x = bounds.minX
        for (subview, need) in zip(subviews, needs) {
            subview.place(
                at: CGPoint(x: x, y: bounds.midY), anchor: .leading,
                proposal: ProposedViewSize(width: need + spare, height: bounds.height)
            )
            x += need + spare + spacing
        }
    }

    private func needs(_ subviews: Subviews) -> [CGFloat] {
        subviews.map { $0.sizeThatFits(.unspecified).width }
    }

    private func gaps(_ subviews: Subviews) -> CGFloat {
        spacing * CGFloat(max(0, subviews.count - 1))
    }
}
