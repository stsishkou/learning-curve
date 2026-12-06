import FocusKit
import SwiftUI

extension FaceKind {
    var name: LocalizedStringKey {
        switch self {
        case .ring: "Ring"
        case .grid: "Grid"
        case .hourglass: "Hourglass"
        case .digits: "Digits"
        case .tide: "Tide"
        case .candle: "Candle"
        case .sundown: "Sundown"
        case .fuse: "Fuse"
        }
    }
}
