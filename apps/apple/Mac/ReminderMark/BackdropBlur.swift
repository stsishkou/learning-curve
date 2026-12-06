import AppKit
import SwiftUI

/// The system's blur of whatever lies behind the window, cut to a shape. SwiftUI's materials blur what is in the
/// window, and this window is clear.
struct BackdropBlur: NSViewRepresentable {
    var mask: BlurMask
    var material: NSVisualEffectView.Material = .fullScreenUI

    func makeNSView(context: Context) -> NSVisualEffectView {
        let view = NSVisualEffectView()
        view.blendingMode = .behindWindow
        // The panel never becomes the active window, and an inactive material is a flat grey.
        view.state = .active
        view.material = material
        view.maskImage = mask.image
        return view
    }

    func updateNSView(_ view: NSVisualEffectView, context: Context) {
        if view.material != material { view.material = material }
        if view.maskImage !== mask.image { view.maskImage = mask.image }
    }
}
