import CoreGraphics

/// Where the mark's card opens. Its head, a strip across its top, lies over the mark: the pointer that opened the
/// card is on it from the start, and stays on the same spot of it whatever the card shows, its fuller view too. The
/// rest hangs below the head, or above it where the screen has more room above and not enough below. Sideways the
/// card is moved just enough to stay on the screen. Points count up from the screen's bottom.
public struct CardPlace: Equatable, Sendable {
    /// How far the card's middle is moved sideways from the mark's
    public var shift: CGFloat
    /// The rest of the card is above its head
    public var opensUp: Bool

    /// The least a card keeps from the screen's edges
    public static let inset: CGFloat = 8

    public init(shift: CGFloat = 0, opensUp: Bool = false) {
        self.shift = shift
        self.opensUp = opensUp
    }

    /// The place of a card of `size` with a head `head` high, over a mark at `mark` in `area`
    public static func of(_ size: CGSize, head: CGFloat, mark: CGPoint, in area: CGRect) -> CardPlace {
        let reach = size.width / 2 + inset
        let shift = area.width > 2 * reach ? min(max(mark.x, area.minX + reach), area.maxX - reach) - mark.x : 0
        let below = mark.y - head / 2 - area.minY - inset
        let above = area.maxY - inset - (mark.y + head / 2)
        return CardPlace(shift: shift, opensUp: size.height - head > below && above > below)
    }

    /// Where a card of `size` with a head `head` high lies at this place over a mark at `mark`
    public func frame(_ size: CGSize, head: CGFloat, mark: CGPoint) -> CGRect {
        CGRect(
            x: mark.x + shift - size.width / 2, y: opensUp ? mark.y - head / 2 : mark.y + head / 2 - size.height,
            width: size.width, height: size.height
        )
    }

    /// The size of a window with the mark in its middle that holds a card of up to `size` wherever it opens, for a
    /// mark kept `margin` from the screen's sides
    public static func room(for size: CGSize, head: CGFloat, margin: CGFloat) -> CGSize {
        CGSize(width: 2 * (size.width - margin + inset), height: 2 * (size.height - head / 2))
    }
}
