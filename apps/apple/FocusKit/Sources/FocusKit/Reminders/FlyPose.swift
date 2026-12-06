import CoreGraphics
import Foundation

/// What the fly is doing at one moment. A fly sits, then runs a short way and sits again; sitting, it rubs its
/// front legs. The less time is left the less it sits still, and past its zero it buzzes its wings.
public struct FlyPose: Equatable, Sendable {
    /// Where it is from its place, as a share of `reach`: within the unit disc, y down
    public let offset: CGSize
    /// Radians it faces, 0 to the right, clockwise on a screen
    public let heading: Double
    /// 0…1 of a run from one spot to the next; 0 while it sits
    public let run: Double
    /// 0…1: how hard it rubs its front legs
    public let rub: Double
    /// 0…1: how far its wings are spread and beating
    public let buzz: Double

    /// Seconds a run takes
    public static let dash = 0.28

    /// Seconds from the start of one run to the start of the next chance of one
    public static func beat(urgency: Double) -> Double {
        1.7 - 0.9 * min(1, max(0, urgency))
    }

    public init(time: Double, urgency: Double, overdue: Double) {
        let urgency = min(1, max(0, urgency))
        let overdue = min(1, max(0, overdue))
        let beat = Self.beat(urgency: urgency)
        let index = Int((time / beat).rounded(.down))
        let since = time - Double(index) * beat
        let restless = 0.35 + 0.65 * urgency
        let moves = Self.chance(index) < restless
        let to = Self.spot(index, restless: restless)
        let from = Self.spot(index - 1, restless: restless)
        let part = moves ? min(1, since / Self.dash) : 1
        // It starts fast and brakes into its stop.
        let eased = 1 - pow(1 - part, 2)
        offset = CGSize(
            width: from.width + (to.width - from.width) * eased, height: from.height + (to.height - from.height) * eased
        )
        run = moves && part < 1 ? part : 0
        heading = Self.heading(index, restless: restless)
        let sits = !moves || since > Self.dash + 0.15
        let busy = Self.chance(index + 211) < 0.45
        rub = sits && busy ? min(1, max(0, (since - Self.dash - 0.15) * 4)) * min(1, max(0, (beat - since) * 6)) : 0
        let angry = Self.chance(index + 503) < overdue * 0.85
        buzz = angry && since > beat * 0.45 ? min(1, (since - beat * 0.45) * 12) * min(1, (beat - since) * 12) : 0
    }

    /// The spot it stands on after beat `index`: a beat it does not move on keeps the spot before it.
    private static func spot(_ index: Int, restless: Double) -> CGSize {
        var at = index
        for _ in 0..<12 where chance(at) >= restless { at -= 1 }
        let angle = 2 * Double.pi * chance(at + 31)
        let far = chance(at + 67).squareRoot()
        return CGSize(width: cos(angle) * far, height: sin(angle) * far)
    }

    /// It faces the way of its last run.
    private static func heading(_ index: Int, restless: Double) -> Double {
        var at = index
        for _ in 0..<12 where chance(at) >= restless { at -= 1 }
        let to = spot(at, restless: restless)
        let from = spot(at - 1, restless: restless)
        return atan2(to.height - from.height, to.width - from.width)
    }

    /// A number in 0…1 that is always the same for the same `seed`
    private static func chance(_ seed: Int) -> Double {
        let wave = sin(Double(seed % 100_003) * 12.9898) * 43758.5453
        return wave - wave.rounded(.down)
    }
}
