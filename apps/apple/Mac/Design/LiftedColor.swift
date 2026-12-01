import AppKit
import SwiftUI

extension Color {
    /// This colour made bright enough to read on the timer's dark ground. A calendar may be given a deep colour that
    /// suits a white page; as a rim on black it would be lost.
    var lifted: Color {
        guard let color = NSColor(self).usingColorSpace(.sRGB) else { return self }
        var (hue, saturation, brightness, alpha): (CGFloat, CGFloat, CGFloat, CGFloat) = (0, 0, 0, 0)
        color.getHue(&hue, saturation: &saturation, brightness: &brightness, alpha: &alpha)
        guard brightness < 0.9 else { return self }
        return Color(hue: hue, saturation: min(saturation, 0.8), brightness: 0.95, opacity: alpha)
    }
}
