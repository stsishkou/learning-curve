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

    var id: String { rawValue }

    var name: LocalizedStringKey {
        switch self {
        case .bead: "Glass bead"
        case .sonar: "Sonar"
        case .smudge: "Smudge"
        case .sparkler: "Sparkler"
        case .peeper: "Peeper"
        case .fly: "Fly"
        }
    }
}
