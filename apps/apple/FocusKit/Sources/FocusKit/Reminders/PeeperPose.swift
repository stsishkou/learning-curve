import CoreGraphics
import Foundation

/// Where the peeper looks and how far its lids are shut at one moment. An eye does not glide: it rests on a point,
/// darts to the next and rests again. With time to spare it looks around and only glances at the pointer; the less
/// time is left the more of its looks are at the pointer, until it stares.
public struct PeeperPose: Equatable, Sendable {
    /// Where the iris is from the middle of the eye, within the unit disc, y down
    public let gaze: CGSize
    /// 0…1 of the eye under the upper lid
    public let upper: Double
    /// 0…1 of the eye under the lower lid
    public let lower: Double
    /// 0…1: how far shut a blink has the eye
    public let blink: Double

    /// Seconds the eye rests on one point
    public static let fixation = 1.3
    /// Seconds a dart from one point to the next takes
    public static let dart = 0.12
    /// Seconds from one chance of a blink to the next
    private static let chanceOfBlink = 1.6

    /// `pointer` is where the pointer is from the eye, in points, y down; nil when it is not known.
    public init(time: Double, urgency: Double, overdue: Double, pointer: CGSize?) {
        let urgency = min(1, max(0, urgency))
        let overdue = min(1, max(0, overdue))
        let index = (time / Self.fixation).rounded(.down)
        let attention = 0.3 + urgency
        let from = Self.target(Int(index) - 1, attention: attention, pointer: pointer)
        let to = Self.target(Int(index), attention: attention, pointer: pointer)
        let moved = 1 - pow(1 - min(1, (time - index * Self.fixation) / Self.dart), 3)
        gaze = CGSize(
            width: from.width + (to.width - from.width) * moved, height: from.height + (to.height - from.height) * moved
        )

        // It blinks less the harder it watches, and twitches once it has waited too long.
        let gap = 3.2 + 3 * urgency - 2.4 * overdue
        // The chances of a blink come at one pace whatever the time left: a pace that changed with it would
        // move every blink on every frame, on a clock that has run for years.
        let round = (time / Self.chanceOfBlink).rounded(.down)
        let blinks = Self.chance(Int(round) + 160) < Self.chanceOfBlink / gap
        let since = time - round * Self.chanceOfBlink - Self.chance(Int(round) + 100) * (Self.chanceOfBlink - 0.3)
        blink = !blinks || since < 0 ? 0 : since < 0.07 ? since / 0.07 : since < 0.21 ? 1 - (since - 0.07) / 0.14 : 0
        // Half asleep, then wide open, then a glare.
        let rest = 0.45 - 0.37 * urgency + 0.24 * overdue
        upper = rest + (1 - rest) * blink
        lower = 0.06 + 0.12 * overdue
    }

    private static func target(_ index: Int, attention: Double, pointer: CGSize?) -> CGSize {
        if let pointer, chance(index) < attention {
            let far = hypot(pointer.width, pointer.height)
            guard far > 0 else { return .zero }
            // A pointer close by is looked at almost straight on.
            let reach = far / (far + 120)
            return CGSize(width: pointer.width / far * reach, height: pointer.height / far * reach)
        }
        let angle = 2 * Double.pi * chance(index + 31)
        let reach = 0.25 + 0.5 * chance(index + 67)
        return CGSize(width: cos(angle) * reach, height: sin(angle) * reach)
    }

    /// A number in 0…1 that is always the same for the same `seed`
    private static func chance(_ seed: Int) -> Double {
        let wave = sin(Double(seed % 100_003) * 12.9898) * 43758.5453
        return wave - wave.rounded(.down)
    }
}
