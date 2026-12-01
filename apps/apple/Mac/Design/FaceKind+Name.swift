import FocusKit
import SwiftUI

extension FaceKind {
    var name: LocalizedStringKey {
        switch self {
        case .ring: "Ring"
        case .grid: "Grid"
        case .digits: "Digits"
        }
    }
}
