import SwiftUI

/// The glass of an hourglass: two bulbs that narrow to a neck in the middle
public struct HourglassShape: Shape {
    public init() {}

    public func path(in rect: CGRect) -> Path {
        let neck = rect.width * 0.07
        let belly = rect.height * 0.3
        let throat = rect.height * 0.12
        var path = Path()
        path.move(to: CGPoint(x: rect.minX, y: rect.minY))
        path.addLine(to: CGPoint(x: rect.maxX, y: rect.minY))
        path.addCurve(
            to: CGPoint(x: rect.midX + neck, y: rect.midY),
            control1: CGPoint(x: rect.maxX, y: rect.minY + belly),
            control2: CGPoint(x: rect.midX + neck, y: rect.midY - throat)
        )
        path.addCurve(
            to: CGPoint(x: rect.maxX, y: rect.maxY),
            control1: CGPoint(x: rect.midX + neck, y: rect.midY + throat),
            control2: CGPoint(x: rect.maxX, y: rect.maxY - belly)
        )
        path.addLine(to: CGPoint(x: rect.minX, y: rect.maxY))
        path.addCurve(
            to: CGPoint(x: rect.midX - neck, y: rect.midY),
            control1: CGPoint(x: rect.minX, y: rect.maxY - belly),
            control2: CGPoint(x: rect.midX - neck, y: rect.midY + throat)
        )
        path.addCurve(
            to: CGPoint(x: rect.minX, y: rect.minY),
            control1: CGPoint(x: rect.midX - neck, y: rect.midY - throat),
            control2: CGPoint(x: rect.minX, y: rect.minY + belly)
        )
        path.closeSubpath()
        return path
    }
}
