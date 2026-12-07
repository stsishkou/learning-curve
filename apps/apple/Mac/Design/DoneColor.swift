import AppKit
import SwiftUI

extension Color {
    /// What is done. The system's green suits a dark ground, but as a word or a small mark on a light one it reads at
    /// 2:1; the light side is a deeper green that reads at 5:1.
    static let done = Color(
        nsColor: NSColor(name: "done") { appearance in
            appearance.bestMatch(from: [.aqua, .darkAqua]) == .darkAqua
                ? .systemGreen
                : NSColor(srgbRed: 0.05, green: 0.42, blue: 0.16, alpha: 1)
        }
    )
}
