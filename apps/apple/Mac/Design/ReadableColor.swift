import AppKit
import SwiftUI

extension Color {
    /// A calendar's colour as it reads on the ground of `scheme`: a deep one is brightened in the dark.
    func shown(in scheme: ColorScheme) -> Color { scheme == .dark ? lifted : self }

    /// Black or white, whichever reads better written on this colour
    var ink: Color {
        guard let color = NSColor(self).usingColorSpace(.sRGB) else { return .white }
        func linear(_ part: CGFloat) -> Double {
            part <= 0.04045 ? Double(part) / 12.92 : pow((Double(part) + 0.055) / 1.055, 2.4)
        }
        let light = 0.2126 * linear(color.redComponent) + 0.7152 * linear(color.greenComponent)
            + 0.0722 * linear(color.blueComponent)
        // Where black and white contrast alike with a colour
        return light > 0.179 ? .black : .white
    }
}
