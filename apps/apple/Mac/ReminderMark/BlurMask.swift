import AppKit

/// The shape a patch of blur is cut to
enum BlurMask: Hashable {
    case disc
    /// Fades out from the middle on a bell curve: a patch with no edge to find
    case bell
    case card(radius: CGFloat)

    /// How far from the middle, 0…1, the bell has fallen to about a third
    static let spread = 0.42

    /// How much of the bell is left `part`, 0…1, of the way out; nothing at the rim
    static func bell(at part: Double) -> Double {
        part >= 1 ? 0 : exp(-pow(part / spread, 2))
    }

    @MainActor private static var drawn: [BlurMask: NSImage] = [:]

    @MainActor var image: NSImage {
        if let image = Self.drawn[self] { return image }
        let image = draw()
        Self.drawn[self] = image
        return image
    }

    private func draw() -> NSImage {
        switch self {
        case .disc:
            let image = NSImage(size: NSSize(width: 128, height: 128), flipped: false) { bounds in
                NSColor.black.setFill()
                NSBezierPath(ovalIn: bounds).fill()
                return true
            }
            image.resizingMode = .stretch
            return image
        case .bell:
            let image = NSImage(size: NSSize(width: 256, height: 256), flipped: false) { bounds in
                let steps = 32
                let colors = (0...steps).map { NSColor.black.withAlphaComponent(Self.bell(at: Double($0) / Double(steps))) }
                var places = (0...steps).map { CGFloat($0) / CGFloat(steps) }
                let middle = NSPoint(x: bounds.midX, y: bounds.midY)
                NSGradient(colors: colors, atLocations: &places, colorSpace: .sRGB)?
                    .draw(fromCenter: middle, radius: 0, toCenter: middle, radius: bounds.width / 2, options: [])
                return true
            }
            image.resizingMode = .stretch
            return image
        case .card(let radius):
            let side = radius * 2 + 1
            let image = NSImage(size: NSSize(width: side, height: side), flipped: false) { bounds in
                NSColor.black.setFill()
                NSBezierPath(roundedRect: bounds, xRadius: radius, yRadius: radius).fill()
                return true
            }
            image.capInsets = NSEdgeInsets(top: radius, left: radius, bottom: radius, right: radius)
            image.resizingMode = .stretch
            return image
        }
    }
}
