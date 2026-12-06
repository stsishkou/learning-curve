import FocusKit
import SwiftUI

/// What the reminder mark looks like
enum MarkLook: String, CaseIterable, Identifiable {
    /// A drop of frosted glass with a faint rim
    case bead
    /// A small solid dot that sends out rings
    case sonar
    /// Blur and colour with no edge
    case smudge
    /// Everything at once: a core, orbits, a turning rim and a burst of sparks on every beat
    case sparkler
    /// An eye that looks around, and at the pointer the more the less time is left
    case peeper
    /// A fly that sits, runs a little and rubs its legs, and flies where a hop takes it
    case fly
    /// The same, less than half the size and far less busy: a mark that is not to take much of the eye
    case fruitFly
    /// The screen's glass cracked at the mark's place, the crack running farther the less time is left
    case crack

    var id: String { rawValue }

    var name: LocalizedStringKey {
        switch self {
        case .bead: "Glass bead"
        case .sonar: "Sonar"
        case .smudge: "Smudge"
        case .sparkler: "Sparkler"
        case .peeper: "Peeper"
        case .fly: "Fly"
        case .fruitFly: "Fruit fly"
        case .crack: "Cracked glass"
        }
    }

    /// The look is a mark on the screen itself, which no hop and no wander can carry: a crack that walked would be
    /// no crack.
    var stays: Bool { self == .crack }

    /// The fly this look is; nil for a look that is none
    var fly: FlyKind? {
        switch self {
        case .fly: .house
        case .fruitFly: .fruit
        case .bead, .sonar, .smudge, .sparkler, .peeper, .crack: nil
        }
    }
}
